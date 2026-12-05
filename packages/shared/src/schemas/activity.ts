// SPDX-License-Identifier: AGPL-3.0-or-later
// Contrats de l'activité des serveurs média (P3e) : Tautulli (Plex), Tracearr,
// Emby, Jellyfin et Plex partagent une forme de session et d'activité (`normalizeSession`
// des trois clients de l'original), en `camelCase`. Les affiches sont des
// chemins du **proxy** de Hubarr (`/api/<service>/image?…`), jamais une URL
// de l'instance.

import { z } from 'zod';

const nullableString = z.string().nullable();
const nullableNumber = z.number().nullable();

export const ACTIVITY_SERVICES = ['tautulli', 'tracearr', 'emby', 'jellyfin', 'plex'] as const;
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
  /** Identifiant de l'élément (Plex `ratingKey`, Emby `Id`) ; `null` pour Tracearr. */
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
  /** Définition du fichier source (`4K`, `1080p`…), si connue (alertes de lecture). */
  sourceResolution: nullableString.optional(),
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
  /** Bande passante en kbit/s (Tautulli, Emby, Plex) ; `null` pour Tracearr. */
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

/**
 * Bibliothèque d'un serveur média (Tautulli, Plex) : nombre d'éléments
 * (films, séries, artistes…) et, pour les séries, d'épisodes.
 */
export const mediaLibrarySchema = z.object({
  name: nullableString,
  /** `movie`, `show`, `artist`, `photo`… */
  type: nullableString,
  count: z.number(),
  childCount: nullableNumber,
});
export type MediaLibrary = z.infer<typeof mediaLibrarySchema>;
export const mediaLibrariesSchema = z.array(mediaLibrarySchema);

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

/** Dernier ajout d'un serveur média (pages Emby et Plex). */
export const mediaLatestItemSchema = z.object({
  id: z.string(),
  title: nullableString,
  /** Série d'un épisode, sinon `null`. */
  seriesName: nullableString,
  year: nullableString,
  /** `movie`, `episode` ou `season` (saison ajoutée d'un bloc, Plex). */
  mediaType: nullableString,
  /** Chemin du proxy d'images de Hubarr. */
  poster: nullableString,
  /** Date d'ajout (ISO 8601). */
  addedAt: nullableString,
});
export type MediaLatestItem = z.infer<typeof mediaLatestItemSchema>;
export const mediaLatestSchema = z.array(mediaLatestItemSchema);

/** Recherche d'un film ou d'une série dans Plex (« Ouvrir dans Plex »). */
export const plexLocateQuerySchema = z.object({
  type: z.enum(['movie', 'show']),
  tmdbId: z.coerce.number().int().positive().optional().catch(undefined),
  tvdbId: z.coerce.number().int().positive().optional().catch(undefined),
  imdbId: z
    .string()
    .regex(/^tt\d{1,10}$/)
    .optional()
    .catch(undefined),
});
export type PlexLocateQuery = z.infer<typeof plexLocateQuerySchema>;

/**
 * Lien vers l'élément dans l'application web de Plex (`app.plex.tv`), `null`
 * s'il n'est pas dans les bibliothèques : jamais l'adresse du serveur.
 */
export const plexLocateSchema = z.object({ url: z.string().nullable() });
export type PlexLocate = z.infer<typeof plexLocateSchema>;

// ── Résumé du visionnage (lot 8.1) ───────────────────────────────────────────

/** Périodes du résumé de Tracearr et de Tautulli, en jours. */
export const WATCH_SUMMARY_RANGES = [7, 30, 90] as const;
export type WatchSummaryRange = (typeof WATCH_SUMMARY_RANGES)[number];
export const watchSummaryQuerySchema = z.object({
  range: z.coerce.number().pipe(z.literal(WATCH_SUMMARY_RANGES)).catch(30),
});

/** Élément d'un classement : spectateur, film, série ou client. */
export const watchRankItemSchema = z.object({
  /** Identifiant unique dans le classement. */
  id: z.string(),
  label: z.string(),
  /** Affiche (chemin du proxy de Hubarr) des films et séries. */
  poster: nullableString,
  /** Jeton de la fiche utilisateur Tracearr d'un spectateur. */
  userKey: nullableString,
  plays: z.number(),
  watchTimeMs: z.number(),
});
export type WatchRankItem = z.infer<typeof watchRankItemSchema>;

/**
 * Résumé du visionnage sur une période, commun à Tracearr (calculé sur
 * l'historique, au plus `scannedRows` lignes) et à Tautulli (ses agrégats) :
 * indicateurs et classements des cinq premiers.
 */
