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
] as const;
export type ScheduledTaskId = (typeof SCHEDULED_TASK_IDS)[number];
export const scheduledTaskIdSchema = z.enum(SCHEDULED_TASK_IDS);

/** Fréquences proposées, en minutes. */
export const SCHEDULED_TASK_INTERVALS = [15, 30, 60, 120, 180, 360, 720, 1440] as const;
export type ScheduledTaskInterval = (typeof SCHEDULED_TASK_INTERVALS)[number];
export const scheduledTaskIntervalSchema = z.literal(SCHEDULED_TASK_INTERVALS);

/**
 * Horaire d'une tâche : `interval` (repasse `intervalMinutes` après le passage
 * précédent) ou `daily` (chaque jour à `dailyTime`, heure locale du serveur).
 */
export const SCHEDULED_TASK_MODES = ['interval', 'daily'] as const;
export type ScheduledTaskMode = (typeof SCHEDULED_TASK_MODES)[number];
export const scheduledTaskModeSchema = z.enum(SCHEDULED_TASK_MODES);

/** Heure d'un passage quotidien, `HH:MM` sur 24 h. */
export const scheduledTaskTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

/** Réglages d'une tâche ; désactivée par défaut. */
export const scheduledTaskConfigSchema = z.object({
  enabled: z.boolean(),
  mode: scheduledTaskModeSchema,
  intervalMinutes: scheduledTaskIntervalSchema,
  dailyTime: scheduledTaskTimeSchema,
});
export type ScheduledTaskConfig = z.infer<typeof scheduledTaskConfigSchema>;

/**
 * Réglages enregistrés : les champs absents prennent la valeur par défaut de
 * la tâche (réglages antérieurs au mode quotidien : `{ enabled, intervalMinutes }`).
 */
export const storedScheduledTaskConfigSchema = scheduledTaskConfigSchema.partial();

/** Réglages par défaut : intervalle d'une heure, sauf les tâches quotidiennes à minuit. */
export function defaultScheduledTaskConfig(id: ScheduledTaskId): ScheduledTaskConfig {
  return {
    enabled: false,
    mode: id === 'plex_metadata_refresh' ? 'daily' : 'interval',
    intervalMinutes: 60,
    dailyTime: '00:00',
  };
}

/** Bilan du dernier passage. */
export const scheduledTaskRunSchema = z.object({
  at: z.iso.datetime(),
  /** Éléments traités (séries actualisées pour `sonarr_tba_refresh`, téléchargements importés pour `arr_auto_import`, suggestions pour `cleanup_suggestions`, entrées pour `orphan_files`, films et épisodes actualisés pour `plex_metadata_refresh`). */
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
