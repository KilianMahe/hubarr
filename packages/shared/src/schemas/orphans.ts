// SPDX-License-Identifier: AGPL-3.0-or-later
// Fichiers orphelins (lot 16) : fichiers des dossiers racines Radarr/Sonarr
// (et Lidarr, lot 35c ; Chaptarr, lot 36c) qu'aucune application n'utilise. Tout passe par les API : le contenu des
// dossiers vient de l'explorateur de Radarr/Sonarr (`/api/v3/filesystem`), les
// fichiers suivis de leurs bibliothèques, et les fichiers connus des serveurs
// média (Plex, Emby, Jellyfin) de leurs bibliothèques, chemins rapprochés par des
// correspondances de préfixes (détectées ou réglées). Le calcul tourne en
// tâche de fond (`orphan_files`) et son résultat est gardé. Aucune API ne
// supprime un fichier quelconque : les actions sont importer (import manuel de
// Radarr/Sonarr/Lidarr), rafraîchir le serveur média et ignorer.
//   GET  /api/fichiers-orphelins                 dernier résultat (admins)
//   POST /api/fichiers-orphelins/refresh         nouveau calcul
//   POST /api/fichiers-orphelins/<ignore|refresh-media>   action sur une entrée
//   GET|POST /api/fichiers-orphelins/import/<radarr|sonarr|lidarr>   import manuel d'une entrée
//   GET|POST /api/admin/settings/orphans         correspondances et exclusions

import { z } from 'zod';
import {
  episodeManualImportRequestSchema,
  movieManualImportRequestSchema,
  bookManualImportRequestSchema,
  musicManualImportRequestSchema,
} from './manual-import';

/**
 * Services parcourus : Radarr, Sonarr, Lidarr (lot 35c ; import Lidarr, lot
 * 35d) et Chaptarr (lot 36c, instance unique de slug `chaptarr`).
 */
export const ORPHAN_SERVICES = ['radarr', 'sonarr', 'lidarr', 'chaptarr'] as const;
export type OrphanService = (typeof ORPHAN_SERVICES)[number];

/** Clé d'une entrée : `<radarr|sonarr|lidarr|chaptarr>:<slug>:<chemin sur l'instance>`. */
export const orphanKeySchema = z
  .string()
  .max(4_200)
  .regex(/^(radarr|sonarr|lidarr|chaptarr):[a-z0-9-]+:.+$/);

/**
 * Nature d'une entrée :
 * - `untracked` : vidéo, piste audio ou livre (ou dossier) inconnu de Radarr/Sonarr/Lidarr/Chaptarr ;
 * - `not_in_media_server` : vidéo suivie par Radarr/Sonarr, absente du serveur média ;
 * - `extra` : fichier annexe isolé (sous-titres, `.nfo`, image sans vidéo) ;
 * - `other` : autre fichier inattendu (texte, archive, fichier temporaire…) ;
 * - `empty_folder` : dossier vide.
 */
export const ORPHAN_KINDS = [
  'untracked',
  'not_in_media_server',
  'extra',
  'other',
  'empty_folder',
] as const;
export type OrphanKind = (typeof ORPHAN_KINDS)[number];

export const MEDIA_SERVERS = ['plex', 'emby', 'jellyfin'] as const;
export type MediaServer = (typeof MEDIA_SERVERS)[number];

/** Correspondance de préfixes : chemin vu par le serveur média → chemin vu par Radarr/Sonarr. */
export const orphanPathMappingSchema = z.object({
  server: z.enum(MEDIA_SERVERS),
  /** Préfixe côté serveur média (`/data/movies`). */
  from: z.string().trim().min(1).max(1_024),
  /** Préfixe côté Radarr/Sonarr (`/movies`). */
  to: z.string().trim().min(1).max(1_024),
});
export type OrphanPathMapping = z.infer<typeof orphanPathMappingSchema>;

/** Chemin ignoré (liste d'exclusion de Hubarr) ; un dossier ignoré l'est avec son contenu. */
export const orphanExclusionSchema = z.object({
  key: orphanKeySchema,
  /** Chemin affiché. */
  path: z.string(),
});
export type OrphanExclusion = z.infer<typeof orphanExclusionSchema>;

/** Réglages (global admin). */
export const orphanSettingsSchema = z.object({
  /** Correspondances réglées ; sans correspondance pour un serveur, Hubarr la détecte. */
  pathMappings: z.array(orphanPathMappingSchema).max(50),
  exclusions: z.array(orphanExclusionSchema).max(5_000),
});
export type OrphanSettings = z.infer<typeof orphanSettingsSchema>;

export const DEFAULT_ORPHAN_SETTINGS: OrphanSettings = { pathMappings: [], exclusions: [] };

export const orphanSettingsSaveSchema = orphanSettingsSchema.partial();
export type OrphanSettingsSave = z.infer<typeof orphanSettingsSaveSchema>;

/** `GET|POST /api/admin/settings/orphans`. */
export const orphanSettingsResponseSchema = z.object({ settings: orphanSettingsSchema });
export type OrphanSettingsResponse = z.infer<typeof orphanSettingsResponseSchema>;

