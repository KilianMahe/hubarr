// SPDX-License-Identifier: AGPL-3.0-or-later
// Langues audio et sous-titres automatiques (lot 17, Plex) : quand un
// utilisateur change de piste audio ou de sous-titres sur un épisode, le même
// choix est appliqué aux autres épisodes de la série, avec son propre jeton.
// Réglage global admin (Paramètres › Automatisations › Langues automatiques) ;
// chaque utilisateur Plex peut en être exclu, par l'admin ou, pour un compte
// Hubarr relié à Plex, depuis son profil.
//   GET  /api/admin/settings/plex-languages        réglages, utilisateurs, historique
//   POST /api/admin/settings/plex-languages        enregistrement partiel
//   GET  /api/profil/plex-languages                état pour le compte connecté
//   POST /api/profil/plex-languages                activation pour le compte connecté

import { z } from 'zod';

/**
 * Épisodes mis à jour à partir de l'épisode regardé : les suivants de la
 * série, toute la saison, ou toute la série.
 */
export const PLEX_LANGUAGE_SCOPES = ['next', 'season', 'show'] as const;
export type PlexLanguageScope = (typeof PLEX_LANGUAGE_SCOPES)[number];

export const plexLanguageSettingsSchema = z.object({
  enabled: z.boolean(),
  scope: z.enum(PLEX_LANGUAGE_SCOPES),
  /** Sous-titres suivis aussi (sinon l'audio seul). */
  subtitles: z.boolean(),
  /** Nouveaux épisodes réglés à leur ajout d'après le dernier épisode vu. */
  newEpisodes: z.boolean(),
  /** Notification `auto_action` à chaque propagation. */
  notify: z.boolean(),
  /** Utilisateurs Plex exclus (identifiant plex.tv). */
  excludedUsers: z.array(z.string().regex(/^\d+$/)).max(500),
});
export type PlexLanguageSettings = z.infer<typeof plexLanguageSettingsSchema>;

export const DEFAULT_PLEX_LANGUAGE_SETTINGS: PlexLanguageSettings = {
  enabled: false,
  scope: 'next',
  subtitles: true,
  newEpisodes: true,
  notify: false,
  excludedUsers: [],
};

export const plexLanguageSettingsSaveSchema = plexLanguageSettingsSchema.partial();
export type PlexLanguageSettingsSave = z.infer<typeof plexLanguageSettingsSaveSchema>;

/** Piste retenue, pour l'historique : langue et libellé de Plex. */
export const plexLanguageTrackSchema = z.object({
  language: z.string().nullable(),
  label: z.string().nullable(),
});
export type PlexLanguageTrack = z.infer<typeof plexLanguageTrackSchema>;

/** Déclencheur : lecture d'un épisode, ou ajout d'un nouvel épisode. */
export const PLEX_LANGUAGE_TRIGGERS = ['play', 'new_episode'] as const;

/** Propagation appliquée. */
export const plexLanguageChangeSchema = z.object({
  at: z.iso.datetime(),
  trigger: z.enum(PLEX_LANGUAGE_TRIGGERS),
  userId: z.string(),
  userName: z.string(),
  show: z.string(),
  /** Épisode de référence (`S01E02`). */
  reference: z.string(),
  audio: plexLanguageTrackSchema.nullable(),
  /** Sous-titres retenus ; `null` : aucun (ou non suivis). */
  subtitle: plexLanguageTrackSchema.nullable(),
  /** Épisodes modifiés. */
  episodes: z.number().int().nonnegative(),
});
export type PlexLanguageChange = z.infer<typeof plexLanguageChangeSchema>;

/** Utilisateur du serveur Plex (propriétaire et partages). */
export const plexLanguageUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  owner: z.boolean(),
  enabled: z.boolean(),
});
export type PlexLanguageUser = z.infer<typeof plexLanguageUserSchema>;

export const plexLanguageResponseSchema = z.object({
  settings: plexLanguageSettingsSchema,
  /** Plex configuré. */
  configured: z.boolean(),
  /** Écoute des événements de Plex : connectée, sondage de repli, arrêtée. */
  listener: z.enum(['connected', 'polling', 'stopped']),
  /** `null` si Plex ou plex.tv ne répond pas. */
  users: z.array(plexLanguageUserSchema).nullable(),
  /** Dernières propagations, de la plus récente à la plus ancienne. */
  history: z.array(plexLanguageChangeSchema),
});
export type PlexLanguageResponse = z.infer<typeof plexLanguageResponseSchema>;

/** Réglage du compte connecté (profil). */
export const plexLanguageProfileSchema = z.object({
  /** Fonction activée par l'admin et compte relié à Plex. */
  available: z.boolean(),
  enabled: z.boolean(),
});
export type PlexLanguageProfile = z.infer<typeof plexLanguageProfileSchema>;

export const plexLanguageProfileSaveSchema = z.object({ enabled: z.boolean() });
export type PlexLanguageProfileSave = z.infer<typeof plexLanguageProfileSaveSchema>;
