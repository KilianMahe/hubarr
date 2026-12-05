// SPDX-License-Identifier: AGPL-3.0-or-later
// Import automatique des téléchargements que Radarr, Sonarr, Lidarr (lot 35d)
// ou Chaptarr (lot 36d, instance unique de slug `chaptarr`) n'ont pas pu
// importer (« Unknown Movie », « Unable to parse »…), lot 12.
// Réservé aux admins, tout dans Paramètres › Tâches planifiées (tâche `arr_auto_import` :
// activation, fréquence, instances traitées, aperçu en fenêtre) :
//   GET  /api/admin/settings/tasks/arr_auto_import/instances                   instances Radarr/Sonarr/Lidarr/Chaptarr
//   POST /api/admin/settings/tasks/arr_auto_import/instances/save              inclure une instance
//   GET  /api/admin/settings/tasks/arr_auto_import/instances/:service/:slug    aperçu, sans effet
//   POST /api/admin/settings/tasks/arr_auto_import/instances/:service/:slug/run passage immédiat

import { z } from 'zod';

/**
 * Source de la correspondance retenue, dans l'ordre d'essai : l'application
 * elle-même, l'historique du grab, son analyseur de noms, le titre exact
 * d'un élément de la bibliothèque.
 */
export const AUTO_IMPORT_SOURCES = ['app', 'grab', 'parse', 'title'] as const;
export type AutoImportSource = (typeof AUTO_IMPORT_SOURCES)[number];

/** Raison pour laquelle un fichier n'est pas importé. */
export const AUTO_IMPORT_SKIP_REASONS = [
  /** Échantillon (`sample`). */
  'sample',
  /** Téléchargement de film avec plusieurs fichiers vidéo. */
  'multiple_videos',
  /** Les sources désignent des films ou séries différents (ou des épisodes différents). */
  'conflict',
  /** Aucune source ne donne de correspondance. */
  'no_match',
  /** Année du film différente de celle de la release. */
  'year_mismatch',
  /** Série trouvée, épisodes introuvables. */
  'no_episodes',
  /** Album identifié par Lidarr sans ses pistes ou son édition (lot 35d). */
  'no_tracks',
  /** Lidarr, Chaptarr : aucun grab connu pour ce téléchargement, l'album ou le livre ne peut être comparé. */
  'no_grab',
  /** Livre identifié par Chaptarr sans son édition (lot 36d). */
  'no_edition',
  /** L'application refuserait encore l'import (« Not an upgrade »…). */
  'rejected',
  /** Vérification par l'application impossible (instance en erreur). */
  'check_failed',
] as const;
export type AutoImportSkipReason = (typeof AUTO_IMPORT_SKIP_REASONS)[number];

export const autoImportEpisodeSchema = z.object({
  id: z.number().int(),
  seasonNumber: z.number().int(),
  episodeNumber: z.number().int(),
});
export type AutoImportEpisode = z.infer<typeof autoImportEpisodeSchema>;

export const autoImportFileSchema = z.object({
  path: z.string(),
  /** Chemin relatif au téléchargement, pour l'affichage. */
  name: z.string(),
  size: z.number(),
  /** Fichier importé (ou qui le serait, dans l'aperçu). */
  import: z.boolean(),
  source: z.enum(AUTO_IMPORT_SOURCES).nullable(),
  reason: z.enum(AUTO_IMPORT_SKIP_REASONS).nullable(),
  /** Motifs de refus de l'application (raison `rejected`). */
  rejections: z.array(z.string()),
  /** Film, série, album ou livre retenu (ou désigné par la première source, si le fichier est ignoré). */
  target: z
    .object({ id: z.number().int(), title: z.string(), year: z.number().int().nullable() })
    .nullable(),
  /** Épisodes retenus (Sonarr). */
  episodes: z.array(autoImportEpisodeSchema),
});
export type AutoImportFile = z.infer<typeof autoImportFileSchema>;

/** Téléchargement terminé que l'application n'a pas importé. */
export const autoImportItemSchema = z.object({
  downloadId: z.string(),
  /** Nom de la release. */
  title: z.string(),
  /** Premier message d'avertissement de la file. */
  message: z.string().nullable(),
  files: z.array(autoImportFileSchema),
  /** Import lancé (passage) ; `null` dans l'aperçu. */
  imported: z.boolean().nullable(),
});
export type AutoImportItem = z.infer<typeof autoImportItemSchema>;

export const autoImportPreviewSchema = z.object({
  items: z.array(autoImportItemSchema),
});
export type AutoImportPreview = z.infer<typeof autoImportPreviewSchema>;

/** Bilan du dernier passage sur une instance. */
export const autoImportRunSchema = z.object({
  at: z.iso.datetime(),
  /** Téléchargements dont l'import a été lancé. */
  imported: z.number().int().nonnegative(),
  /** Fichiers ignorés. */
  skipped: z.number().int().nonnegative(),
  /** Instance injoignable pendant le passage. */
  failed: z.boolean(),
});
export type AutoImportRun = z.infer<typeof autoImportRunSchema>;

const arrServiceSchema = z.enum(['radarr', 'sonarr', 'lidarr', 'chaptarr']);
const slugSchema = z.string().regex(/^[a-z0-9][a-z0-9-]*$/);

/** Instance visée par l'aperçu ou un passage immédiat. */
export const autoImportInstanceParamsSchema = z.object({
  service: arrServiceSchema,
  slug: slugSchema,
});
export type AutoImportInstanceParams = z.infer<typeof autoImportInstanceParamsSchema>;

/** Instance Radarr/Sonarr/Lidarr (ou Chaptarr) dans le réglage de la tâche. */
export const autoImportInstanceSchema = z.object({
  service: arrServiceSchema,
  slug: z.string(),
  name: z.string(),
  enabled: z.boolean(),
  lastRun: autoImportRunSchema.nullable(),
});
export type AutoImportInstance = z.infer<typeof autoImportInstanceSchema>;

export const autoImportInstancesSchema = z.object({
  instances: z.array(autoImportInstanceSchema),
});
export type AutoImportInstances = z.infer<typeof autoImportInstancesSchema>;

export const autoImportInstanceSaveSchema = autoImportInstanceParamsSchema.extend({
  enabled: z.boolean(),
});
export type AutoImportInstanceSave = z.infer<typeof autoImportInstanceSaveSchema>;

/** Passage immédiat : bilan et détail des téléchargements traités. */
export const autoImportRunResponseSchema = z.object({
  run: autoImportRunSchema,
  items: z.array(autoImportItemSchema),
});
export type AutoImportRunResponse = z.infer<typeof autoImportRunResponseSchema>;