export const orphanEntrySchema = z.object({
  key: orphanKeySchema,
  kind: z.enum(ORPHAN_KINDS),
  service: z.enum(ORPHAN_SERVICES),
  slug: z.string(),
  /** Nom affiché de l'instance. */
  instance: z.string(),
  /** Chemin complet sur l'instance (à copier pour une suppression à la main). */
  path: z.string(),
  /** Chemin relatif au dossier racine, pour l'affichage. */
  name: z.string(),
  folder: z.boolean(),
  /** Fichiers contenus (1 pour un fichier). */
  fileCount: z.number().int().nonnegative(),
  sizeBytes: z.number().nonnegative(),
  modifiedAt: z.iso.datetime().nullable(),
  /** Film, série ou artiste dont le dossier contient l'entrée (`null` : dossier inconnu). */
  title: z.string().nullable(),
  /**
   * Vidéo connue des serveurs média qui couvrent son dossier : `true` si l'un
   * d'eux la connaît, `false` si aucun, `null` si aucun ne couvre le dossier.
   */
  inMediaServer: z.boolean().nullable(),
  /** Serveurs média qui couvrent le dossier sans connaître la vidéo (`not_in_media_server`). */
  missingFrom: z.array(z.enum(MEDIA_SERVERS)),
});
export type OrphanEntry = z.infer<typeof orphanEntrySchema>;

/**
 * État d'un serveur média : `ok`, `unconfigured`, `error` (injoignable),
 * `unmatched` (aucune bibliothèque ne recoupe les dossiers racines : correspondance à régler).
 */
export const ORPHAN_SERVER_STATES = ['ok', 'unconfigured', 'error', 'unmatched'] as const;
export type OrphanServerState = (typeof ORPHAN_SERVER_STATES)[number];

export const orphanResultSchema = z.object({
  computedAt: z.iso.datetime(),
  servers: z.object({
    plex: z.enum(ORPHAN_SERVER_STATES),
    emby: z.enum(ORPHAN_SERVER_STATES),
    // Jellyfin (lot 28) : absent d'un résultat calculé avant son arrivée.
    jellyfin: z.enum(ORPHAN_SERVER_STATES).default('unconfigured'),
  }),
  /** Correspondances appliquées (réglées ou détectées). */
  mappings: z.array(orphanPathMappingSchema.extend({ detected: z.boolean() })),
  /** Instances Radarr/Sonarr/Lidarr injoignables (noms affichés). */
  failed: z.array(z.string()),
  /** Dossiers parcourus. */
  scannedFolders: z.number().int().nonnegative(),
  items: z.array(orphanEntrySchema),
});
export type OrphanResult = z.infer<typeof orphanResultSchema>;

/** `GET /api/fichiers-orphelins`. */
export const orphanResponseSchema = z.object({
  result: orphanResultSchema.nullable(),
  running: z.boolean(),
  /** Code d'erreur du dernier calcul (`null` : réussi). */
  error: z.string().nullable(),
});
export type OrphanResponse = z.infer<typeof orphanResponseSchema>;

export const ORPHAN_ACTIONS = ['ignore', 'refresh-media'] as const;
export type OrphanAction = (typeof ORPHAN_ACTIONS)[number];

export const orphanActionRequestSchema = z.object({ key: orphanKeySchema });
export type OrphanActionRequest = z.infer<typeof orphanActionRequestSchema>;

export const orphanActionResponseSchema = z.object({ ok: z.literal(true) });

/** `GET /api/fichiers-orphelins/import/<radarr|sonarr>?key=…` : aperçu de l'import manuel. */
export const orphanImportQuerySchema = z.object({ key: orphanKeySchema });

/** `POST /api/fichiers-orphelins/import/radarr` : fichiers de l'entrée, film choisi. */
export const orphanMovieImportRequestSchema = movieManualImportRequestSchema.extend({
  key: orphanKeySchema,
});
export type OrphanMovieImportRequest = z.infer<typeof orphanMovieImportRequestSchema>;

/** `POST /api/fichiers-orphelins/import/sonarr` : fichiers de l'entrée, série et épisodes choisis. */
export const orphanEpisodeImportRequestSchema = episodeManualImportRequestSchema.extend({
  key: orphanKeySchema,
});
export type OrphanEpisodeImportRequest = z.infer<typeof orphanEpisodeImportRequestSchema>;

/** `POST /api/fichiers-orphelins/import/lidarr` : pistes de l'entrée identifiées par Lidarr. */
export const orphanMusicImportRequestSchema = musicManualImportRequestSchema.extend({
  key: orphanKeySchema,
});
export type OrphanMusicImportRequest = z.infer<typeof orphanMusicImportRequestSchema>;

/** `POST /api/fichiers-orphelins/import/chaptarr` : livres de l'entrée identifiés par Chaptarr (lot 36d). */
export const orphanBookImportRequestSchema = bookManualImportRequestSchema.extend({
  key: orphanKeySchema,
});
export type OrphanBookImportRequest = z.infer<typeof orphanBookImportRequestSchema>;
