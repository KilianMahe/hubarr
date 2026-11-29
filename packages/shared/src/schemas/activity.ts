// SPDX-License-Identifier: AGPL-3.0-or-later
// Contrats de l'activité des serveurs média (P3e) : Tautulli (Plex), Tracearr
// et Emby partagent une forme de session et d'activité (`normalizeSession`
// des trois clients de l'original), en `camelCase`. Les affiches sont des
// chemins du **proxy** de Hubarr (`/api/<service>/image?…`), jamais une URL
// de l'instance.

import { z } from 'zod';

const nullableString = z.string().nullable();
const nullableNumber = z.number().nullable();

export const ACTIVITY_SERVICES = ['tautulli', 'tracearr', 'emby'] as const;
export type ActivityServiceId = (typeof ACTIVITY_SERVICES)[number];

/** Sources du widget d'activité, dans l'ordre historique (`ActivitySource::SERVICES`). */
export const ACTIVITY_SOURCES = ['tautulli', 'tracearr'] as const;
export type ActivitySourceId = (typeof ACTIVITY_SOURCES)[number];

/**
 * Source de l'activité en direct (`ActivitySource::resolve`) : la préférence
 * ne fait que réordonner les candidats ; un service inutilisable cède la
 * place à l'autre, `auto` garde l'ordre historique (Tautulli d'abord).
 */
export function resolveActivitySource(
  preferred: string | null | undefined,
  isUsable: (service: ActivitySourceId) => boolean,
): ActivitySourceId | null {
  const order: ActivitySourceId[] = [...ACTIVITY_SOURCES];
  const first = ACTIVITY_SOURCES.find((service) => service === preferred);
  if (first !== undefined) order.sort((a, b) => (a === first ? -1 : b === first ? 1 : 0));
  return order.find((service) => isUsable(service)) ?? null;
}

/** Fiche TMDB d'un élément en cours (aperçu rapide). */
export const quickLookSchema = z.object({
  type: z.enum(['movie', 'tv']).nullable(),
  id: nullableNumber,
});
export type QuickLook = z.infer<typeof quickLookSchema>;

export const activitySessionSchema = z.object({
  sessionKey: nullableString,
  /** Identifiant de l'élément (Plex `rating_key`, Emby `Id`) ; `null` pour Tracearr. */
  ratingKey: nullableString,
  /** Fiche TMDB déjà connue (Tracearr), sinon `null`. */
  quickLook: quickLookSchema.nullable(),
  state: nullableString,
  title: nullableString,
  grandparentTitle: nullableString,
  episodeCode: nullableString,
  year: nullableString,
  mediaType: nullableString,
  /** Chemin du proxy d'images de Hubarr. */
  poster: nullableString,
  serverName: nullableString,
  userDisplayName: nullableString,
  product: nullableString,
  player: nullableString,
  device: nullableString,
  platform: nullableString,
  quality: nullableString,
  videoDecision: nullableString,
  audioDecision: nullableString,
  subtitleDecision: nullableString,
  dynamicRange: nullableString,
  videoCodec: nullableString,
  streamVideoCodec: nullableString,
  audioCodec: nullableString,
  streamAudioCodec: nullableString,
  /** `direct play`, `copy` ou `transcode`. */
  transcodeDecision: nullableString,
  /** `lan` ou `wan`. */
  location: nullableString,
  bandwidthKbps: z.number(),
  progressPercent: z.number(),
  /** Durée de l'élément et position de lecture, en ms (« 42 / 112 min »), si connues. */
  durationMs: nullableNumber.optional(),
  viewOffsetMs: nullableNumber.optional(),
});
export type ActivitySession = z.infer<typeof activitySessionSchema>;

/** Longueur maximale du message montré au spectateur quand une lecture est arrêtée. */
export const TERMINATE_REASON_MAX = 200;