export const watchSummarySchema = z.object({
  range: z.number(),
  /** Faux si le service n'a pas répondu : le résumé est vide. */
  available: z.boolean(),
  totals: z.object({
    plays: z.number(),
    watchTimeMs: z.number(),
    /** Spectateurs distincts. */
    viewers: z.number(),
    /** Part des lectures transcodées (0-100), `null` si le mode de lecture est inconnu. */
    transcodePercent: nullableNumber,
  }),
  topUsers: z.array(watchRankItemSchema),
  topMovies: z.array(watchRankItemSchema),
  topShows: z.array(watchRankItemSchema),
  topClients: z.array(watchRankItemSchema),
  /** Vrai si la période compte plus de lectures que celles parcourues (Tracearr). */
  truncated: z.boolean(),
});
export type WatchSummary = z.infer<typeof watchSummarySchema>;

// ── Historique et statistiques de Plex (lot 26.2) ────────────────────────────

/** Identifiant d'un compte du serveur Plex (`accountID` : 1 pour le propriétaire). */
const plexAccountId = z.string().regex(/^\d{1,12}$/);

/** Lectures d'une page de l'historique de Plex. */
export const PLEX_HISTORY_PAGE_SIZE = 25;
export const plexHistoryQuerySchema = z.object({
  start: z.coerce.number().int().min(0).max(100_000).catch(0),
  user: plexAccountId.optional().catch(undefined),
});
export type PlexHistoryQuery = z.infer<typeof plexHistoryQuerySchema>;

/** Lecture de l'historique de Plex. */
export const plexHistoryItemSchema = z.object({
  /** Identifiant unique dans la liste. */
  id: z.string(),
  /** Élément Plex (aperçu rapide), `null` s'il n'est plus sur le serveur. */
  ratingKey: nullableString,
  /** `movie` ou `episode`. */
  mediaType: nullableString,
  title: nullableString,
  /** Série d'un épisode. */
  seriesName: nullableString,
  episodeCode: nullableString,
  poster: nullableString,
  userName: nullableString,
  /** Date de la lecture (secondes Unix). */
  viewedAt: z.number(),
  /** Durée du titre (estimation du temps vu), `null` si inconnue. */
  durationMs: nullableNumber,
});
export type PlexHistoryItem = z.infer<typeof plexHistoryItemSchema>;
export const plexHistorySchema = z.object({
  /** Faux si Plex n'a pas répondu. */
  available: z.boolean(),
  rows: z.array(plexHistoryItemSchema),
  /** Début de la page suivante (`start`), `null` à la fin de l'historique. */
  nextStart: z.number().nullable(),
});
export type PlexHistory = z.infer<typeof plexHistorySchema>;

export const plexStatsQuerySchema = z.object({
  range: z.coerce.number().pipe(z.literal(WATCH_SUMMARY_RANGES)).catch(30),
  user: plexAccountId.optional().catch(undefined),
});
export type PlexStatsQuery = z.infer<typeof plexStatsQuerySchema>;

/**
 * Statistiques de Plex sur une période, tirées de son historique (au plus
 * quelques milliers de lectures, `truncated` au-delà). Les graphiques ont deux
 * séries, `movies` et `episodes` ; leurs catégories sont des clés que
 * l'interface traduit : jour `AAAA-MM-JJ`, jour de la semaine `1` (lundi) à
 * `7`, heure `0` à `23` (fuseau du serveur Hubarr).
 */
export const plexStatsSchema = z.object({
  range: z.number(),
  available: z.boolean(),
  truncated: z.boolean(),
  /** Comptes vus dans l'historique de la période (filtre par utilisateur). */
  users: z.array(z.object({ id: z.string(), name: z.string() })),
  totals: z.object({ plays: z.number(), watchTimeMs: z.number() }),
  topMovie: watchRankItemSchema.nullable(),
  topShow: watchRankItemSchema.nullable(),
  topUser: watchRankItemSchema.nullable(),
  /** Jour le plus chargé (`AAAA-MM-JJ`). */
  busiestDay: z.object({ date: z.string(), plays: z.number() }).nullable(),
  daily: chartSchema,
  weekdays: chartSchema,
  hours: chartSchema,
  /** Lectures par utilisateur, les plus actifs d'abord (catégories : noms). */
  byUser: chartSchema,
});
export type PlexStats = z.infer<typeof plexStatsSchema>;
