// SPDX-License-Identifier: AGPL-3.0-or-later
// Appels de l'API d'activité (`/api/tautulli/…`, `/api/tracearr/…`, P3e ;
// `/api/emby/…`, `/api/plex/…`) et
// logique des graphiques (empilement, échelle), testée hors composants.

import {
  activityHubSchema,
  hubHistorySchema,
  hubNowSchema,
  hubStatsSchema,
  hubSummarySchema,
  type ActivityPeriod,
  activitySchema,
  chartSchema,
  mediaLatestSchema,
  mediaLibrariesSchema,
  myWatchProgressSchema,
  watchProgressUserDetailSchema,
  watchProgressUsersSchema,
  plexLocateSchema,
  tautulliHistorySchema,
  tautulliMetadataSchema,
  tautulliStatsSchema,
  tautulliUserNamesSchema,
  tautulliUsersSchema,
  tracearrChartsSchema,
  tracearrComparisonSchema,
  tracearrHistorySchema,
  tracearrStatsSchema,
  tracearrUserDetailSchema,
  tracearrUsersSchema,
  arrOkSchema,
  watchSummarySchema,
  type Activity,
  type ActivitySession,
  type Chart,
  type PlexLocateQuery,
  type TerminateSessionRequest,
  type TracearrComparisonPeriod,
  type WatchSummaryRange,
} from '@hubarr/shared';
import { api } from '../../app/api/client';

export const NOW_PLAYING_POLL_MS = 10_000;

/** Paramètres de requête, vides omis. */
const params = (values: Record<string, string | number | undefined>) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(values))
    if (value !== undefined && value !== '') search.set(key, String(value));
  const text = search.toString();
  return text === '' ? '' : `?${text}`;
};

/** Page « Activité » fusionnée (lot 9 Activité), `/api/activite/…`. */
export const hubApi = {
  hub: (signal?: AbortSignal) => api.get('/api/activite', activityHubSchema, signal),
  now: (server: string | undefined, signal?: AbortSignal) =>
    api.get(`/api/activite/en-cours${params({ server })}`, hubNowSchema, signal),
  summary: (period: ActivityPeriod, server: string | undefined, signal?: AbortSignal) =>
    api.get(`/api/activite/resume${params({ period, server })}`, hubSummarySchema, signal),
  stats: (
    period: ActivityPeriod,
    server: string | undefined,
    user: string | undefined,
    signal?: AbortSignal,
  ) =>
    api.get(
      `/api/activite/statistiques${params({ period, server, user })}`,
      hubStatsSchema,
      signal,
    ),
  history: (cursor: number, server: string | undefined, signal?: AbortSignal) =>
    api.get(
      `/api/activite/historique${params({ cursor: cursor === 0 ? undefined : cursor, server })}`,
      hubHistorySchema,
      signal,
    ),
};

export interface TautulliFilters {
  range: number;
  metric: 'plays' | 'duration';
  user: string;
}

const query = (params: Record<string, string | number>) =>
  new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString();

export const tautulliApi = {
  activity: (signal?: AbortSignal) => api.get('/api/tautulli/now-playing', activitySchema, signal),
  stats: (f: TautulliFilters, signal?: AbortSignal) =>
    api.get(`/api/tautulli/stats?${query({ ...f })}`, tautulliStatsSchema, signal),
  chart: (path: string, f: TautulliFilters & { mode?: string }, signal?: AbortSignal) =>
    api.get(`/api/tautulli/${path}?${query({ ...f })}`, chartSchema, signal),
  history: (start: number, user: string, signal?: AbortSignal) =>
    api.get(
      `/api/tautulli/history?${query({ start, length: 25, user })}`,
      tautulliHistorySchema,
      signal,
    ),
  libraries: (signal?: AbortSignal) =>
    api.get('/api/tautulli/libraries', mediaLibrariesSchema, signal),
  users: (signal?: AbortSignal) => api.get('/api/tautulli/users', tautulliUsersSchema, signal),
  userNames: (signal?: AbortSignal) =>
    api.get('/api/tautulli/user-names', tautulliUserNamesSchema, signal),
  metadata: (ratingKey: string, signal?: AbortSignal) =>
    api.get(`/api/tautulli/metadata/${ratingKey}`, tautulliMetadataSchema, signal),
};

/** Services qui ont un résumé du visionnage (lot 8.1). */
export type WatchSummaryService = 'tracearr' | 'tautulli' | 'plex';

export const watchSummaryApi = (
  service: WatchSummaryService,
  range: WatchSummaryRange,
  signal?: AbortSignal,
) => api.get(`/api/${service}/summary?range=${range}`, watchSummarySchema, signal);