/**
 * Arrêt d'une lecture en cours (Tracearr, `POST /api/v1/public/streams/:id/terminate`) :
 * message facultatif affiché au spectateur.
 */
export const terminateSessionRequestSchema = z.object({
  reason: z.string().trim().max(TERMINATE_REASON_MAX).optional(),
});
export type TerminateSessionRequest = z.infer<typeof terminateSessionRequestSchema>;

/** Erreurs de l'activité, rendues en 200 comme l'original (le widget les affiche). */
export const ACTIVITY_ERRORS = ['unconfigured', 'unreachable', 'auth'] as const;

export const activitySchema = z.object({
  enabled: z.boolean(),
  configured: z.boolean(),
  connected: z.boolean(),
  error: z.enum(ACTIVITY_ERRORS).nullable(),
  streamCount: z.number(),
  directPlayCount: z.number(),
  directStreamCount: z.number(),
  transcodeCount: z.number(),
  /** Bande passante en kbit/s (Tautulli, Emby) ; `null` pour Tracearr. */
  bandwidth: z
    .object({ totalKbps: z.number(), lanKbps: z.number(), wanKbps: z.number() })
    .nullable(),
  /** Débit total affiché par Tracearr (« 24.5 Mbps »), sinon `null`. */
  totalBitrate: nullableString,
  sessions: z.array(activitySessionSchema),
});
export type Activity = z.infer<typeof activitySchema>;

/** Série d'un graphique (`normalizePlaysByDate`). */
export const chartSchema = z.object({
  categories: z.array(z.string()),
  series: z.array(z.object({ name: z.string(), data: z.array(z.number()) })),
});
export type Chart = z.infer<typeof chartSchema>;

export const TAUTULLI_RANGES = [7, 30, 90] as const;
export const tautulliChartQuerySchema = z.object({
  range: z.coerce.number().int().catch(30),
  metric: z.string().catch('plays'),
  user: z.string().catch(''),
  mode: z.string().catch('media'),
});

const statItem = z.object({
  ratingKey: nullableString,
  title: nullableString,
  year: nullableString,
  poster: nullableString,
  plays: z.number(),
  duration: z.number(),
  usersWatched: z.number(),
});
export const tautulliStatsSchema = z.object({
  topMovies: z.array(statItem),
  topShows: z.array(statItem),
  popularMovies: z.array(statItem),
  popularShows: z.array(statItem),
  topUsers: z.array(
    z.object({ userDisplayName: nullableString, plays: z.number(), duration: z.number() }),
  ),
  topPlatforms: z.array(
    z.object({ platform: nullableString, plays: z.number(), duration: z.number() }),
  ),
  /** Pic de flux simultanés ; `started` : début du pic (horodatage Unix, s). */
  mostConcurrent: z.array(
    z.object({ title: nullableString, count: z.number(), started: nullableNumber.optional() }),
  ),
});
export type TautulliStats = z.infer<typeof tautulliStatsSchema>;

export const tautulliHistoryItemSchema = z.object({
  ratingKey: nullableString,
  mediaType: nullableString,
  title: nullableString,
  grandparentTitle: nullableString,
  year: nullableString,
  episodeCode: nullableString,
  poster: nullableString,
  userDisplayName: nullableString,
  /** Secondes Unix. */
  watchedAt: z.number(),
  percentComplete: z.number(),
});
export const tautulliHistorySchema = z.array(tautulliHistoryItemSchema);
export type TautulliHistoryItem = z.infer<typeof tautulliHistoryItemSchema>;

export const tautulliLibrarySchema = z.object({
  name: nullableString,
  type: nullableString,
  count: z.number(),
  childCount: nullableNumber,
});
export const tautulliLibrariesSchema = z.array(tautulliLibrarySchema);

export const tautulliUserSchema = z.object({
  friendlyName: nullableString,
  lastSeen: z.number(),
  lastPlayed: nullableString,
  plays: z.number(),
  durationSeconds: z.number(),
});
export const tautulliUsersSchema = z.array(tautulliUserSchema);
export const tautulliUserNamesSchema = z.array(z.object({ name: z.string(), id: z.string() }));

