// SPDX-License-Identifier: AGPL-3.0-or-later
// Contrats du suivi de lecture de Plex, d'Emby (lot 8.2) et de Jellyfin (lot 28) :
//   GET  /api/<plex|emby|jellyfin>/progress/me          « Reprendre », « À suivre » et séries en pause
//                                              du compte connecté
//   GET  /api/<…>/progress/users       liste légère des utilisateurs (admin) : nom,
//                                              compte relié, dernière activité et, pour
//                                              Plex, lectures sur 30 jours (lot 26.1)
//   GET  /api/<…>/progress/users/:id   suivi d'un utilisateur (admin), seul à lire
//                                              « Reprendre », « À suivre » et séries en pause
//   GET  /api/admin/users/<emby|jellyfin>  utilisateurs proposés au lien d'un compte (admin)
// Le compte Hubarr est relié à Plex par son compte plex.tv (lot 7), à Emby et
// à Jellyfin par le choix de l'admin (`embyUserId`, `jellyfinUserId`). Aucun
// jeton ne quitte le serveur.

import { z } from 'zod';

export const WATCH_PROGRESS_SERVICES = ['plex', 'emby', 'jellyfin'] as const;
export type WatchProgressService = (typeof WATCH_PROGRESS_SERVICES)[number];

/** Période de l'historique de la vue globale (jours). */
export const WATCH_PROGRESS_HISTORY_DAYS = 30;

/** Identifiant d'un utilisateur Emby ou Jellyfin : 32 caractères hexadécimaux. */
export const embyUserIdSchema = z.string().regex(/^[0-9a-fA-F]{32}$/);

/** Film ou épisode commencé (« Reprendre ») ou prochain épisode (« À suivre »). */
export const progressItemSchema = z.object({
  /** Identifiant de l'élément sur le serveur (aperçu rapide de sa fiche). */
  id: z.string(),
  mediaType: z.enum(['movie', 'episode']),
  title: z.string().nullable(),
  /** Série d'un épisode, `null` pour un film. */
  seriesName: z.string().nullable(),
  /** Identifiant de la série d'un épisode sur le serveur. */
  seriesId: z.string().nullable(),
  /** `S01E02` d'un épisode. */
  episodeCode: z.string().nullable(),
  year: z.string().nullable(),
  /** Affiche (chemin du proxy de Hubarr) : celle de la série pour un épisode. */
  poster: z.string().nullable(),
  /** Avancement (0-100) d'un élément commencé, `null` s'il n'est pas commencé. */
  progressPercent: z.number().nullable(),
  /** Dernière lecture (ISO 8601), `null` si inconnue. */
  lastViewedAt: z.string().nullable(),
});
export type ProgressItem = z.infer<typeof progressItemSchema>;

/** Série commencée, pas finie, absente de « Reprendre » et de « À suivre » : en pause. */
export const pausedShowSchema = z.object({
  id: z.string(),
  title: z.string().nullable(),
  poster: z.string().nullable(),
  /** Épisodes restant à voir. */
  remaining: z.number().int().nonnegative(),
  /** Part vue (0-100). */
  percent: z.number(),
  lastViewedAt: z.string().nullable(),
});
export type PausedShow = z.infer<typeof pausedShowSchema>;

/** Suivi de lecture d'un utilisateur du serveur. */
export const userProgressSchema = z.object({
  /** Faux si le serveur (ou plex.tv) n'a pas répondu. */
  available: z.boolean(),
  resume: z.array(progressItemSchema),
  nextUp: z.array(progressItemSchema),
  /** Séries en pause, de la plus récemment vue à la plus ancienne. */
  paused: z.array(pausedShowSchema),
});
export type UserProgress = z.infer<typeof userProgressSchema>;

export const myWatchProgressSchema = userProgressSchema.extend({
  /** Le compte connecté est relié à un utilisateur du serveur. */
  linked: z.boolean(),
});
export type MyWatchProgress = z.infer<typeof myWatchProgressSchema>;

/**
 * Utilisateur du serveur dans la liste du suivi (admin). Liste légère
 * (lot 26.1) : rien de son suivi n'est lu ici, seulement à l'ouverture de sa page.
 */
export const watchProgressUserSchema = z.object({
  /** Identifiant de l'utilisateur sur le serveur. */
  id: z.string(),
  name: z.string(),
  /** Compte Hubarr relié, `null` s'il n'y en a pas. */
  account: z.object({ id: z.number().int(), displayName: z.string() }).nullable(),
  /**
   * Dernière activité connue (ISO 8601) : dernière lecture de l'historique
   * (Plex, sur la période) ou dernière activité du compte (Emby, Jellyfin) ; `null` sinon.
   */
  lastActivityAt: z.string().nullable(),
  /** Lectures et temps de visionnage sur la période (Plex), `null` sinon. */
  plays: z.number().int().nullable(),
  watchTimeMs: z.number().nullable(),
});
export type WatchProgressUser = z.infer<typeof watchProgressUserSchema>;

export const watchProgressUsersSchema = z.object({
  available: z.boolean(),
  users: z.array(watchProgressUserSchema),
  /** Totaux de l'historique (Plex) sur `WATCH_PROGRESS_HISTORY_DAYS` jours, `null` sans historique. */
  history: z
    .object({
      days: z.number().int(),
      plays: z.number().int(),
      watchTimeMs: z.number(),
      viewers: z.number().int(),
      /** L'historique compte plus de lectures que celles parcourues. */
      truncated: z.boolean(),
    })
    .nullable(),
});
export type WatchProgressUsers = z.infer<typeof watchProgressUsersSchema>;

/** Suivi d'un utilisateur (admin) : son résumé et ses titres. */
export const watchProgressUserDetailSchema = z.object({
  user: watchProgressUserSchema,
  progress: userProgressSchema,
  /** Période des lectures (jours). */
  days: z.number().int(),
});
export type WatchProgressUserDetail = z.infer<typeof watchProgressUserDetailSchema>;

/** Identifiant d'un utilisateur Plex (numérique) ou Emby (hexadécimal). */
export const watchProgressUserIdSchema = z.string().regex(/^[0-9a-fA-F]{1,32}$/);

/** Utilisateurs d'Emby ou de Jellyfin proposés au lien d'un compte. */
export const mediaServerUsersResponseSchema = z.object({
  users: z.array(z.object({ id: z.string(), name: z.string() })),
});
export type MediaServerUsersResponse = z.infer<typeof mediaServerUsersResponseSchema>;
