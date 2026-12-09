// SPDX-License-Identifier: AGPL-3.0-or-later
// Client Tautulli (P3e.2) : port de `TautulliClient.php` sur le socle
// `integrations/http` (`/api/v2?apikey=…&cmd=…`).
//
// Comme l'original, aucune méthode ne lève : une panne donne une forme vide
// (`error` = `unreachable` ou `auth` pour l'activité, listes vides ailleurs),
// que la page et le widget affichent. Les affiches sont des chemins du proxy
// de Hubarr (`api/tautulli/image?img=/library/…`).

import type {
  Activity,
  ActivitySession,
  Chart,
  QuickLook,
  TautulliHistoryItem,
  TautulliMetadata,
  TautulliStats,
  WatchSummary,
  WatchSummaryRange,
} from '@hubarr/shared';
import { UpstreamError, type HttpClient } from '../http';
import {
  clampPercent,
  emptyActivity,
  emptyWatchSummary,
  lastDays,
  resolutionLabel,
  episodeCode,
  float,
  int,
  isNumeric,
  rankItem,
  rasterContentType,
  record,
  rows,
  text,
  textList,
  topRanked,
  type ProxiedImage,
} from './common';

/** Chemin d'image Plex proxifiable (`/library/…`, sans `..` ni `\`). */
export function isProxyableTautulliImage(img: string): boolean {
  if (img === '' || img.length > 512 || img.includes('..') || img.includes('\\')) return false;
  return /^\/library\/[A-Za-z0-9/_.-]+$/.test(img);
}

export function tautulliPoster(path: string | null): string | null {
  return path !== null && isProxyableTautulliImage(path)
    ? `api/tautulli/image?img=${encodeURIComponent(path)}`
    : null;
}

function pickPoster(s: Record<string, unknown>, mediaType: string | null): string | null {
  if (mediaType === 'episode' || mediaType === 'track') {
    return text(s.grandparent_thumb) ?? text(s.parent_thumb) ?? text(s.thumb);
  }
  return text(s.thumb) ?? text(s.grandparent_thumb);
}

/** Entier strictement positif, sinon `null` (durée ou date inconnue). */
function positiveInt(value: unknown): number | null {
  return isNumeric(value) && int(value) > 0 ? int(value) : null;
}

export function normalizeTautulliSession(s: Record<string, unknown>): ActivitySession {
  const mediaType = text(s.media_type);
  return {
    sessionKey: text(s.session_key),
    ratingKey: text(s.rating_key),
    quickLook: null,
    state: text(s.state),
    title: text(s.full_title) ?? text(s.title),
    grandparentTitle: text(s.grandparent_title),
    episodeCode: episodeCode(mediaType, s.parent_media_index, s.media_index),
    year: text(s.year),
    mediaType,
    poster: tautulliPoster(pickPoster(s, mediaType)),
    serverName: null,
    userDisplayName: text(s.friendly_name) ?? text(s.user),
    product: text(s.product),
    player: text(s.player),
    device: text(s.device),
    platform: text(s.platform),
    quality: text(s.quality_profile),
    sourceResolution: resolutionLabel(s.video_full_resolution ?? s.video_resolution),
    videoDecision: text(s.video_decision),
    audioDecision: text(s.audio_decision),
    subtitleDecision: text(s.subtitle_decision),
    dynamicRange: text(s.stream_video_dynamic_range) ?? text(s.video_dynamic_range),
    videoCodec: text(s.video_codec),
    streamVideoCodec: text(s.stream_video_codec),
    audioCodec: text(s.audio_codec),
    streamAudioCodec: text(s.stream_audio_codec),
    transcodeDecision: text(s.transcode_decision),
    location: text(s.location),
    bandwidthKbps: int(s.bandwidth),
    progressPercent: isNumeric(s.progress_percent) ? clampPercent(float(s.progress_percent)) : 0,
    durationMs: positiveInt(s.duration),
    viewOffsetMs: isNumeric(s.view_offset) ? int(s.view_offset) : null,
  };
}

