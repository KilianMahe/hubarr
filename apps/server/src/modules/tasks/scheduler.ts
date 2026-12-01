// SPDX-License-Identifier: AGPL-3.0-or-later
// Planificateur des tâches de Hubarr (Paramètres › Tâches planifiées).
//
// Chaque tâche a ses réglages (`task_<id>` : activation, fréquence ; désactivée
// par défaut) et son dernier passage (`task_<id>_last_run`) dans la table
// `setting`. Une tâche active repasse `intervalMinutes` après la fin du passage
// précédent, ou après l'enregistrement de ses réglages ; un redémarrage de
// l'application repart d'un intervalle complet. Un passage en cours est
// réutilisé (lancement manuel pendant un passage planifié).

import {
  DEFAULT_SCHEDULED_TASK_CONFIG,
  SCHEDULED_TASK_IDS,
  scheduledTaskConfigSchema,
  scheduledTaskRunSchema,
  type ScheduledTask,
  type ScheduledTaskConfig,
  type ScheduledTaskId,
  type ScheduledTaskRun,
  type ScheduledTaskSaveRequest,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { refreshTbaBlockedSeries } from '../series/tba-refresh';
import { getSetting, setSetting } from '../settings/settings';

/** Bilan d'un passage, rendu par la fonction de la tâche. */
export interface TaskOutcome {
  processed: number;
  /** Instances injoignables (noms affichés). */
  failed: string[];
}

type TaskRunner = (app: FastifyInstance) => Promise<TaskOutcome>;

const RUNNERS: Record<ScheduledTaskId, TaskRunner> = {
  sonarr_tba_refresh: refreshTbaBlockedSeries,
  arr_auto_import: (app) => app.autoImport.runAll(),
  cleanup_suggestions: (app) => app.cleanup.run(),
  orphan_files: (app) => app.orphans.run(),
};

const configKey = (id: ScheduledTaskId) => `task_${id}` as const;
const lastRunKey = (id: ScheduledTaskId) => `task_${id}_last_run` as const;

export class TaskScheduler {
  readonly #timers = new Map<ScheduledTaskId, { timer: NodeJS.Timeout; at: number }>();
  readonly #running = new Map<ScheduledTaskId, Promise<ScheduledTaskRun>>();
  #started = false;

  constructor(
    private readonly app: FastifyInstance,
    private readonly now: () => number = Date.now,
  ) {}

  config(id: ScheduledTaskId): ScheduledTaskConfig {
    const parsed = scheduledTaskConfigSchema.safeParse(getSetting(this.app.db, configKey(id)));
    return parsed.success ? parsed.data : DEFAULT_SCHEDULED_TASK_CONFIG;
  }

  lastRun(id: ScheduledTaskId): ScheduledTaskRun | null {
    const parsed = scheduledTaskRunSchema.safeParse(getSetting(this.app.db, lastRunKey(id)));
    return parsed.success ? parsed.data : null;
  }

  state(id: ScheduledTaskId): ScheduledTask {
    const next = this.#timers.get(id);
    return {
      id,
      ...this.config(id),
      running: this.#running.has(id),
      lastRun: this.lastRun(id),
      nextRunAt: next === undefined ? null : new Date(next.at).toISOString(),
    };
  }

  list(): ScheduledTask[] {
    return SCHEDULED_TASK_IDS.map((id) => this.state(id));
  }

  /** Enregistre les réglages et replanifie la tâche. */
  save(id: ScheduledTaskId, patch: ScheduledTaskSaveRequest): ScheduledTask {
    const config = { ...this.config(id), ...patch };
    setSetting(this.app.db, configKey(id), config);
    if (this.#started) this.#schedule(id);
    return this.state(id);
  }

  /** Lance un passage tout de suite (ou rejoint celui en cours). */
  run(id: ScheduledTaskId): Promise<ScheduledTaskRun> {
    const current = this.#running.get(id);
    if (current !== undefined) return current;
    const run = this.#run(id).finally(() => {
      this.#running.delete(id);
    });
    this.#running.set(id, run);
    return run;
  }

  /** Démarre la planification des tâches actives ; renvoie la fonction d'arrêt. */
  start(): () => void {
    this.#started = true;
    for (const id of SCHEDULED_TASK_IDS) this.#schedule(id);
    return () => {
      this.#started = false;
      for (const { timer } of this.#timers.values()) clearTimeout(timer);
      this.#timers.clear();
    };
  }

  /** Attend la fin des passages en cours (arrêt de l'application, tests). */
  async idle(): Promise<void> {
    await Promise.allSettled([...this.#running.values()]);
  }

  #schedule(id: ScheduledTaskId): void {
    const previous = this.#timers.get(id);
    if (previous !== undefined) clearTimeout(previous.timer);
    this.#timers.delete(id);
    const config = this.config(id);
    if (!this.#started || !config.enabled) return;
    const delay = config.intervalMinutes * 60_000;
    const timer = setTimeout(() => {
      this.#timers.delete(id);
      void this.run(id).finally(() => {
        this.#schedule(id);
      });
    }, delay);
    timer.unref();
    this.#timers.set(id, { timer, at: this.now() + delay });
  }

  async #run(id: ScheduledTaskId): Promise<ScheduledTaskRun> {
    let outcome: TaskOutcome;
    try {
      outcome = await RUNNERS[id](this.app);
    } catch (error) {
      this.app.log.warn({ err: error, task: id }, 'tâche planifiée en échec');
      outcome = { processed: 0, failed: [] };
    }
    const result: ScheduledTaskRun = { at: new Date(this.now()).toISOString(), ...outcome };
    setSetting(this.app.db, lastRunKey(id), result);
    return result;
  }
}
