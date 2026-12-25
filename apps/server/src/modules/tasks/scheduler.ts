// SPDX-License-Identifier: AGPL-3.0-or-later
// Planificateur des tâches de Hubarr (Paramètres › Tâches planifiées).
//
// Chaque tâche a ses réglages (`task_<id>` : activation, horaire ; désactivée
// par défaut, sauf `audiobook_import`, `audiobook_search` et `github_releases`) et son dernier
// passage (`task_<id>_last_run`) dans la table `setting`. Deux horaires :
// - `interval` : la tâche repasse `intervalMinutes` après la fin du passage
//   précédent, ou après l'enregistrement de ses réglages ; un redémarrage de
//   l'application repart d'un intervalle complet ;
// - `daily` : chaque jour à `dailyTime`, heure locale du conteneur (`TZ`),
//   changements d'heure compris ; un redémarrage replanifie au prochain
//   `HH:MM`, sans rattrapage (la tâche couvre l'oubli par sa propre fenêtre) ;
// - `weekly` : chaque semaine le jour `weeklyDay` à `dailyTime`, mêmes règles
//   que `daily` (heure locale, sans rattrapage au redémarrage).
// Un passage en cours est réutilisé (lancement manuel pendant un passage planifié).

import {
  SCHEDULED_TASK_IDS,
  defaultScheduledTaskConfig,
  scheduledTaskRunSchema,
  storedScheduledTaskConfigSchema,
  type ScheduledTask,
  type ScheduledTaskConfig,
  type ScheduledTaskId,
  type ScheduledTaskRun,
  type ScheduledTaskSaveRequest,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { refreshPlexMetadata } from '../plex-metadata/refresh';
import { refreshPlexTbaEpisodes } from '../plex-metadata/tba-episodes';
import { refreshTbaBlockedSeries } from '../series/tba-refresh';
import { getSetting, setSetting } from '../settings/settings';

/** Bilan d'un passage, rendu par la fonction de la tâche. */
export interface TaskOutcome {
  processed: number;
  /** Instances injoignables (noms affichés). */
  failed: string[];
}

/** Fonction d'une tâche ; `now` : heure du passage (horloge de l'application). */
type TaskRunner = (app: FastifyInstance, now: number) => Promise<TaskOutcome>;

const RUNNERS: Record<ScheduledTaskId, TaskRunner> = {
  sonarr_tba_refresh: refreshTbaBlockedSeries,
  arr_auto_import: (app) => app.autoImport.runAll(),
  cleanup_suggestions: (app) => app.cleanup.run(),
  orphan_files: (app) => app.orphans.run(),
  plex_metadata_refresh: refreshPlexMetadata,
  plex_episode_tba_refresh: refreshPlexTbaEpisodes,
  // Passage planifié ou « Lancer » : fait même tâche désactivée (le sondeur, lui, la suit).
  audiobook_import: (app) => app.audiobookImports.tick(true),
  // Idem pour la recherche automatique des livres audio (#512).
  audiobook_search: (app) => app.audiobookSearch.tick(true),
  // Veille des releases GitHub (Vikunja #287).
  github_releases: (app) => app.githubReleases.run(),
};

const configKey = (id: ScheduledTaskId) => `task_${id}` as const;
const lastRunKey = (id: ScheduledTaskId) => `task_${id}_last_run` as const;

/**
 * Prochain passage quotidien à `time` (`HH:MM`, heure locale) strictement
 * après `after`. Une heure sautée au passage à l'heure d'été est décalée
 * d'autant (02:30 → 03:30) ; une heure doublée à l'heure d'hiver ne compte
 * qu'une fois (la première).
 */
export function nextDailyRun(after: number, time: string): number {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  const at = new Date(after);
  at.setHours(hours, minutes, 0, 0);
  if (at.getTime() <= after) {
    // Lendemain : jour suivant à midi d'abord, pour ne pas dépendre de la
    // durée du jour (23 ou 25 h les jours de changement d'heure).
    at.setHours(12, 0, 0, 0);
    at.setDate(at.getDate() + 1);
    at.setHours(hours, minutes, 0, 0);
  }
  return at.getTime();
}

/**
 * Prochain passage hebdomadaire, le jour `day` (0 = dimanche… 6 = samedi) à
 * `time` (heure locale), strictement après `after` ; changements d'heure
 * traités comme par `nextDailyRun`.
 */
export function nextWeeklyRun(after: number, day: number, time: string): number {
  let at = nextDailyRun(after, time);
  // Sept jours au plus : le bon jour de la semaine revient forcément.
  for (let i = 0; i < 7 && new Date(at).getDay() !== day; i += 1) {
    at = nextDailyRun(at, time);
  }
  return at;
}

export class TaskScheduler {
  readonly #timers = new Map<ScheduledTaskId, { timer: NodeJS.Timeout; at: number }>();
  readonly #running = new Map<ScheduledTaskId, Promise<ScheduledTaskRun>>();
  #started = false;

  constructor(
    private readonly app: FastifyInstance,
    private readonly now: () => number = () => Date.now(),
  ) {}

  config(id: ScheduledTaskId): ScheduledTaskConfig {
    const parsed = storedScheduledTaskConfigSchema.safeParse(
      getSetting(this.app.db, configKey(id)),
    );
    const stored = parsed.success ? parsed.data : {};
    const config = defaultScheduledTaskConfig(id);
    // Champ par champ : `exactOptionalPropertyTypes` interdit l'étalement d'un partiel.
    return {
      enabled: stored.enabled ?? config.enabled,
      mode: stored.mode ?? config.mode,
      intervalMinutes: stored.intervalMinutes ?? config.intervalMinutes,
      dailyTime: stored.dailyTime ?? config.dailyTime,
      weeklyDay: stored.weeklyDay ?? config.weeklyDay,
    };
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

  /** `notBefore` : échéance du passage qui vient d'avoir lieu (pas de second passage le même jour ou la même semaine). */
  #schedule(id: ScheduledTaskId, notBefore = 0): void {
    const previous = this.#timers.get(id);
    if (previous !== undefined) clearTimeout(previous.timer);
    this.#timers.delete(id);
    const config = this.config(id);
    if (!this.#started || !config.enabled) return;
    const now = this.now();
    const after = Math.max(now, notBefore);
    const at =
      config.mode === 'daily'
        ? nextDailyRun(after, config.dailyTime)
        : config.mode === 'weekly'
          ? nextWeeklyRun(after, config.weeklyDay, config.dailyTime)
          : now + config.intervalMinutes * 60_000;
    const timer = setTimeout(
      () => {
        this.#timers.delete(id);
        void this.run(id).finally(() => {
          this.#schedule(id, at);
        });
      },
      Math.max(0, at - now),
    );
    timer.unref();
    this.#timers.set(id, { timer, at });
  }

  async #run(id: ScheduledTaskId): Promise<ScheduledTaskRun> {
    let outcome: TaskOutcome;
    try {
      outcome = await RUNNERS[id](this.app, this.now());
    } catch (error) {
      this.app.log.warn({ err: error, task: id }, 'tâche planifiée en échec');
      outcome = { processed: 0, failed: [] };
    }
    const result: ScheduledTaskRun = { at: new Date(this.now()).toISOString(), ...outcome };
    setSetting(this.app.db, lastRunKey(id), result);
    return result;
  }
}
