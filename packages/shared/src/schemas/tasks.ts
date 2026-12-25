// SPDX-License-Identifier: AGPL-3.0-or-later
// Tâches planifiées de Hubarr (Paramètres › Tâches planifiées), réservées aux
// admins : activation, horaire (intervalle ou heure fixe), dernier passage et
// lancement immédiat.

import { z } from 'zod';

/** Tâches connues. */
export const SCHEDULED_TASK_IDS = [
  'sonarr_tba_refresh',
  'arr_auto_import',
  'cleanup_suggestions',
  'orphan_files',
  'plex_metadata_refresh',
  'plex_episode_tba_refresh',
  'audiobook_import',
  'audiobook_search',
  'github_releases',
] as const;
export type ScheduledTaskId = (typeof SCHEDULED_TASK_IDS)[number];
export const scheduledTaskIdSchema = z.enum(SCHEDULED_TASK_IDS);

/** Fréquences proposées, en minutes. */
export const SCHEDULED_TASK_INTERVALS = [15, 30, 60, 120, 180, 360, 720, 1440] as const;
export type ScheduledTaskInterval = (typeof SCHEDULED_TASK_INTERVALS)[number];
export const scheduledTaskIntervalSchema = z.literal(SCHEDULED_TASK_INTERVALS);

/**
 * Horaire d'une tâche : `interval` (repasse `intervalMinutes` après le passage
 * précédent), `daily` (chaque jour à `dailyTime`, heure locale du serveur) ou
 * `weekly` (chaque semaine le jour `weeklyDay`, à `dailyTime`).
 */
export const SCHEDULED_TASK_MODES = ['interval', 'daily', 'weekly'] as const;
export type ScheduledTaskMode = (typeof SCHEDULED_TASK_MODES)[number];
export const scheduledTaskModeSchema = z.enum(SCHEDULED_TASK_MODES);

/** Heure d'un passage quotidien ou hebdomadaire, `HH:MM` sur 24 h. */
export const scheduledTaskTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

/** Jour d'un passage hebdomadaire, comme `Date.getDay()` : 0 = dimanche, 1 = lundi… 6 = samedi. */
export const scheduledTaskWeekdaySchema = z.number().int().min(0).max(6);

/** Réglages d'une tâche ; désactivée par défaut, sauf `audiobook_import`, `audiobook_search` et `github_releases`. */
export const scheduledTaskConfigSchema = z.object({
  enabled: z.boolean(),
  mode: scheduledTaskModeSchema,
  intervalMinutes: scheduledTaskIntervalSchema,
  dailyTime: scheduledTaskTimeSchema,
  weeklyDay: scheduledTaskWeekdaySchema,
});
export type ScheduledTaskConfig = z.infer<typeof scheduledTaskConfigSchema>;

/**
 * Réglages enregistrés : les champs absents prennent la valeur par défaut de
 * la tâche (réglages antérieurs au mode quotidien : `{ enabled, intervalMinutes }` ;
 * au mode hebdomadaire : sans `weeklyDay`).
 */
export const storedScheduledTaskConfigSchema = scheduledTaskConfigSchema.partial();

/**
 * Réglages par défaut : désactivée, intervalle d'une heure, sauf
 * `plex_metadata_refresh` (chaque jour à minuit), `plex_episode_tba_refresh`
 * (chaque lundi à 03:00), `audiobook_import` (#541, active toutes les 15 min :
 * l'import automatique ne fait rien tant que l'import dans BookOrbit n'est pas
 * réglé, et son sondeur de 2 min suit l'activation de la tâche),
 * `audiobook_search` (#512, active toutes les heures : ne fait rien tant que la
 * chaîne « Livres audio » n'est pas réglée ; passe aussi après chaque relevé
 * Audible) et `github_releases` (Vikunja #287, active chaque jour à 09:00 : ne
 * fait rien tant qu'aucun dépôt n'est suivi).
 */
export function defaultScheduledTaskConfig(id: ScheduledTaskId): ScheduledTaskConfig {
  if (id === 'github_releases') {
    return {
      enabled: true,
      mode: 'daily',
      intervalMinutes: 1440,
      dailyTime: '09:00',
      weeklyDay: 1,
    };
  }
  if (id === 'audiobook_search') {
    return {
      enabled: true,
      mode: 'interval',
      intervalMinutes: 60,
      dailyTime: '00:00',
      weeklyDay: 1,
    };
  }
  if (id === 'audiobook_import') {
    return {
      enabled: true,
      mode: 'interval',
      intervalMinutes: 15,
      dailyTime: '00:00',
      weeklyDay: 1,
    };
  }
  if (id === 'plex_episode_tba_refresh') {
    return {
      enabled: false,
      mode: 'weekly',
      intervalMinutes: 60,
      dailyTime: '03:00',
      weeklyDay: 1,
    };
  }
  return {
    enabled: false,
    mode: id === 'plex_metadata_refresh' ? 'daily' : 'interval',
    intervalMinutes: 60,
    dailyTime: '00:00',
    weeklyDay: 1,
  };
}

/** Bilan du dernier passage. */
export const scheduledTaskRunSchema = z.object({
  at: z.iso.datetime(),
  /** Éléments traités (séries actualisées pour `sonarr_tba_refresh`, téléchargements importés pour `arr_auto_import`, suggestions pour `cleanup_suggestions`, entrées pour `orphan_files`, films et épisodes actualisés pour `plex_metadata_refresh`, épisodes en TBA actualisés pour `plex_episode_tba_refresh`, livres dont l'import dans BookOrbit est lancé pour `audiobook_import`, tomes envoyés au client pour `audiobook_search`, nouvelles releases pour `github_releases`). */
  processed: z.number().int().nonnegative(),
  /** Instances injoignables pendant le passage. */
  failed: z.array(z.string()),
});
export type ScheduledTaskRun = z.infer<typeof scheduledTaskRunSchema>;

export const scheduledTaskSchema = scheduledTaskConfigSchema.extend({
  id: scheduledTaskIdSchema,
  running: z.boolean(),
  lastRun: scheduledTaskRunSchema.nullable(),
  /** Prochain passage prévu, `null` si la tâche est désactivée. */
  nextRunAt: z.iso.datetime().nullable(),
});
export type ScheduledTask = z.infer<typeof scheduledTaskSchema>;

export const scheduledTasksResponseSchema = z.object({
  tasks: z.array(scheduledTaskSchema),
});
export type ScheduledTasksResponse = z.infer<typeof scheduledTasksResponseSchema>;

/** Modification partielle d'une tâche. */
export const scheduledTaskSaveRequestSchema = scheduledTaskConfigSchema.partial();
export type ScheduledTaskSaveRequest = z.infer<typeof scheduledTaskSaveRequestSchema>;

export const scheduledTaskParamsSchema = z.object({ id: scheduledTaskIdSchema });
