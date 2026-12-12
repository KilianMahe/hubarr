// SPDX-License-Identifier: AGPL-3.0-or-later
// Import automatique (lot 12) : réglé dans Paramètres › Tâches planifiées —
// la tâche `arr_auto_import` (activation, fréquence) est l'interrupteur
// général, chaque instance Radarr/Sonarr/Lidarr (lot 35d) y est incluse ou non
// (`options.autoImport`, non par défaut). Chaptarr (lot 36d), instance unique
// sans ligne d'instance : réglage `task_arr_auto_import_chaptarr_enabled`,
// même règle. Aperçu et passages.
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
  BookQueueItem,
  AutoImportItem,
  AutoImportRun,
  AutoImportRunResponse,
  MovieQueueItem,
  MusicQueueItem,
  SeriesQueueItem,
} from '@hubarr/shared';
import { arrItemPath, autoImportRunSchema } from '@hubarr/shared';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { serviceInstances } from '../../db/schema';
import { translator } from '../../i18n/translator';
import { getInstanceBySlug, listEnabledInstances, type InstanceRow } from '../instances/instances';
import { chaptarrClient, lidarrClient, radarrClient, sonarrClient } from '../services/clients';
import { isServiceConfigured } from '../services/config';
import { getSetting, setSetting } from '../settings/settings';
import { readResolvedPreferences } from '../settings/preferences';
import type { TaskOutcome } from '../tasks/scheduler';
import {
  chaptarrAdapter,
  isImportStuck,
  lidarrAdapter,
  radarrAdapter,
  sonarrAdapter,
  type AutoImportAdapter,
} from './adapters';
import { importPlanned, planInstance } from './planner';

export const AUTO_IMPORT_TASK = 'arr_auto_import';
const ARR = ['radarr', 'sonarr', 'lidarr'] as const;
type ArrService = (typeof ARR)[number];
type AutoImportService = ArrService | 'chaptarr';

/** Chaptarr : instance unique (slug et nom fixes, lot 36d). */
export const CHAPTARR_AUTO_IMPORT_SLUG = 'chaptarr';
const CHAPTARR_NAME = 'Chaptarr';
const CHAPTARR_ENABLED_KEY = `task_${AUTO_IMPORT_TASK}_chaptarr_enabled` as const;

/**
 * Instance traitée : ligne d'instance (Radarr, Sonarr, Lidarr) ou Chaptarr,
 * instance unique sans ligne.
 */
export type AutoImportTarget =
  { service: ArrService; row: InstanceRow } | { service: 'chaptarr'; row: null };

export const CHAPTARR_TARGET: AutoImportTarget = { service: 'chaptarr', row: null };

const slugOf = (target: AutoImportTarget) => target.row?.slug ?? CHAPTARR_AUTO_IMPORT_SLUG;
const nameOf = (target: AutoImportTarget) => target.row?.name ?? CHAPTARR_NAME;
/** Clé de l'instance : passages en cours, signaux, échecs consignés, notifications. */
const keyOf = (target: AutoImportTarget) =>
  target.row === null ? CHAPTARR_AUTO_IMPORT_SLUG : String(target.row.id);

/** Signal du sondeur ignoré pour un téléchargement déjà tenté depuis moins d'un jour. */
const NUDGE_MEMORY_MS = 24 * 60 * 60_000;

const lastRunKey = (target: AutoImportTarget) =>
  `task_${AUTO_IMPORT_TASK}_last_${keyOf(target)}` as const;

/** File lue par le sondeur des téléchargements bloqués. */
export interface QueueSnapshot {
  service: AutoImportService;
  slug: string;
  items: readonly (MovieQueueItem | SeriesQueueItem | MusicQueueItem | BookQueueItem)[];
}

export class AutoImporter {
  readonly #app: FastifyInstance;
  readonly #now: () => number;
  readonly #running = new Map<string, Promise<AutoImportRunResponse>>();
  /** Téléchargements déjà signalés par le sondeur (`<instance>:<downloadId>` → instant). */
  readonly #nudged = new Map<string, number>();
  /** Échecs d'import déjà consignés au journal d'activité (un par téléchargement). */
  readonly #auditedFailures = new Set<string>();