export const tautulliMetadataSchema = z.object({
  error: z.enum(['unconfigured', 'unreachable', 'auth', 'not_found']).nullable(),
  metadata: z
    .object({
      mediaType: nullableString,
      title: nullableString,
      grandparentTitle: nullableString,
      year: nullableString,
      season: nullableNumber,
      episode: nullableNumber,
      summary: nullableString,
      tagline: nullableString,
      contentRating: nullableString,
      durationMs: z.number(),
      genres: z.array(z.string()),
      ratings: z.object({ critic: nullableNumber, audience: nullableNumber }),
      directors: z.array(z.string()),
      writers: z.array(z.string()),
      cast: z.array(z.string()),
      studio: nullableString,
      releaseDate: nullableString,
      media: z.object({
        resolution: nullableString,
        videoCodec: nullableString,
        audioCodec: nullableString,
        container: nullableString,
        bitrateKbps: z.number(),
      }),
    })
    .nullable(),
});
export type TautulliMetadata = z.infer<typeof tautulliMetadataSchema>;

export const TRACEARR_PERIODS = ['week', 'month', 'year'] as const;

export const tracearrStatsSchema = z.object({
  activeStreams: z.number(),
  totalUsers: z.number(),
  plays30d: z.number(),
  violations7d: z.number(),
  todayPlays: z.number(),
  watchTimeHours: z.number(),
  activeUsersToday: z.number(),
  alertsLast24h: z.number(),
});
export type TracearrStats = z.infer<typeof tracearrStatsSchema>;

export const tracearrChartsSchema = z.object({
  plays: chartSchema,
  concurrent: chartSchema,
  hour: chartSchema,
  dow: chartSchema,
  platforms: chartSchema,
  quality: z.object({
    directPlay: z.number(),
    directStream: z.number(),
    transcode: z.number(),
    total: z.number(),
    directPlayPercent: z.number(),
    directStreamPercent: z.number(),
    transcodePercent: z.number(),
  }),
});
export type TracearrCharts = z.infer<typeof tracearrChartsSchema>;

export const tracearrHistoryItemSchema = z.object({
  quickLook: quickLookSchema.nullable(),
  title: nullableString,
  year: nullableString,
  mediaType: nullableString,
  poster: nullableString,
  serverName: nullableString,
  /**
   * Jeton opaque de l'utilisateur (fiche utilisateur, P5d.2) : l'identifiant
   * Tracearr lui-même ne sort jamais du serveur (D148).
   */
  userKey: nullableString,
  userDisplayName: nullableString,
  /** Série d'un épisode (regroupement des titres les plus vus). */
  showTitle: nullableString,
  platform: nullableString,
  watchedAt: z.number(),
  durationMs: z.number(),
  watched: z.boolean(),
  percentComplete: z.number(),
  /** Détail d'une lecture (fiche de l'historique), quand Tracearr le donne. */
  stoppedAt: nullableNumber.optional(),
  totalDurationMs: nullableNumber.optional(),
  product: nullableString.optional(),
  player: nullableString.optional(),
  device: nullableString.optional(),
  quality: nullableString.optional(),
  /** `direct play`, `copy` ou `transcode`. */
  transcodeDecision: nullableString.optional(),
  videoDecision: nullableString.optional(),
  audioDecision: nullableString.optional(),
  bitrateKbps: nullableNumber.optional(),
});
export const tracearrHistorySchema = z.object({
  rows: z.array(tracearrHistoryItemSchema),
  nextCursor: nullableString,
});
export type TracearrHistory = z.infer<typeof tracearrHistorySchema>;