/** Serveurs média qui ont leur page (lectures en cours, derniers ajouts). */
export type MediaServerId = 'emby' | 'jellyfin' | 'plex';

/**
 * Ce que chaque serveur média sait montrer en plus des lectures et des
 * derniers ajouts : bibliothèques, historique des lectures (résumé,
 * statistiques et historique, lot 26.2 ; Emby et Jellyfin n'en ont pas sans greffon).
 */
export const MEDIA_SERVER_CAPABILITIES: Record<
  MediaServerId,
  { libraries: boolean; history: boolean }
> = {
  emby: { libraries: false, history: false },
  jellyfin: { libraries: false, history: false },
  plex: { libraries: true, history: true },
};

export const mediaServerApi = (service: MediaServerId) => ({
  activity: (signal?: AbortSignal) => api.get(`/api/${service}/activity`, activitySchema, signal),
  latest: (signal?: AbortSignal) => api.get(`/api/${service}/latest`, mediaLatestSchema, signal),
  libraries: (signal?: AbortSignal) =>
    api.get(`/api/${service}/libraries`, mediaLibrariesSchema, signal),
  /** « Reprendre » et « À suivre » du compte connecté (lot 8.2). */
  myProgress: (signal?: AbortSignal) =>
    api.get(`/api/${service}/progress/me`, myWatchProgressSchema, signal),
  /** Liste légère des utilisateurs, sans leur suivi (admin, lots 8.2 et 26.1). */
  progressUsers: (signal?: AbortSignal) =>
    api.get(`/api/${service}/progress/users`, watchProgressUsersSchema, signal),
  /** Suivi d'un utilisateur du serveur (admin, lot 8.2). */
  userProgress: (id: string, signal?: AbortSignal) =>
    api.get(
      `/api/${service}/progress/users/${encodeURIComponent(id)}`,
      watchProgressUserDetailSchema,
      signal,
    ),
});

export const plexApi = {
  /** Lien « Ouvrir dans Plex » d'un film ou d'une série, `null` s'il n'y est pas. */
  locate: (query: PlexLocateQuery, signal?: AbortSignal) => {
    const params = new URLSearchParams({ type: query.type });
    if (query.tmdbId !== undefined) params.set('tmdbId', String(query.tmdbId));
    if (query.tvdbId !== undefined) params.set('tvdbId', String(query.tvdbId));
    if (query.imdbId !== undefined) params.set('imdbId', query.imdbId);
    return api.get(`/api/plex/locate?${params.toString()}`, plexLocateSchema, signal);
  },
};

export const tracearrApi = {
  activity: (signal?: AbortSignal) => api.get('/api/tracearr/now-playing', activitySchema, signal),
  stats: (signal?: AbortSignal) => api.get('/api/tracearr/stats', tracearrStatsSchema, signal),
  charts: (period: string, signal?: AbortSignal) =>
    api.get(
      `/api/tracearr/charts?period=${encodeURIComponent(period)}`,
      tracearrChartsSchema,
      signal,
    ),
  history: (cursor: string | null, signal?: AbortSignal) =>
    api.get(
      `/api/tracearr/history${cursor === null ? '' : `?cursor=${encodeURIComponent(cursor)}`}`,
      tracearrHistorySchema,
      signal,
    ),
  users: (signal?: AbortSignal) => api.get('/api/tracearr/users', tracearrUsersSchema, signal),
  comparison: (period: TracearrComparisonPeriod, signal?: AbortSignal) =>
    api.get(`/api/tracearr/comparison?period=${period}`, tracearrComparisonSchema, signal),
  user: (key: string, signal?: AbortSignal) =>
    api.get(`/api/tracearr/users/${encodeURIComponent(key)}`, tracearrUserDetailSchema, signal),
  /** Arrête une lecture en cours (admins), avec un message facultatif pour le spectateur. */
  terminate: (sessionId: string, request: TerminateSessionRequest) =>
    api.post(
      `/api/tracearr/streams/${encodeURIComponent(sessionId)}/terminate`,
      request,
      arrOkSchema,
    ),
};

/** Couleurs des séries (thème) : une par série, dans l'ordre. */
/**
 * Couleur d'une série de graphique : films en accent, séries en orange
 * (DESIGN.md §4 Activité), d'après le nom donné par Tautulli ou Tracearr ;
 * les autres séries suivent `SERIES_COLORS`.
 */
export function seriesColor(name: string, index: number): string {
  if (/^(movies?|films?)$/i.test(name.trim())) return 'primary';
  if (/^(tv|tv shows?|shows?|séries?|series|episodes?|épisodes?)$/i.test(name.trim()))
    return 'warning';
  return SERIES_COLORS[index % SERIES_COLORS.length] ?? 'primary';
}