  constructor(app: FastifyInstance, options: { now?: () => number } = {}) {
    this.#app = app;
    this.#now = options.now ?? Date.now;
  }

  enabled(target: AutoImportTarget): boolean {
    if (target.row === null) return getSetting(this.#app.db, CHAPTARR_ENABLED_KEY) === true;
    return target.row.options.autoImport === true;
  }

  lastRun(target: AutoImportTarget): AutoImportRun | null {
    const parsed = autoImportRunSchema.safeParse(getSetting(this.#app.db, lastRunKey(target)));
    return parsed.success ? parsed.data : null;
  }

  /** Instances actives : Radarr, Sonarr, Lidarr, puis Chaptarr s'il est configuré. */
  targets(): AutoImportTarget[] {
    return [
      ...ARR.flatMap((service) =>
        listEnabledInstances(this.#app.db, service).map((row) => ({ service, row })),
      ),
      ...(isServiceConfigured(this.#app.db, 'chaptarr') ? [CHAPTARR_TARGET] : []),
    ];
  }

  /** Instance active visée par son service et son slug, `null` sinon. */
  target(service: AutoImportService, slug: string): AutoImportTarget | null {
    if (service === 'chaptarr') {
      return slug === CHAPTARR_AUTO_IMPORT_SLUG && isServiceConfigured(this.#app.db, 'chaptarr')
        ? CHAPTARR_TARGET
        : null;
    }
    const row = getInstanceBySlug(this.#app.db, service, slug);
    return row?.enabled ? { service, row } : null;
  }

  /** Instances actives et leur réglage (Paramètres › Tâches planifiées). */
  instances(): AutoImportInstance[] {
    return this.targets().map((target) => ({
      service: target.service,
      slug: slugOf(target),
      name: nameOf(target),
      enabled: this.enabled(target),
      lastRun: this.lastRun(target),
    }));
  }

  /** Inclut ou retire une instance des passages ; la tâche reste l'interrupteur général. */
  setEnabled(target: AutoImportTarget, enabled: boolean): void {
    if (target.row === null) {
      setSetting(this.#app.db, CHAPTARR_ENABLED_KEY, enabled);
      return;
    }
    this.#app.db
      .update(serviceInstances)
      .set({
        options: { ...target.row.options, autoImport: enabled },
        updatedAt: new Date(this.#now()),
      })
      .where(eq(serviceInstances.id, target.row.id))
      .run();
  }

  /** Ce qui serait importé, et pourquoi ; rien n'est modifié. */
  async preview(target: AutoImportTarget): Promise<AutoImportItem[]> {
    const plan = await planInstance(this.#adapter(target), this.#app.log);
    return plan.downloads.map((download) => download.item);
  }

  /** Passage sur une instance (ou celui déjà en cours). */
  run(target: AutoImportTarget): Promise<AutoImportRunResponse> {
    const key = keyOf(target);
    const current = this.#running.get(key);
    if (current !== undefined) return current;
    const run = this.#run(target).finally(() => {
      this.#running.delete(key);
    });
    this.#running.set(key, run);
    return run;
  }

  /** Passage de la tâche planifiée : toutes les instances activées. */
  async runAll(): Promise<TaskOutcome> {
    let processed = 0;
    const failed: string[] = [];
    for (const target of this.targets()) {
      if (!this.enabled(target)) continue;
      const { run } = await this.run(target);
      processed += run.imported;
      if (run.failed) failed.push(nameOf(target));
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
      const target = this.target(queue.service, queue.slug);
      if (target === null || !this.enabled(target)) continue;
      const key = keyOf(target);
      const fresh = queue.items.filter((item) => {
        const stuck = isImportStuck(
          'albumTitle' in item || 'bookTitle' in item
            ? item
            : {
                downloadId: item.downloadId,
                trackedDownloadState: item.trackedState,
                trackedDownloadStatus: item.trackedStatus,
              },
        );
        return stuck && !this.#nudged.has(`${key}:${item.downloadId ?? ''}`);
      });
      if (fresh.length === 0) continue;
      for (const item of fresh) this.#nudged.set(`${key}:${item.downloadId ?? ''}`, now);
      void this.run(target).catch((error: unknown) => {
        this.#app.log.warn({ err: error, instance: slugOf(target) }, 'import automatique en échec');
      });
    }
  }

  /** Attend la fin des passages en cours (arrêt de l'application, tests). */
  async idle(): Promise<void> {
    await Promise.allSettled([...this.#running.values()]);
  }

  #adapter(target: AutoImportTarget): AutoImportAdapter {
    if (target.row === null) return chaptarrAdapter(chaptarrClient(this.#app));
    const row = target.row;
    if (target.service === 'radarr') return radarrAdapter(radarrClient(this.#app, row));
    if (target.service === 'sonarr') return sonarrAdapter(sonarrClient(this.#app, row));
    return lidarrAdapter(lidarrClient(this.#app, row));
  }

  async #run(target: AutoImportTarget): Promise<AutoImportRunResponse> {
    const app = this.#app;
    const adapter = this.#adapter(target);
    const slug = slugOf(target);
    let items: AutoImportItem[] = [];
    let failed: boolean;
    try {
      const plan = await planInstance(adapter, app.log);
      failed = plan.failed;
      const done = await importPlanned(adapter, plan, app.log);
      items = done.map((download) => download.item);
    } catch (error) {
      failed = true;
      app.log.warn({ err: error, instance: slug }, 'import automatique : instance injoignable');
    }
    const imported = items.filter((item) => item.imported === true);
    const run: AutoImportRun = {
      at: new Date(this.#now()).toISOString(),
      imported: imported.length,
      skipped: items.flatMap((item) => item.files).filter((file) => !file.import).length,
      failed: failed || items.some((item) => item.imported === false),
    };
    setSetting(app.db, lastRunKey(target), run);
    if (imported.length > 0) {
      // Bibliothèque Chaptarr : cache propre à la page Livres, de courte durée.
      if (adapter.kind !== 'chaptarr') app.cache.library.invalidate(adapter.kind, slug);
      app.live.invalidate(`queue.${adapter.kind}.${slug}`);
    }
    for (const item of items) {
      if (item.imported !== null) this.#audit(target, item);
    }
    if (imported.length > 0) await this.#notify(target, imported);
    return { run, items };
  }

  /** Import consigné au journal d'activité ; un échec répété ne l'est qu'une fois. */
  #audit(target: AutoImportTarget, item: AutoImportItem): void {
    const key = `${keyOf(target)}:${item.downloadId}`;
    if (item.imported === false) {
      if (this.#auditedFailures.has(key)) return;
      this.#auditedFailures.add(key);
    } else this.#auditedFailures.delete(key);
    const files = item.files.filter((file) => file.import);
    this.#app.audit.recordSystem({
      action: 'auto_import.import',
      service: target.service,
      instance: nameOf(target),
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

  async #notify(target: AutoImportTarget, items: AutoImportItem[]): Promise<void> {
    const t = await translator(readResolvedPreferences(this.#app.db).display_language);
    for (const item of items) {
      void this.#app.notifications.emit('auto_action', {
        key: `auto_import:${keyOf(target)}:${item.downloadId}`,
        values: { action: t('notifications.actions.auto_imported'), name: item.title },
        path: importedItemPath(target, item),
      });
    }
  }
}

/** Repli du lien d'un import : réglage et aperçu de l'import automatique (carte de la tâche). */
export const AUTO_IMPORT_TASKS_PATH = '/admin/settings/automation/tasks';

/**
 * Lien de la notification d'un import (#488) : fiche du film, de la série, de
 * l'album ou du livre importé ; plusieurs cibles ou aucune : onglet Tâches.
 */
export function importedItemPath(target: AutoImportTarget, item: AutoImportItem): string {
  const ids = new Set(
    item.files.flatMap((file) => (file.import && file.target !== null ? [file.target.id] : [])),
  );
  const [id] = ids;
  if (ids.size !== 1 || id === undefined) return AUTO_IMPORT_TASKS_PATH;
  return arrItemPath(target.service, target.row?.slug ?? null, id);
}