export function normalizeTautulliActivity(
  data: Record<string, unknown>,
): Omit<Activity, 'enabled' | 'configured' | 'connected' | 'error'> {
  return {
    streamCount: int(data.stream_count),
    directPlayCount: int(data.stream_count_direct_play),
    directStreamCount: int(data.stream_count_direct_stream),
    transcodeCount: int(data.stream_count_transcode),
    bandwidth: {
      totalKbps: int(data.total_bandwidth),
      lanKbps: int(data.lan_bandwidth),
      wanKbps: int(data.wan_bandwidth),
    },
    totalBitrate: null,
    sessions: rows(data.sessions).map(normalizeTautulliSession),
  };
}

const emptyStats = (): TautulliStats => ({
  topMovies: [],
  topShows: [],
  popularMovies: [],
  popularShows: [],
  topUsers: [],
  topPlatforms: [],
  mostConcurrent: [],
});

/** Groupes de `get_home_stats` (`normalizeHomeStats`). */
export function normalizeTautulliStats(data: unknown): TautulliStats {
  const out = emptyStats();
  for (const group of rows(data)) {
    const list = rows(group.rows);
    const item = (r: Record<string, unknown>, posterFirst: 'thumb' | 'grandparent_thumb') => ({
      ratingKey: text(r.rating_key),
      title: text(r.title),
      year: text(r.year),
      poster: tautulliPoster(
        posterFirst === 'thumb'
          ? (text(r.thumb) ?? text(r.grandparent_thumb))
          : (text(r.grandparent_thumb) ?? text(r.thumb)),
      ),
      plays: int(r.total_plays),
      duration: int(r.total_duration),
      usersWatched: int(r.users_watched),
    });
    switch (text(group.stat_id)) {
      case 'top_movies':
        out.topMovies = list.map((r) => item(r, 'thumb'));
        break;
      case 'top_tv':
        out.topShows = list.map((r) => ({ ...item(r, 'grandparent_thumb'), year: null }));
        break;
      case 'popular_movies':
        out.popularMovies = list.map((r) => item(r, 'thumb'));
        break;
      case 'popular_tv':
        out.popularShows = list.map((r) => ({ ...item(r, 'grandparent_thumb'), year: null }));
        break;
      case 'top_users':
        out.topUsers = list.map((r) => ({
          userDisplayName: text(r.friendly_name),
          plays: int(r.total_plays),
          duration: int(r.total_duration),
        }));
        break;
      case 'top_platforms':
        out.topPlatforms = list.map((r) => ({
          platform: text(r.platform_name) ?? text(r.platform),
          plays: int(r.total_plays),
          duration: int(r.total_duration),
        }));
        break;
      case 'most_concurrent':
        out.mostConcurrent = list.map((r) => ({
          title: text(r.title),
          count: int(r.count),
          started: positiveInt(r.started),
        }));
        break;
    }
  }
  return out;
}

/** Graphique de Tautulli sans la série « Total » (`normalizePlaysByDate`). */
export function normalizeTautulliChart(data: unknown): Chart {
  const d = record(data);
  return {
    categories: textList(d.categories),
    series: rows(d.series)
      .filter((s) => (text(s.name) ?? '').toLowerCase() !== 'total')
      .map((s) => ({
        name: text(s.name) ?? '',
        data: (Array.isArray(s.data) ? s.data : []).map((v) => int(v)),
      })),
  };
}

export function normalizeTautulliHistory(data: unknown): TautulliHistoryItem[] {
  return rows(record(data).data).map((r) => {
    const mediaType = text(r.media_type);
    return {
      ratingKey: text(r.rating_key),
      mediaType,
      title: text(r.title) ?? text(r.full_title),
      grandparentTitle: text(r.grandparent_title),
      year: text(r.year),
      episodeCode: episodeCode(mediaType, r.parent_media_index, r.media_index),
      poster: tautulliPoster(pickPoster(r, mediaType)),
      userDisplayName: text(r.friendly_name) ?? text(r.user),
      watchedAt: int(r.date),
      percentComplete: int(r.percent_complete),
    };
  });
}