const mbpsOf = (kbps: number) => Math.round((kbps / 1000) * 10) / 10;

/** Mode de lecture d'une session : clé i18n et teinte de la pastille. */
export function sessionDecision(
  session: Pick<ActivitySession, 'transcodeDecision'>,
): { key: string; tone: 'success' | 'info' | 'warning' } | null {
  switch (session.transcodeDecision) {
    case 'transcode':
      return { key: 'dashboard.plex.decision.transcode', tone: 'warning' };
    case 'copy':
      return { key: 'dashboard.plex.decision.direct_stream', tone: 'info' };
    case 'direct play':
      return { key: 'dashboard.plex.decision.direct_play', tone: 'success' };
    default:
      return null;
  }
}

/**
 * Progression en minutes (« 42 / 112 min ») quand la durée est connue, sinon
 * en pourcentage (« 37 % »).
 */
export function progressLabel(
  session: ActivitySession,
  minutes: (position: number, duration: number) => string,
): string {
  const duration = session.durationMs ?? null;
  const offset = session.viewOffsetMs ?? null;
  if (duration !== null && duration > 0 && offset !== null) {
    return minutes(Math.floor(offset / 60_000), Math.round(duration / 60_000));
  }
  return `${Math.round(session.progressPercent)} %`;
}

/** Détails techniques en une ligne : « hevc → h264 · eac3 · 1080p · 6 Mbps · WAN ». */
export function sessionTech(session: ActivitySession, mbpsUnit: string): string {
  const codec = (source: string | null, stream: string | null) =>
    source === null
      ? null
      : stream !== null && stream !== source
        ? `${source} → ${stream}`
        : source;
  return [
    codec(session.videoCodec, session.streamVideoCodec),
    codec(session.audioCodec, session.streamAudioCodec),
    session.quality,
    session.dynamicRange,
    session.bandwidthKbps > 0 ? `${mbpsOf(session.bandwidthKbps)} ${mbpsUnit}` : null,
    session.location?.toUpperCase() ?? null,
  ]
    .filter((part): part is string => part !== null && part !== '')
    .join(' · ');
}

/**
 * Résumé des lectures en cours : compteurs et débit, nuls omis. La répartition
 * LAN · WAN n'est donnée que si elle est connue (les données fusionnées n'ont
 * que le total : les deux parts y valent 0).
 */
export function activitySummary(
  activity: Activity,
  t: (key: string, values?: Record<string, unknown>) => string,
): string {
  const bandwidth = activity.bandwidth;
  return [
    t('activity.summary.streams', { count: activity.streamCount }),
    activity.directPlayCount > 0
      ? t('activity.summary.direct_play', { count: activity.directPlayCount })
      : null,
    activity.directStreamCount > 0
      ? t('activity.summary.direct_stream', { count: activity.directStreamCount })
      : null,
    activity.transcodeCount > 0
      ? t('activity.summary.transcode', { count: activity.transcodeCount })
      : null,
    bandwidth && bandwidth.totalKbps > 0
      ? bandwidth.lanKbps + bandwidth.wanKbps > 0
        ? t('activity.summary.bandwidth', {
            total: mbpsOf(bandwidth.totalKbps),
            lan: mbpsOf(bandwidth.lanKbps),
            wan: mbpsOf(bandwidth.wanKbps),
          })
        : `${mbpsOf(bandwidth.totalKbps)} ${t('dashboard.plex.mbps')}`
      : (activity.totalBitrate ?? null),
  ]
    .filter((part): part is string => part !== null && part !== '')
    .join(' · ');
}

export const SERIES_COLORS = [
  'primary',
  'info',
  'success',
  'warning',
  'error',
  'secondary',
] as const;

/** Barres empilées : total par catégorie et plafond de l'échelle. */
export function stackChart(chart: Chart): { totals: number[]; max: number } {
  const totals = chart.categories.map((_, i) =>
    chart.series.reduce((sum, serie) => sum + (serie.data[i] ?? 0), 0),
  );
  const max = Math.max(0, ...totals);
  return { totals, max: max === 0 ? 1 : max };
}

export function chartIsEmpty(chart: Chart | undefined): boolean {
  return (
    chart === undefined ||
    chart.categories.length === 0 ||
    stackChart(chart).totals.every((t) => t === 0)
  );
}

/** Durée en secondes → « 2h 05m » ou « 12m » (`secondsLabel`). */
export function durationLabel(seconds: number): string {
  if (seconds <= 0) return '0m';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
}
