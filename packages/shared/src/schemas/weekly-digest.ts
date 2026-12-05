// SPDX-License-Identifier: AGPL-3.0-or-later
// Résumé de la semaine (lot 39) : les fichiers importés des sept derniers jours
// (films Radarr, épisodes Sonarr groupés par série, albums Lidarr, livres
// Chaptarr) et les titres les plus regardés, d'une seule source (Tracearr, à
// défaut Tautulli, à défaut Plex). Page `/resume-semaine`, ouverte à tous les
// comptes (services et instances qu'ils peuvent lire), et notification
// `weekly_digest` envoyée chaque semaine au jour et à l'heure réglés dans
// Paramètres › Notifications.

import { z } from 'zod';
import { watchSummarySchema } from './activity';

/** Période du résumé (jours). */
export const WEEKLY_DIGEST_DAYS = 7;
/** Titres montrés au plus par section (le total compte tout). */
export const WEEKLY_DIGEST_ITEM_LIMIT = 24;

/** Sources des titres les plus regardés, par ordre de préférence. */
export const WEEKLY_DIGEST_WATCH_SOURCES = ['tracearr', 'tautulli', 'plex'] as const;
export type WeeklyDigestWatchSource = (typeof WEEKLY_DIGEST_WATCH_SOURCES)[number];

/** Sections des ajouts. */
export const WEEKLY_DIGEST_SECTIONS = ['movies', 'episodes', 'albums', 'books'] as const;
export type WeeklyDigestSection = (typeof WEEKLY_DIGEST_SECTIONS)[number];

/**
 * Titre importé dans la semaine : film, série (ses épisodes importés), album
 * (ses pistes importées) ou livre.
 */
export const weeklyDigestItemSchema = z.object({
  /** Identifiant du film, de la série, de l'album ou du livre dans son instance. */
  id: z.number().int(),
  /** Instance Radarr, Sonarr ou Lidarr ; `null` pour Chaptarr (instance unique). */
  slug: z.string().nullable(),
  title: z.string(),
  /** Artiste d'un album, auteur d'un livre, année d'un film ; sinon `null`. */
  subtitle: z.string().nullable(),
  /** Affiche ou pochette (TMDB, ou chemin du proxy de Hubarr). */
  poster: z.string().nullable(),
  /** Fichiers importés : épisodes d'une série, pistes d'un album, 1 sinon. */
  count: z.number().int(),
  /** Dernier import du titre dans la semaine. */
  importedAt: z.iso.datetime(),
});
export type WeeklyDigestItem = z.infer<typeof weeklyDigestItemSchema>;

export const weeklyDigestAdditionsSchema = z.object({
  /** Faux si le service n'est pas configuré ou pas lisible par le compte. */
  available: z.boolean(),
  /** Films, épisodes, albums ou livres importés dans la semaine. */
  total: z.number().int(),
  /** Du plus récent au plus ancien, au plus `WEEKLY_DIGEST_ITEM_LIMIT`. */
  items: z.array(weeklyDigestItemSchema),
  /** Instances qui n'ont pas répondu (noms affichés) : la section est incomplète. */
  failed: z.array(z.string()),
});
export type WeeklyDigestAdditions = z.infer<typeof weeklyDigestAdditionsSchema>;

export const weeklyDigestSchema = z.object({
  /** Début et fin de la période (sept jours glissants). */
  from: z.iso.datetime(),
  to: z.iso.datetime(),
  additions: z.object({
    movies: weeklyDigestAdditionsSchema,
    episodes: weeklyDigestAdditionsSchema,
    albums: weeklyDigestAdditionsSchema,
    books: weeklyDigestAdditionsSchema,
  }),
  /** Titres les plus regardés de la semaine ; `null` sans source lisible. */
  watched: z
    .object({
      source: z.enum(WEEKLY_DIGEST_WATCH_SOURCES),
      summary: watchSummarySchema,
    })
    .nullable(),
});
export type WeeklyDigest = z.infer<typeof weeklyDigestSchema>;

/**
 * Jour (ISO : 1 = lundi … 7 = dimanche) et heure (0-23, fuseau du serveur
 * Hubarr) de l'envoi de la notification.
 */
export const weeklyDigestScheduleSchema = z.object({
  day: z.number().int().min(1).max(7),
  hour: z.number().int().min(0).max(23),
});
export type WeeklyDigestSchedule = z.infer<typeof weeklyDigestScheduleSchema>;

/** Lundi, 9 h. */
export const DEFAULT_WEEKLY_DIGEST_SCHEDULE: WeeklyDigestSchedule = { day: 1, hour: 9 };