/**
 * Lecture de l'historique complet (activité fusionnée) : dates de début et de
 * fin, durée vue, client et mode de lecture, en plus de la ligne affichée.
 */
export interface TautulliPlay {
  /** Ligne de l'historique (`row_id`), `null` si absente (lecture en cours). */
  historyId: string | null;
  ratingKey: string | null;
  mediaType: string | null;
  title: string | null;
  showTitle: string | null;
  episodeCode: string | null;
  year: string | null;
  poster: string | null;
  userName: string | null;
  /** Secondes Unix. */
  startedAt: number;
  stoppedAt: number | null;
  /** Durée vue, pauses exclues (ms). */
  watchedMs: number;
  percentComplete: number | null;
  platform: string | null;
  product: string | null;
  player: string | null;
  /** `direct play`, `copy` ou `transcode`. */
  transcodeDecision: string | null;
}

export function normalizeTautulliPlays(data: unknown): TautulliPlay[] {
  return rows(record(data).data).flatMap((r) => {
    const startedAt = int(r.started) || int(r.date);
    if (startedAt <= 0) return [];
    const mediaType = text(r.media_type);
    const episode = mediaType === 'episode';
    const stopped = int(r.stopped);
    const seconds = isNumeric(r.play_duration) ? int(r.play_duration) : int(r.duration);
    return [
      {
        historyId: text(r.row_id) ?? text(r.id),
        ratingKey: text(r.rating_key),
        mediaType,
        // L'épisode lui-même, sans la série (`title`), pas `full_title`.
        title: text(r.title) ?? text(r.full_title),
        showTitle: episode ? text(r.grandparent_title) : null,
        episodeCode: episodeCode(mediaType, r.parent_media_index, r.media_index),
        year: text(r.year),
        poster: tautulliPoster(pickPoster(r, mediaType)),
        userName: text(r.friendly_name) ?? text(r.user),
        startedAt,
        stoppedAt: stopped > 0 ? stopped : null,
        watchedMs: Math.max(0, seconds) * 1000,
        percentComplete: isNumeric(r.percent_complete) ? int(r.percent_complete) : null,
        platform: text(r.platform),
        product: text(r.product),
        player: text(r.player),
        transcodeDecision: text(r.transcode_decision),
      },
    ];
  });
}

/** Lectures lues par page dans l'historique complet. */
export const TAUTULLI_SCAN_PAGE = 1_000;

export function normalizeTautulliMetadata(
  data: Record<string, unknown>,
): NonNullable<TautulliMetadata['metadata']> {
  const media = rows(data.media_info)[0] ?? {};
  return {
    mediaType: text(data.media_type),
    title: text(data.title),
    grandparentTitle: text(data.grandparent_title),
    year: text(data.year),
    season: isNumeric(data.parent_media_index) ? int(data.parent_media_index) : null,
    episode: isNumeric(data.media_index) ? int(data.media_index) : null,
    summary: text(data.summary),
    tagline: text(data.tagline),
    contentRating: text(data.content_rating),
    durationMs: int(data.duration),
    genres: textList(data.genres),
    ratings: {
      critic: isNumeric(data.rating) ? float(data.rating) : null,
      audience: isNumeric(data.audience_rating) ? float(data.audience_rating) : null,
    },
    directors: textList(data.directors),
    writers: textList(data.writers),
    cast: textList(data.actors).slice(0, 8),
    studio: text(data.studio),
    releaseDate: text(data.originally_available_at),
    media: {
      resolution: text(media.video_full_resolution) ?? text(media.video_resolution),
      videoCodec: text(media.video_codec),
      audioCodec: text(media.audio_codec),
      container: text(media.container),
      bitrateKbps: int(media.bitrate),
    },
  };
}

