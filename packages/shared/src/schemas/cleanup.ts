// SPDX-License-Identifier: AGPL-3.0-or-later
// Suggestions de nettoyage (lot 15) : titres Radarr/Sonarr qui occupent de la
// place sans être regardés (aucune lecture depuis N mois) ou que tous les
// comptes choisis ont vus. Les lectures viennent de Tracearr (historique
// recopié) et de Plex (état « vu » de chaque utilisateur du serveur). Le calcul
// tourne en tâche de fond (`cleanup_suggestions`) et son résultat est gardé ;
// les actions (supprimer, arrêter le suivi, exclure) se font titre par titre,
// avec confirmation, par un admin. Aucune suppression automatique.
//   GET  /api/nettoyage                       dernier résultat (admins)
//   POST /api/nettoyage/refresh               nouveau calcul
//   POST /api/nettoyage/<delete|unmonitor|exclude>   action sur un titre
//   GET|POST /api/admin/settings/cleanup      règles et exclusions

import { z } from 'zod';

/** Clé d'un titre : `movie:<slug>:<id>`, `series:<slug>:<id>`, `season:<slug>:<id>:<n>`. */
export const cleanupKeySchema = z
  .string()
  .regex(/^(movie|series):[a-z0-9-]+:\d+$|^season:[a-z0-9-]+:\d+:\d+$/);

/** Titre exclu des suggestions (liste d'exclusion de Hubarr). */
export const cleanupExclusionSchema = z.object({
  /** Clé d'un film ou d'une série (une série exclue l'est avec toutes ses saisons). */
  key: cleanupKeySchema,
  title: z.string(),
});
export type CleanupExclusion = z.infer<typeof cleanupExclusionSchema>;

/** Règles (global admin). */
export const cleanupSettingsSchema = z.object({
  /** Règle « jamais regardé depuis N mois ». */
  unwatchedEnabled: z.boolean(),
  /** N, en mois : ni lecture ni ajout depuis. */
  unwatchedMonths: z.number().int().min(1).max(60),
  /** Règle « vu par tous les comptes choisis ». */
  watchedByAllEnabled: z.boolean(),
  /** Comptes Hubarr qui doivent avoir tout vu. */
  watchedByAllUserIds: z.array(z.number().int().positive()).max(100),
  /** Étiquettes Radarr/Sonarr (libellé, sans casse) qui protègent un titre. */
  excludeTags: z.array(z.string().trim().min(1).max(100)).max(50),
  /** Titres demandés à Seerr depuis moins de N jours épargnés ; 0 : règle désactivée. */
  recentRequestDays: z.number().int().min(0).max(365),
  exclusions: z.array(cleanupExclusionSchema).max(1000),
});
export type CleanupSettings = z.infer<typeof cleanupSettingsSchema>;

export const DEFAULT_CLEANUP_SETTINGS: CleanupSettings = {
  unwatchedEnabled: true,
  unwatchedMonths: 12,
  watchedByAllEnabled: false,
  watchedByAllUserIds: [],
  excludeTags: [],
  recentRequestDays: 30,
  exclusions: [],
};

export const cleanupSettingsSaveSchema = cleanupSettingsSchema.partial();
export type CleanupSettingsSave = z.infer<typeof cleanupSettingsSaveSchema>;

/** Compte proposé pour « vu par tous » : relié à au moins une source de lectures. */
export const cleanupUserSchema = z.object({
  id: z.number().int(),
  displayName: z.string(),
  plex: z.boolean(),
  tracearr: z.boolean(),
});
export type CleanupUser = z.infer<typeof cleanupUserSchema>;

/** `GET|POST /api/admin/settings/cleanup`. */
export const cleanupSettingsResponseSchema = z.object({
  settings: cleanupSettingsSchema,
  users: z.array(cleanupUserSchema),
});
export type CleanupSettingsResponse = z.infer<typeof cleanupSettingsResponseSchema>;

export const CLEANUP_REASONS = ['unwatched', 'watched_by_all'] as const;
export type CleanupReason = (typeof CLEANUP_REASONS)[number];

export const CLEANUP_KINDS = ['movie', 'series', 'season'] as const;
export type CleanupKind = (typeof CLEANUP_KINDS)[number];

export const cleanupSuggestionSchema = z.object({
  key: cleanupKeySchema,
  kind: z.enum(CLEANUP_KINDS),
  service: z.enum(['radarr', 'sonarr']),
  slug: z.string(),
  instance: z.string(),
  /** Film ou série dans Radarr/Sonarr. */
  id: z.number().int(),
  /** Saison (`kind: 'season'`). */
  season: z.number().int().nullable(),
  title: z.string(),
  year: z.number().int().nullable(),
  /** URL distante de l'affiche (TMDB…), jamais une URL de l'instance. */
  poster: z.string().nullable(),
  sizeBytes: z.number().nonnegative(),
  addedAt: z.iso.datetime().nullable(),
  /** Dernière lecture connue, tous utilisateurs confondus. */
  lastWatchedAt: z.iso.datetime().nullable(),
  reasons: z.array(z.enum(CLEANUP_REASONS)).min(1),
  /** Noms des utilisateurs qui l'ont regardé (en partie ou en entier). */
  viewers: z.array(z.string()),
  /** Demandes Seerr du titre (« supprimer aussi la demande »). */
  seerrRequestIds: z.array(z.number().int()),
  /** Suivi encore actif (« Arrêter le suivi » sans effet sinon). */
  monitored: z.boolean(),
});
export type CleanupSuggestion = z.infer<typeof cleanupSuggestionSchema>;

export const CLEANUP_SOURCE_STATES = ['ok', 'unconfigured', 'error'] as const;
export type CleanupSourceState = (typeof CLEANUP_SOURCE_STATES)[number];

export const cleanupResultSchema = z.object({
  computedAt: z.iso.datetime(),
  sources: z.object({
    plex: z.enum(CLEANUP_SOURCE_STATES),
    tracearr: z.enum(CLEANUP_SOURCE_STATES),
    seerr: z.enum(CLEANUP_SOURCE_STATES),
  }),
  /** Instances Radarr/Sonarr injoignables (noms affichés). */
  failed: z.array(z.string()),
  /** Comptes choisis pour « vu par tous » sans aucune source reliée. */
  unlinkedUsers: z.array(z.string()),
  items: z.array(cleanupSuggestionSchema),
});
export type CleanupResult = z.infer<typeof cleanupResultSchema>;

/** `GET /api/nettoyage`. */
export const cleanupResponseSchema = z.object({
  result: cleanupResultSchema.nullable(),
  running: z.boolean(),
  /** Code d'erreur du dernier calcul (`null` : réussi). */
  error: z.string().nullable(),
});
export type CleanupResponse = z.infer<typeof cleanupResponseSchema>;

export const CLEANUP_ACTIONS = ['delete', 'unmonitor', 'exclude'] as const;
export type CleanupAction = (typeof CLEANUP_ACTIONS)[number];

export const cleanupActionRequestSchema = z.object({
  key: cleanupKeySchema,
  /** `delete` d'un film ou d'une série : supprimer aussi les fichiers (une saison les supprime toujours). */
  deleteFiles: z.boolean().default(true),
  /** `delete` : supprimer aussi les demandes Seerr du titre. */
  deleteSeerrRequests: z.boolean().default(false),
});
export type CleanupActionRequest = z.input<typeof cleanupActionRequestSchema>;

export const cleanupActionResponseSchema = z.object({ ok: z.literal(true) });
