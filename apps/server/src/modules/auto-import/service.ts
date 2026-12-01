// SPDX-License-Identifier: AGPL-3.0-or-later
// Import automatique (lot 12) : réglé dans Paramètres › Tâches planifiées —
// la tâche `arr_auto_import` (activation, fréquence) est l'interrupteur
// général, chaque instance Radarr/Sonarr y est incluse ou non
// (`options.autoImport`, non par défaut). Aperçu et passages.
//
// Déclenchements, tâche activée :
// - passage planifié : toutes les instances incluses ;
// - signal du sondeur des téléchargements bloqués (lot 4) : un import resté
//   bloqué dans la file d'une instance incluse lance un passage sur cette
//   instance, une fois par téléchargement (les essais suivants suivent la tâche) ;
// Et à tout moment : « Lancer maintenant » de la fenêtre d'aperçu de l'instance.
// Un passage en cours sur une instance est réutilisé. Chaque import est
// consigné au journal d'activité (compte « système ») et notifié (`auto_action`).

import type {
  AutoImportInstance,
  AutoImportItem,
  AutoImportRun,
  AutoImportRunResponse,
  MovieQueueItem,
  SeriesQueueItem,
} from '@hubarr/shared';
import { autoImportRunSchema } from '@hubarr/shared';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { serviceInstances } from '../../db/schema';
import { translator } from '../../i18n/translator';
import { getInstanceBySlug, listEnabledInstances, type InstanceRow } from '../instances/instances';
import { radarrClient, sonarrClient } from '../services/clients';
import { getSetting, setSetting } from '../settings/settings';
import { readResolvedPreferences } from '../settings/preferences';
import type { TaskOutcome } from '../tasks/scheduler';
import { isImportStuck, radarrAdapter, sonarrAdapter, type AutoImportAdapter } from './adapters';
import { importPlanned, planInstance } from './planner';

export const AUTO_IMPORT_TASK = 'arr_auto_import';
const ARR = ['radarr', 'sonarr'] as const;
type ArrService = (typeof ARR)[number];

/** Signal du sondeur ignoré pour un téléchargement déjà tenté depuis moins d'un jour. */
const NUDGE_MEMORY_MS = 24 * 60 * 60_000;

const lastRunKey = (row: InstanceRow) => `task_${AUTO_IMPORT_TASK}_last_${row.id}` as const;

/** File lue par le sondeur des téléchargements bloqués. */
export interface QueueSnapshot {
  service: ArrService;
  slug: string;
  items: readonly (MovieQueueItem | SeriesQueueItem)[];
}

export class AutoImporter {
  readonly #app: FastifyInstance;
  readonly #now: () => number;
  readonly #running = new Map<number, Promise<AutoImportRunResponse>>();
  /** Téléchargements déjà signalés par le sondeur (`<instance>:<downloadId>` → instant). */
  readonly #nudged = new Map<string, number>();
  /** Échecs d'import déjà consignés au journal d'activité (un par téléchargement). */
  readonly #auditedFailures = new Set<string>();

  constructor(app: FastifyInstance, options: { now?: () => number } = {}) {
    this.#app = app;
    this.#now = options.now ?? Date.now;
  }

  enabled(row: InstanceRow): boolean {
    return row.options.autoImport === true;
  }

  lastRun(row: InstanceRow): AutoImportRun | null {
    const parsed = autoImportRunSchema.safeParse(getSetting(this.#app.db, lastRunKey(row)));
    return parsed.success ? parsed.data : null;
  }

  /** Instances Radarr/Sonarr actives et leur réglage (Paramètres › Tâches planifiées). */
  instances(): AutoImportInstance[] {
    return ARR.flatMap((service) =>
      listEnabledInstances(this.#app.db, service).map((row) => ({
        service,
        slug: row.slug,
        name: row.name,
        enabled: this.enabled(row),
        lastRun: this.lastRun(row),
      })),
    );
  }