/** Fiche TMDB d'après les `guids` (`tmdbIdFromMetadata`). */
export function tmdbIdFromMetadata(data: Record<string, unknown>): QuickLook | null {
  const mediaType = text(data.media_type);
  const [type, field] =
    mediaType === 'movie'
      ? (['movie', 'guids'] as const)
      : mediaType === 'show'
        ? (['tv', 'guids'] as const)
        : mediaType === 'season'
          ? (['tv', 'parent_guids'] as const)
          : mediaType === 'episode'
            ? (['tv', 'grandparent_guids'] as const)
            : ([null, null] as const);
  if (type === null || !Array.isArray(data[field])) return null;
  for (const guid of data[field] as unknown[]) {
    const match = typeof guid === 'string' ? /^tmdb:\/\/(\d+)$/.exec(guid) : null;
    if (match?.[1] !== undefined) return { type, id: Number(match[1]) };
  }
  return null;
}

const clampRange = (days: number) => ([7, 30, 90].includes(days) ? days : 30);
/** Somme de toutes les valeurs d'un graphique (séries hors « Total »). */
function chartTotal(chart: Chart): number {
  return chart.series.reduce((sum, serie) => sum + serie.data.reduce((a, b) => a + b, 0), 0);
}

/**
 * Résumé du visionnage (lot 8.1) tiré des agrégats de Tautulli : classements
 * de `get_home_stats` (spectateurs lus en entier pour les compter), totaux des
 * lectures et des durées par jour, part transcodée des lectures par mode.
 */
export function tautulliSummary(
  range: WatchSummaryRange,
  stats: TautulliStats,
  users: TautulliStats['topUsers'],
  plays: Chart,
  durations: Chart,
  streams: Chart,
  nowMs = Date.now(),
): WatchSummary {
  const byType = new Map(
    streams.series.map((serie) => [
      serie.name.toLowerCase(),
      serie.data.reduce((a, b) => a + b, 0),
    ]),
  );
  const streamTotal = chartTotal(streams);
  // Lectures par jour : catégories `AAAA-MM-JJ` du graphique des lectures.
  const perDay = new Map(
    plays.categories.map((day, i) => [
      day,
      plays.series.reduce((sum, serie) => sum + (serie.data[i] ?? 0), 0),
    ]),
  );
  const media = (list: TautulliStats['topMovies'], kind: string) =>
    list.flatMap((m, i) =>
      m.title === null
        ? []
        : [
            {
              ...rankItem(`${kind}:${m.ratingKey ?? i}`, m.title, m.plays, m.duration * 1000),
              poster: m.poster,
            },
          ],
    );
  return {
    range,
    available: true,
    totals: {
      plays: chartTotal(plays),
      watchTimeMs: chartTotal(durations) * 1000,
      viewers: users.length,
      transcodePercent:
        streamTotal === 0 ? null : Math.round(((byType.get('transcode') ?? 0) / streamTotal) * 100),
    },
    topUsers: topRanked(
      users.flatMap((u, i) =>
        u.userDisplayName === null
          ? []
          : [rankItem(`user:${i}`, u.userDisplayName, u.plays, u.duration * 1000)],
      ),
    ),
    topMovies: topRanked(media(stats.topMovies, 'movie')),
    topShows: topRanked(media(stats.topShows, 'show')),
    topClients: topRanked(
      stats.topPlatforms.flatMap((p, i) =>
        p.platform === null
          ? []
          : [rankItem(`client:${i}`, p.platform, p.plays, p.duration * 1000)],
      ),
    ),
    daily: lastDays(nowMs).map((date) => ({ date, plays: perDay.get(date) ?? 0 })),
    truncated: false,
  };
}

const clampMetric = (metric: string) => (metric === 'duration' ? 'duration' : 'plays');
const userIdOf = (user: string) => (/^\d+$/.test(user) ? user : '');

type Response = { ok: true; data: Record<string, unknown> | unknown[] } | { ok: false } | null;

export class TautulliClient {
  constructor(private readonly http: HttpClient | null) {}

