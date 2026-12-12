// SPDX-License-Identifier: AGPL-3.0-or-later
// Contrats du calendrier (P4.2) : sorties Radarr (cinéma, numérique,
// physique), épisodes Sonarr, sorties d'albums Lidarr (lot 35c) et de livres
// Chaptarr (lot 36c) de toutes
// les instances actives, et tomes annoncés des suivis Audible du compte
// (#460), dédoublonnés
// entre instances (lot 32 : une sortie suivie en 1080p et en 4K n'apparaît
// qu'une fois, avec la liste de ses instances).

import { z } from 'zod';
import { audibleMarketSchema } from './audible';
import { bookMediaTypeSchema } from './books';

/** Chaptarr, instance unique (lot 36c) : repère de ses sorties (slug, filtre « Instances »). */
export const CHAPTARR_CALENDAR_SLUG = 'chaptarr';
/** Audible, service sans instance (#460) : repère de ses tomes (slug, filtre « Instances »). */
export const AUDIBLE_CALENDAR_SLUG = 'audible';

const nullableString = z.string().nullable();
const nullableNumber = z.number().nullable();

export const CALENDAR_RELEASE_TYPES = [
  'cinema',
  'digital',
  'physical',
  'unknown',
  'episode',
  'album',
  'book',
  'audible',
] as const;
export type CalendarReleaseType = (typeof CALENDAR_RELEASE_TYPES)[number];

/**
 * Statut de téléchargement d'une sortie, qui donne sa couleur dans le
 * calendrier : fichier présent, dans la file de l'instance, manquant (sorti et
 * suivi, sans fichier), à venir, ou non suivi.
 */
export const CALENDAR_DOWNLOAD_STATUSES = [
  'downloaded',
  'downloading',
  'missing',
  'upcoming',
  'unmonitored',
] as const;
export type CalendarDownloadStatus = (typeof CALENDAR_DOWNLOAD_STATUSES)[number];

/**
 * Avancement d'un état (plus grand = plus avancé) : téléchargé, puis en cours,
 * manquant, à venir, non suivi. Une sortie suivie par plusieurs instances
 * prend l'état le plus avancé.
 */
export const calendarStatusRank = (status: CalendarDownloadStatus): number =>
  CALENDAR_DOWNLOAD_STATUSES.length - 1 - CALENDAR_DOWNLOAD_STATUSES.indexOf(status);

/** Une instance qui suit la sortie, avec son propre état. */
export const calendarEventInstanceSchema = z.object({
  slug: z.string(),
  name: z.string(),
  /** Id du film, de la série, de l'album ou du livre dans cette instance. */
  id: nullableNumber,
  downloadStatus: z.enum(CALENDAR_DOWNLOAD_STATUSES),
});
export type CalendarEventInstance = z.infer<typeof calendarEventInstanceSchema>;

export const calendarEventSchema = z.object({
  type: z.enum(['film', 'episode', 'album', 'book', 'audible']),
  releaseType: z.enum(CALENDAR_RELEASE_TYPES),
  /** Jour de l'événement (« AAAA-MM-JJ ») ; `null` pour un film sans date. */
  date: nullableString,
  /** Instant de diffusion d'un épisode (ISO 8601), pour afficher l'heure. */
  airDateUtc: nullableString,
  /** Titre du film, de l'épisode ou de l'album. */
  title: z.string(),
  seriesTitle: nullableString,
  /** Artiste d'un album (Lidarr, lot 35c). */
  artistName: nullableString.optional(),
  /** Auteur et format d'un livre (Chaptarr, lot 36c). */
  authorName: nullableString.optional(),
  mediaType: bookMediaTypeSchema.nullable().optional(),
  /**
   * Tome d'un suivi Audible (#460) : numéro dans la série, marché, et état
   * « annoncé » (date à venir) ou « disponible » (date atteinte). Le titre de
   * la série suivie est dans `seriesTitle`, l'id du suivi dans `id`.
   */
  asin: nullableString.optional(),
  sequence: nullableString.optional(),
  market: audibleMarketSchema.optional(),
  audibleState: z.enum(['announced', 'released']).optional(),
  season: nullableNumber,
  episode: nullableNumber,
  year: nullableNumber,
  poster: nullableString,
  fanart: nullableString,
  overview: nullableString,
  status: nullableString,
  hasFile: z.boolean(),
  monitored: z.boolean(),
  downloadStatus: z.enum(CALENDAR_DOWNLOAD_STATUSES),
  /**
   * Id du film (Radarr), de la série (Sonarr), de l'album (Lidarr) ou du livre
   * (Chaptarr) dans l'instance ; id du suivi pour un tome Audible.
   */
  id: nullableNumber,
  /** Identifiants externes du film ou de la série (« Vu », lot 30). */
  tmdbId: nullableNumber,
  tvdbId: nullableNumber,
  runtime: nullableNumber,
  studio: nullableString,
  network: nullableString,
  genres: z.array(z.string()),
  certification: nullableString,
  /**
   * Instance retenue pour l'état affiché et l'ouverture de la fiche : celle à
   * l'état le plus avancé (`downloadStatus`, `hasFile`, `monitored` et `id`
   * sont les siens).
   */
  instanceSlug: z.string(),
  instanceName: z.string(),
  /** Toutes les instances qui suivent la sortie, dans l'ordre des instances. */
  instances: z.array(calendarEventInstanceSchema),
});
export type CalendarEvent = z.infer<typeof calendarEventSchema>;

export const calendarResponseSchema = z.object({
  events: z.array(calendarEventSchema),
  totalFilms: z.number(),
  totalEpisodes: z.number(),
  /** Albums (Lidarr, lot 35c) ; absents d'une réponse plus ancienne. */
  totalAlbums: z.number().optional(),
  /** Livres (Chaptarr, lot 36c). */
  totalBooks: z.number().optional(),
  /** Tomes Audible des suivis du compte (#460). */
  totalAudible: z.number().optional(),
  radarrFailed: z.boolean(),
  sonarrFailed: z.boolean(),
  lidarrFailed: z.boolean().optional(),
  chaptarrFailed: z.boolean().optional(),
  radarrConfigured: z.boolean(),
  sonarrConfigured: z.boolean(),
  lidarrConfigured: z.boolean().optional(),
  chaptarrConfigured: z.boolean().optional(),
  /** Service Audible activé et lisible par le compte, avec au moins un suivi. */
  audibleConfigured: z.boolean().optional(),
});
export type CalendarResponse = z.infer<typeof calendarResponseSchema>;
