// SPDX-License-Identifier: AGPL-3.0-or-later
// Page « Activité » unique (refonte Cinéma, lot 9 Activité) : lectures en
// cours, historique et statistiques **fusionnés** de toutes les sources
// d'activité que le compte peut lire (Tracearr, Tautulli, Plex, Emby,
// Jellyfin), dédoublonnés (une lecture vue par plusieurs sources ne compte
// qu'une fois, voir `apps/server/src/modules/activity/hub.ts`) et filtrables
// par serveur. Les statistiques sont recalculées par Hubarr sur l'historique
// fusionné (365 jours au plus, `ACTIVITY_HUB_SCAN_MAX` lectures par source).

import { z } from 'zod';
import {
  ACTIVITY_SERVICES,
  activitySessionSchema,
  chartSchema,
  quickLookSchema,
  watchRankItemSchema,
  watchSummarySchema,
} from './activity';

const nullableString = z.string().nullable();
const nullableNumber = z.number().nullable();

export const activityServiceSchema = z.enum(ACTIVITY_SERVICES);

/** Périodes des statistiques et du résumé : semaine, mois, année. */
export const ACTIVITY_PERIODS = ['week', 'month', 'year'] as const;
export type ActivityPeriod = (typeof ACTIVITY_PERIODS)[number];
export const ACTIVITY_PERIOD_DAYS: Record<ActivityPeriod, number> = {
  week: 7,
  month: 30,
  year: 365,
};
/** Profondeur des historiques lus : la plus longue période. */
export const ACTIVITY_HUB_DAYS = ACTIVITY_PERIOD_DAYS.year;
/** Lectures lues au plus par source (au-delà, `truncated`). */
export const ACTIVITY_HUB_SCAN_MAX = 5_000;
/** Lectures d'une page de l'historique fusionné. */
export const ACTIVITY_HISTORY_PAGE_SIZE = 25;

/** Clé d'un serveur : nom en minuscules, sans espaces autour. */
export const activityServerKeySchema = z.string().trim().min(1).max(200);

/** Filtre commun : un serveur (`key`), ou tous. */
export const activityHubQuerySchema = z.object({
  server: activityServerKeySchema.optional().catch(undefined),
});

export const activityHubPeriodQuerySchema = activityHubQuerySchema.extend({
  period: z.enum(ACTIVITY_PERIODS).catch('month'),
});

export const activityStatsQuerySchema = activityHubPeriodQuerySchema.extend({
  /** Spectateur (`id` de la liste `users`), ou tous. */
  user: z.string().trim().min(1).max(200).optional().catch(undefined),
});
export type ActivityStatsQuery = z.infer<typeof activityStatsQuerySchema>;

export const activityHistoryQuerySchema = activityHubQuerySchema.extend({
  /** Rang de la première lecture de la page (curseur opaque côté client). */
  cursor: z.coerce.number().int().min(0).max(100_000).catch(0),
});
export type ActivityHistoryQuery = z.infer<typeof activityHistoryQuerySchema>;

/** Serveur média vu par les sources (filtre par serveur). */
export const activityServerSchema = z.object({
  key: z.string(),
  name: z.string(),
  /** Type du serveur, s'il est connu (Tracearr seul ne le donne pas). */
  kind: z.enum(['plex', 'emby', 'jellyfin']).nullable(),
});
export type ActivityServer = z.infer<typeof activityServerSchema>;

/** État d'une source lue pour la réponse : `available` faux si elle n'a pas répondu. */
export const activitySourceStateSchema = z.object({
  service: activityServiceSchema,
  available: z.boolean(),
});
export type ActivitySourceState = z.infer<typeof activitySourceStateSchema>;

/** Page Activité : sources lisibles par le compte et serveurs connus. */
export const activityHubSchema = z.object({
  sources: z.array(activityServiceSchema),
  servers: z.array(activityServerSchema),
});
export type ActivityHub = z.infer<typeof activityHubSchema>;

/** Lecture en cours fusionnée. */
export const hubSessionSchema = activitySessionSchema.extend({
  /** Identifiant unique dans la liste. */
  id: z.string(),
  /** Sources qui voient cette lecture, la plus riche d'abord. */
  sources: z.array(activityServiceSchema).min(1),
  serverKey: nullableString,
  /** Identifiant de la lecture chez Tracearr (arrêt), sinon `null`. */
  terminateId: nullableString,
  /** Source de `ratingKey` (aperçu rapide), `null` sans identifiant. */
  ratingSource: activityServiceSchema.nullable(),
});
export type HubSession = z.infer<typeof hubSessionSchema>;