export const tracearrUserSchema = z.object({
  /** Jeton opaque (voir `userKey`), sert d'adresse à la fiche utilisateur. */
  key: nullableString,
  displayName: nullableString,
  serverName: nullableString,
  lastSeen: z.number(),
  plays: z.number(),
  trustScore: nullableNumber,
});
export const tracearrUsersSchema = z.array(tracearrUserSchema);
export type TracearrUser = z.infer<typeof tracearrUserSchema>;

/** Nombre de lectures par libellé (plateformes, titres les plus vus). */
const tracearrCountSchema = z.object({ name: z.string(), plays: z.number() });

/**
 * Fiche d'un utilisateur Tracearr (P5d.2, V23) : ses dernières lectures et des
 * statistiques calculées sur celles-ci (fenêtre bornée, voir `scannedRows`).
 */
export const tracearrUserDetailSchema = z.object({
  user: tracearrUserSchema,
  stats: z.object({
    plays: z.number(),
    watchTimeMs: z.number(),
    movies: z.number(),
    episodes: z.number(),
    lastSeen: z.number(),
    platforms: z.array(tracearrCountSchema),
    topTitles: z.array(tracearrCountSchema),
  }),
  history: z.array(tracearrHistoryItemSchema),
  /** Lignes d'historique parcourues (toutes utilisateurs confondus). */
  scannedRows: z.number(),
  /** Vrai si l'historique est plus long que la fenêtre parcourue. */
  truncated: z.boolean(),
});
export type TracearrUserDetail = z.infer<typeof tracearrUserDetailSchema>;

// ── Comparaison des utilisateurs Tracearr ────────────────────────────────────

/** Périodes de la comparaison : 7 jours, 30 jours, 1 an, depuis le début. */
export const TRACEARR_COMPARISON_PERIODS = ['7d', '30d', '1y', 'all'] as const;
export type TracearrComparisonPeriod = (typeof TRACEARR_COMPARISON_PERIODS)[number];

/** Lectures et durée par plateforme. */
const tracearrPlatformUsageSchema = z.object({
  name: z.string(),
  plays: z.number(),
  watchTimeMs: z.number(),
});

/**
 * Comparaison des utilisateurs sur une période : lectures, durée, films et
 * épisodes, plateformes. Calculée sur l'historique (au plus `scannedRows`
 * lignes parcourues ; `truncated` si la période en compte davantage).
 */
export const tracearrComparisonSchema = z.object({
  period: z.enum(TRACEARR_COMPARISON_PERIODS),
  users: z.array(
    z.object({
      /** Jeton opaque (fiche utilisateur), `null` si l'historique n'en porte pas. */
      key: nullableString,
      displayName: z.string(),
      plays: z.number(),
      watchTimeMs: z.number(),
      movies: z.number(),
      episodes: z.number(),
      lastSeen: z.number(),
      /** Plateformes de l'utilisateur, les plus utilisées d'abord. */
      platforms: z.array(tracearrPlatformUsageSchema),
    }),
  ),
  /** Toutes plateformes confondues, les plus utilisées d'abord. */
  platforms: z.array(tracearrPlatformUsageSchema),
  totals: z.object({ plays: z.number(), watchTimeMs: z.number() }),
  scannedRows: z.number(),
  truncated: z.boolean(),
});
export type TracearrComparison = z.infer<typeof tracearrComparisonSchema>;

/** Dernier ajout d'Emby (page Emby, plan des écarts D2). */
export const embyLatestItemSchema = z.object({
  id: z.string(),
  title: nullableString,
  /** Série d'un épisode, sinon `null`. */
  seriesName: nullableString,
  year: nullableString,
  mediaType: nullableString,
  /** Chemin du proxy d'images de Hubarr. */
  poster: nullableString,
  /** Date d'ajout (ISO 8601). */
  addedAt: nullableString,
});
export type EmbyLatestItem = z.infer<typeof embyLatestItemSchema>;
export const embyLatestSchema = z.array(embyLatestItemSchema);