  /** Inclut ou retire une instance des passages ; la tâche reste l'interrupteur général. */
  setEnabled(row: InstanceRow, enabled: boolean): void {
    this.#app.db
      .update(serviceInstances)
      .set({ options: { ...row.options, autoImport: enabled }, updatedAt: new Date(this.#now()) })
      .where(eq(serviceInstances.id, row.id))
      .run();
  }

  /** Ce qui serait importé, et pourquoi ; rien n'est modifié. */
  async preview(row: InstanceRow): Promise<AutoImportItem[]> {
    const plan = await planInstance(this.#adapter(row), this.#app.log);
    return plan.downloads.map((download) => download.item);
  }

  /** Passage sur une instance (ou celui déjà en cours). */
  run(row: InstanceRow): Promise<AutoImportRunResponse> {
    const current = this.#running.get(row.id);
    if (current !== undefined) return current;
    const run = this.#run(row).finally(() => {
      this.#running.delete(row.id);
    });
    this.#running.set(row.id, run);
    return run;
  }

  /** Passage de la tâche planifiée : toutes les instances activées. */
  async runAll(): Promise<TaskOutcome> {
    let processed = 0;
    const failed: string[] = [];
    for (const service of ARR) {
      for (const row of listEnabledInstances(this.#app.db, service)) {
        if (!this.enabled(row)) continue;
        const { run } = await this.run(row);
        processed += run.imported;
        if (run.failed) failed.push(row.name);
      }
    }
    return { processed, failed };
  }

  /**
   * Signal du sondeur des téléchargements bloqués : un import bloqué encore
   * jamais signalé lance un passage sur son instance (si elle est activée).
   */
  nudge(queues: readonly QueueSnapshot[]): void {
    if (!this.#app.tasks.config(AUTO_IMPORT_TASK).enabled) return;
    const now = this.#now();
    for (const [key, at] of this.#nudged) {
      if (now - at > NUDGE_MEMORY_MS) this.#nudged.delete(key);
    }
    for (const queue of queues) {
      const row = getInstanceBySlug(this.#app.db, queue.service, queue.slug);
      if (row === null || !this.enabled(row)) continue;
      const fresh = queue.items.filter((item) => {
        const stuck = isImportStuck({
          downloadId: item.downloadId,
          trackedDownloadState: item.trackedState,
          trackedDownloadStatus: item.trackedStatus,
        });
        return stuck && !this.#nudged.has(`${String(row.id)}:${item.downloadId ?? ''}`);
      });
      if (fresh.length === 0) continue;
      for (const item of fresh) this.#nudged.set(`${String(row.id)}:${item.downloadId ?? ''}`, now);
      void this.run(row).catch((error: unknown) => {
        this.#app.log.warn({ err: error, instance: row.slug }, 'import automatique en échec');
      });
    }
  }

  /** Attend la fin des passages en cours (arrêt de l'application, tests). */
  async idle(): Promise<void> {
    await Promise.allSettled([...this.#running.values()]);
  }

  #adapter(row: InstanceRow): AutoImportAdapter {
    return row.type === 'radarr'
      ? radarrAdapter(radarrClient(this.#app, row))
      : sonarrAdapter(sonarrClient(this.#app, row));
  }

  async #run(row: InstanceRow): Promise<AutoImportRunResponse> {
    const app = this.#app;
    const adapter = this.#adapter(row);
    let items: AutoImportItem[] = [];
    let failed: boolean;
    try {
      const plan = await planInstance(adapter, app.log);
      failed = plan.failed;
      const done = await importPlanned(adapter, plan, app.log);
      items = done.map((download) => download.item);
    } catch (error) {
      failed = true;
      app.log.warn({ err: error, instance: row.slug }, 'import automatique : instance injoignable');
    }
    const imported = items.filter((item) => item.imported === true);
    const run: AutoImportRun = {
      at: new Date(this.#now()).toISOString(),
      imported: imported.length,
      skipped: items.flatMap((item) => item.files).filter((file) => !file.import).length,
      failed: failed || items.some((item) => item.imported === false),
    };
    setSetting(app.db, lastRunKey(row), run);
    if (imported.length > 0) {
      app.cache.library.invalidate(adapter.kind, row.slug);
      app.live.invalidate(`queue.${adapter.kind}.${row.slug}`);
    }
    for (const item of items) {
      if (item.imported !== null) this.#audit(row, adapter.kind, item);
    }
    if (imported.length > 0) await this.#notify(row, imported);
    return { run, items };
  }

  /** Import consigné au journal d'activité ; un échec répété ne l'est qu'une fois. */
  #audit(row: InstanceRow, service: ArrService, item: AutoImportItem): void {
    const key = `${String(row.id)}:${item.downloadId}`;
    if (item.imported === false) {
      if (this.#auditedFailures.has(key)) return;
      this.#auditedFailures.add(key);
    } else this.#auditedFailures.delete(key);
    const files = item.files.filter((file) => file.import);
    this.#app.audit.recordSystem({
      action: 'auto_import.import',
      service,
      instance: row.name,
      targetId: item.downloadId,
      targetLabel: item.title,
      success: item.imported === true,
      errorCode: item.imported === true ? null : 'UPSTREAM_ERROR',
      details: {
        files: files.length,
        sources: [...new Set(files.map((file) => file.source))],
        targets: [...new Set(files.map((file) => file.target?.title ?? ''))].filter(Boolean),
      },
    });
  }

  async #notify(row: InstanceRow, items: AutoImportItem[]): Promise<void> {
    const t = await translator(readResolvedPreferences(this.#app.db).display_language);
    for (const item of items) {
      void this.#app.notifications.emit('auto_action', {
        key: `auto_import:${String(row.id)}:${item.downloadId}`,
        values: { action: t('notifications.actions.auto_imported'), name: item.title },
        // Réglage et aperçu de l'import automatique : carte de la tâche.
        path: '/admin/settings/automation/tasks',
      });
    }
  }
}