export const hubNowSchema = z.object({
  sources: z.array(activitySourceStateSchema),
  streamCount: z.number(),
  directPlayCount: z.number(),
  directStreamCount: z.number(),
  transcodeCount: z.number(),
  /** Bande passante totale (kbit/s) des sources qui la donnent, sinon `null`. */
  bandwidthKbps: nullableNumber,
  sessions: z.array(hubSessionSchema),
});
export type HubNow = z.infer<typeof hubNowSchema>;

/** Lecture de l'historique fusionné. */
export const hubPlaySchema = z.object({
  id: z.string(),
  sources: z.array(activityServiceSchema).min(1),
  serverKey: nullableString,
  serverName: nullableString,
  /** `movie`, `episode`… */
  mediaType: nullableString,
  /** Titre du film, ou de l'épisode. */
  title: nullableString,
  /** Série d'un épisode. */
  showTitle: nullableString,
  episodeCode: nullableString,
  year: nullableString,
  poster: nullableString,
  /** Fiche TMDB connue (Tracearr), sinon `null`. */
  quickLook: quickLookSchema.nullable(),
  ratingKey: nullableString,
  ratingSource: activityServiceSchema.nullable(),
  userName: nullableString,
  /** Jeton de la fiche utilisateur Tracearr. */
  userKey: nullableString,
  /** Début (secondes Unix ; estimé pour Plex, qui ne date que la fin). */
  startedAt: z.number(),
  stoppedAt: nullableNumber,
  /** Durée vue (ms) ; estimée par la durée du titre pour Plex. */
  watchedMs: z.number(),
  totalDurationMs: nullableNumber,
  percentComplete: nullableNumber,
  platform: nullableString,
  product: nullableString,
  player: nullableString,
  device: nullableString,
  quality: nullableString,
  /** `direct play`, `copy` ou `transcode`. */
  transcodeDecision: nullableString,
  videoDecision: nullableString,
  audioDecision: nullableString,
  bitrateKbps: nullableNumber,
  /** Vu en entier selon la source (Tracearr), `null` si inconnu. */
  watched: z.boolean().nullable(),
});
export type HubPlay = z.infer<typeof hubPlaySchema>;

export const hubHistorySchema = z.object({
  sources: z.array(activitySourceStateSchema),
  rows: z.array(hubPlaySchema),
  /** Curseur de la page suivante, `null` à la fin. */
  nextCursor: z.number().nullable(),
  /** Une source a plus de lectures que celles lues. */
  truncated: z.boolean(),
});
export type HubHistory = z.infer<typeof hubHistorySchema>;

/** Résumé : visionnage de la période, aujourd'hui, et dernières lectures. */
export const hubSummarySchema = watchSummarySchema.extend({
  period: z.enum(ACTIVITY_PERIODS),
  sources: z.array(activitySourceStateSchema),
  today: z.object({ plays: z.number(), watchTimeMs: z.number(), viewers: z.number() }),
  /** Lectures et spectateurs des 30 derniers jours (tuiles du résumé). */
  month: z.object({ plays: z.number(), viewers: z.number() }),
  /** Alertes Tracearr des 7 derniers jours, `null` sans Tracearr. */
  alerts7d: nullableNumber,
  recent: z.array(hubPlaySchema),
});
export type HubSummary = z.infer<typeof hubSummarySchema>;

/**
 * Statistiques recalculées sur l'historique fusionné. Graphiques à deux
 * séries `movies` et `episodes` (catégories traduites par l'interface : jour
 * `AAAA-MM-JJ` — début de semaine pour l'année —, jour de la semaine `1`
 * (lundi) à `7`, heure `0` à `23`, fuseau du serveur Hubarr) ; `concurrent` :
 * pic de lectures simultanées par jour (série `peak`).
 */
export const hubStatsSchema = z.object({
  period: z.enum(ACTIVITY_PERIODS),
  sources: z.array(activitySourceStateSchema),
  available: z.boolean(),
  truncated: z.boolean(),
  /** Spectateurs de la période (filtre par spectateur). */
  users: z.array(z.object({ id: z.string(), name: z.string() })),
  totals: z.object({
    plays: z.number(),
    watchTimeMs: z.number(),
    viewers: z.number(),
    transcodePercent: nullableNumber,
    peakConcurrent: z.number(),
  }),
  topUsers: z.array(watchRankItemSchema),
  topMovies: z.array(watchRankItemSchema),
  topShows: z.array(watchRankItemSchema),
  topClients: z.array(watchRankItemSchema),
  busiestDay: z.object({ date: z.string(), plays: z.number() }).nullable(),
  /** Lectures au mode connu : direct, flux direct (copie), transcodage. */
  quality: z.object({ directPlay: z.number(), directStream: z.number(), transcode: z.number() }),
  daily: chartSchema,
  weekdays: chartSchema,
  hours: chartSchema,
  concurrent: chartSchema,
  platforms: chartSchema,
  byUser: chartSchema,
});
export type HubStats = z.infer<typeof hubStatsSchema>;