  /** Appel de l'API : `null` = injoignable, `ok: false` = refus (clé). */
  async #request(params: Record<string, string>): Promise<Response> {
    if (this.http === null) return null;
    let body: unknown;
    try {
      body = await this.http.get('/api/v2', params);
    } catch (error) {
      if (
        error instanceof UpstreamError &&
        error.kind === 'http' &&
        error.info.status !== undefined &&
        error.info.status < 500
      ) {
        return { ok: false };
      }
      return null;
    }
    const response = record(record(body).response);
    if (response.result !== 'success') return { ok: false };
    const data = response.data;
    return { ok: true, data: Array.isArray(data) ? data : record(data) };
  }

  async #data(params: Record<string, string>): Promise<Record<string, unknown> | unknown[] | null> {
    const response = await this.#request(params);
    return response?.ok === true ? response.data : null;
  }

  async activity(enabled: boolean, configured: boolean): Promise<Activity> {
    const base = emptyActivity(enabled, configured, true);
    if (!enabled) return base;
    if (!configured) return { ...base, error: 'unconfigured' };
    const response = await this.#request({ cmd: 'get_activity' });
    if (response === null) return { ...base, error: 'unreachable' };
    if (!response.ok) return { ...base, error: 'auth' };
    return {
      enabled: true,
      configured: true,
      connected: true,
      error: null,
      ...normalizeTautulliActivity(record(response.data)),
    };
  }

  async metadata(ratingKey: string): Promise<TautulliMetadata> {
    if (!/^\d+$/.test(ratingKey)) return { error: 'not_found', metadata: null };
    const response = await this.#request({ cmd: 'get_metadata', rating_key: ratingKey });
    if (response === null) return { error: 'unreachable', metadata: null };
    if (!response.ok) return { error: 'auth', metadata: null };
    const data = record(response.data);
    if (Object.keys(data).length === 0) return { error: 'not_found', metadata: null };
    return { error: null, metadata: normalizeTautulliMetadata(data) };
  }

  /** Fiche TMDB d'un élément ; un épisode ou une saison remonte à sa série. */
  async resolveTmdbId(ratingKey: string): Promise<QuickLook | null> {
    if (!/^\d+$/.test(ratingKey)) return null;
    const data = record(await this.#data({ cmd: 'get_metadata', rating_key: ratingKey }));
    if (Object.keys(data).length === 0) return null;
    const found = tmdbIdFromMetadata(data);
    if (found !== null) return found;
    const mediaType = text(data.media_type);
    const showKey =
      mediaType === 'episode'
        ? text(data.grandparent_rating_key)
        : mediaType === 'season'
          ? text(data.parent_rating_key)
          : null;
    if (showKey === null || !/^\d+$/.test(showKey)) return null;
    const show = record(await this.#data({ cmd: 'get_metadata', rating_key: showKey }));
    return Object.keys(show).length === 0 ? null : tmdbIdFromMetadata(show);
  }

  async history(length: number, start: number, user: string): Promise<TautulliHistoryItem[]> {
    const data = await this.#data({
      cmd: 'get_history',
      length: String(Math.max(1, Math.min(50, length))),
      start: String(Math.max(0, start)),
      order_column: 'date',
      order_dir: 'desc',
      ...(userIdOf(user) ? { user_id: userIdOf(user) } : {}),
    });
    return data === null ? [] : normalizeTautulliHistory(data);
  }

  /**
   * Historique depuis `sinceUnix`, le plus récent d'abord, au plus `max`
   * lectures (`truncated` au-delà) ; `null` si Tautulli ne répond pas.
   */
  async scan(
    sinceUnix: number,
    max: number,
  ): Promise<{ plays: TautulliPlay[]; truncated: boolean } | null> {
    const plays: TautulliPlay[] = [];
    for (let start = 0; start < max; start += TAUTULLI_SCAN_PAGE) {
      const data = await this.#data({
        cmd: 'get_history',
        length: String(TAUTULLI_SCAN_PAGE),
        start: String(start),
        order_column: 'date',
        order_dir: 'desc',
      });
      if (data === null) return start === 0 ? null : { plays, truncated: true };
      const raw = rows(record(data).data);
      for (const play of normalizeTautulliPlays(data)) {
        if (play.startedAt < sinceUnix) return { plays, truncated: false };
        plays.push(play);
      }
      if (raw.length < TAUTULLI_SCAN_PAGE) return { plays, truncated: false };
    }
    return { plays: plays.slice(0, max), truncated: true };
  }

  /** Nom du serveur Plex suivi ; `null` si Tautulli ne répond pas. */
  async serverName(): Promise<string | null> {
    const data = await this.#data({ cmd: 'get_server_info' });
    return data === null || Array.isArray(data) ? null : text(data.pms_name);
  }

  async homeStats(days: number, metric: string, user: string): Promise<TautulliStats> {
    const data = await this.#data({
      cmd: 'get_home_stats',
      time_range: String(clampRange(days)),
      stats_type: clampMetric(metric),
      stats_count: '5',
      ...(userIdOf(user) ? { user_id: userIdOf(user) } : {}),
    });
    return normalizeTautulliStats(data ?? []);
  }

  /** Résumé du visionnage des `range` derniers jours ; vide si Tautulli ne répond pas. */
  async summary(range: WatchSummaryRange, nowMs = Date.now()): Promise<WatchSummary> {
    const days = String(range);
    const [stats, users, plays, durations, streams] = await Promise.all([
      this.#data({
        cmd: 'get_home_stats',
        time_range: days,
        stats_type: 'plays',
        stats_count: '5',
      }),
      this.#data({
        cmd: 'get_home_stats',
        stat_id: 'top_users',
        time_range: days,
        stats_type: 'plays',
        stats_count: '1000',
      }),
      this.#data({ cmd: 'get_plays_by_date', time_range: days, y_axis: 'plays' }),
      this.#data({ cmd: 'get_plays_by_date', time_range: days, y_axis: 'duration' }),
      this.#data({ cmd: 'get_plays_by_stream_type', time_range: days, y_axis: 'plays' }),
    ]);
    if (stats === null || plays === null) return emptyWatchSummary(range);
    return tautulliSummary(
      range,
      normalizeTautulliStats(stats),
      normalizeTautulliStats(users ?? []).topUsers,
      normalizeTautulliChart(plays),
      normalizeTautulliChart(durations ?? {}),
      normalizeTautulliChart(streams ?? {}),
      nowMs,
    );
  }

  async chart(cmd: string, days: number, metric: string | null, user: string): Promise<Chart> {
    const data = await this.#data({
      cmd,
      time_range: String(clampRange(days)),
      ...(metric === null ? {} : { y_axis: clampMetric(metric) }),
      ...(userIdOf(user) ? { user_id: userIdOf(user) } : {}),
    });
    return normalizeTautulliChart(data ?? {});
  }

  async libraries() {
    const data = await this.#data({ cmd: 'get_libraries' });
    return rows(data).map((lib) => ({
      name: text(lib.section_name),
      type: text(lib.section_type),
      count: int(lib.count),
      childCount:
        lib.child_count === undefined || lib.child_count === null ? null : int(lib.child_count),
    }));
  }

  async usersTable() {
    const data = await this.#data({
      cmd: 'get_users_table',
      order_column: 'plays',
      order_dir: 'desc',
      length: '25',
    });
    return rows(record(data).data).map((r) => ({
      friendlyName: text(r.friendly_name) ?? text(r.user),
      lastSeen: int(r.last_seen),
      lastPlayed: text(r.last_played),
      plays: int(r.plays),
      durationSeconds: int(r.duration),
    }));
  }

  async userNames() {
    const data = await this.#data({ cmd: 'get_user_names' });
    return rows(data).flatMap((u) => {
      const name = text(u.friendly_name);
      const id = text(u.user_id);
      return name !== null && id !== null ? [{ name, id }] : [];
    });
  }

  /** Image Plex proxifiée (`pms_image_proxy`), matricielle seulement. */
  async image(img: string): Promise<ProxiedImage | null> {
    if (this.http === null || !isProxyableTautulliImage(img)) return null;
    try {
      const response = await this.http.request<Uint8Array>({
        path: '/api/v2',
        query: { cmd: 'pms_image_proxy', img, width: 300, height: 450, fallback: 'poster' },
        responseType: 'bytes',
        timeoutMs: 10_000,
      });
      const contentType = rasterContentType(response.headers['content-type']);
      return contentType === null || response.data.length === 0
        ? null
        : { body: response.data, contentType };
    } catch {
      return null;
    }
  }
}
