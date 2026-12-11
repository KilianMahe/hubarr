// SPDX-License-Identifier: AGPL-3.0-or-later
// Client Plex Media Server (lot 6) : jeton `X-Plex-Token` en en-tête,
// réponses JSON (`Accept: application/json`), enveloppe `MediaContainer`.
//
// Lectures en cours (`/status/sessions`), derniers ajouts
// (`/library/recentlyAdded`), bibliothèques (`/library/sections`), fiche TMDB
// d'un élément (`/library/metadata/<id>`, identifiants externes `Guid`),
// affiches par le transcodeur d'images de Plex. Comme Emby, aucune méthode
// ne lève : une panne donne une forme vide.
//
// « Ouvrir dans Plex » : index des films et séries (TMDB, TVDB, IMDb →
// `ratingKey`), construit à partir de toutes les bibliothèques vidéo comme
// `LibrarySection.getGuid` de python-plexapi, gardé en cache par l'appelant.
// Le lien vise l'application web de Plex (`app.plex.tv`), jamais l'adresse du
// serveur.

import type {
  Activity,
  ActivitySession,
  MediaLatestItem,
  MediaLibrary,
  PlexLocateQuery,
  QuickLook,
} from '@hubarr/shared';
import type { HttpClient } from '../http';
import {
  clampPercent,
  emptyActivity,
  episodeCode,
  fetchImage,
  int,
  isNumeric,
  isoFromUnix,
  record,
  rows,
  safeGet,
  text,
  type MediaServerFiles,
  type ProxiedImage,
} from './common';

/** Identifiant d'un élément Plex (`ratingKey`) : entier positif. */
export function isPlexRatingKey(id: string): boolean {
  return /^\d{1,12}$/.test(id);
}

export function plexPoster(id: string | null): string | null {
  return id !== null && isPlexRatingKey(id)
    ? `api/plex/image?item=${encodeURIComponent(id)}`
    : null;
}

/** Contenu de l'enveloppe `MediaContainer` d'une réponse Plex. */
export function container(data: unknown): Record<string, unknown> {
  return record(record(data).MediaContainer);
}

/** `1080` → `1080p`, `4k` → `4K`, `sd` → `SD`. */
export function plexQuality(resolution: string | null): string | null {
  if (resolution === null) return null;
  const lower = resolution.toLowerCase();
  if (lower === '4k') return '4K';
  if (lower === 'sd') return 'SD';
  return /^\d+$/.test(lower) ? `${lower}p` : resolution;
}

/** Plage dynamique d'un flux vidéo (Dolby Vision, HDR, HLG ou SDR). */
export function plexDynamicRange(stream: Record<string, unknown>): string | null {
  if (Object.keys(stream).length === 0) return null;
  if (stream.DOVIPresent === true || stream.DOVIPresent === '1') return 'Dolby Vision';
  const trc = (text(stream.colorTrc) ?? '').toLowerCase();
  if (trc === 'smpte2084') return 'HDR';
  if (trc === 'arib-std-b67') return 'HLG';
  return 'SDR';
}

/** `directplay` (Plex) → `direct play` (forme commune des sessions). */
function decisionOf(value: unknown): string | null {
  const decision = text(value);
  if (decision === null) return null;
  return decision.toLowerCase() === 'directplay' ? 'direct play' : decision.toLowerCase();
}

function mediaTypeOf(type: string | null): string | null {
  if (type === null) return null;
  return type.toLowerCase();
}

export function normalizePlexSession(s: Record<string, unknown>): ActivitySession {
  const mediaType = mediaTypeOf(text(s.type));
  const media = rows(s.Media).find((m) => m.selected === true) ?? rows(s.Media)[0] ?? {};
  const part = rows(media.Part)[0] ?? {};
  const video = rows(part.Stream).find((st) => int(st.streamType) === 1) ?? {};
  const player = record(s.Player);
  const session = record(s.Session);
  const transcode = record(s.TranscodeSession);
  const transcoding = Object.keys(transcode).length > 0;
  const videoDecision = transcoding ? decisionOf(transcode.videoDecision) : 'direct play';
  const audioDecision = transcoding ? decisionOf(transcode.audioDecision) : 'direct play';
  const decision = !transcoding
    ? 'direct play'
    : videoDecision === 'transcode' || audioDecision === 'transcode'
      ? 'transcode'
      : 'copy';
  const videoCodec = text(transcode.sourceVideoCodec) ?? text(media.videoCodec);
  const audioCodec = text(transcode.sourceAudioCodec) ?? text(media.audioCodec);
  const duration = int(s.duration);
  const offset = int(s.viewOffset);
  const own = text(s.ratingKey);
  const posterId =
    mediaType === 'episode'
      ? (text(s.grandparentRatingKey) ?? own)
      : mediaType === 'track'
        ? (text(s.parentRatingKey) ?? own)
        : own;
  const title = text(s.title);
  const parent = text(s.grandparentTitle);
  const location = text(session.location);
  return {
    sessionKey: text(s.sessionKey) ?? text(session.id),
    ratingKey: own,
    quickLook: null,
    state: text(player.state),
    title:
      (mediaType === 'episode' || mediaType === 'track') && parent !== null && title !== null
        ? `${parent} - ${title}`
        : title,
    grandparentTitle: parent,
    episodeCode: episodeCode(mediaType, s.parentIndex, s.index),
    year: text(s.year),
    mediaType,
    poster: plexPoster(posterId),
    serverName: null,
    userDisplayName: text(record(s.User).title),
    product: text(player.product),
    player: text(player.title),
    device: text(player.device),
    platform: text(player.platform),
    quality: plexQuality(text(media.videoResolution)),
    sourceResolution: plexQuality(text(media.videoResolution)),
    videoDecision: Object.keys(video).length === 0 && !transcoding ? null : videoDecision,
    audioDecision,
    subtitleDecision: transcoding ? decisionOf(transcode.subtitleDecision) : null,
    dynamicRange: plexDynamicRange(video),
    videoCodec,
    streamVideoCodec: text(transcode.videoCodec) ?? videoCodec,
    audioCodec,
    streamAudioCodec: text(transcode.audioCodec) ?? audioCodec,
    transcodeDecision: decision,
    location: location === 'lan' || location === 'wan' ? location : null,
    bandwidthKbps: int(session.bandwidth),
    progressPercent: duration > 0 ? clampPercent((offset * 100) / duration) : 0,
    durationMs: duration > 0 ? duration : null,
    viewOffsetMs: duration > 0 && isNumeric(s.viewOffset) ? offset : null,
  };
}

export function normalizePlexSessions(
  data: unknown,
): Omit<Activity, 'enabled' | 'configured' | 'connected' | 'error'> {
  const sessions = rows(container(data).Metadata).map(normalizePlexSession);
  let lan = 0;
  let wan = 0;
  for (const session of sessions) {
    if (session.location === 'lan') lan += session.bandwidthKbps;
    else wan += session.bandwidthKbps;
  }
  return {
    streamCount: sessions.length,
    directPlayCount: sessions.filter((s) => s.transcodeDecision === 'direct play').length,
    directStreamCount: sessions.filter((s) => s.transcodeDecision === 'copy').length,
    transcodeCount: sessions.filter((s) => s.transcodeDecision === 'transcode').length,
    bandwidth: { totalKbps: lan + wan, lanKbps: lan, wanKbps: wan },
    totalBitrate: null,
    sessions,
  };
}

/** Nombre de derniers ajouts affichés. */
export const PLEX_LATEST_LIMIT = 16;

/**
 * Derniers ajouts (`/library/recentlyAdded`) : films, épisodes et saisons
 * ajoutées d'un bloc ; la musique et les photos sont écartées.
 */
export function normalizePlexLatest(data: unknown): MediaLatestItem[] {
  return rows(container(data).Metadata)
    .flatMap((item): MediaLatestItem[] => {
      const id = text(item.ratingKey);
      const type = text(item.type);
      if (id === null || !isPlexRatingKey(id)) return [];
      const addedAt = isoFromUnix(item.addedAt);
      switch (type) {
        case 'movie':
          return [
            {
              id,
              title: text(item.title),
              seriesName: null,
              year: text(item.year),
              mediaType: 'movie',
              poster: plexPoster(id),
              addedAt,
            },
          ];
        case 'episode':
          return [
            {
              id,
              title: text(item.title),
              seriesName: text(item.grandparentTitle),
              year: text(item.year),
              mediaType: 'episode',
              poster: plexPoster(text(item.grandparentRatingKey) ?? id),
              addedAt,
            },
          ];
        case 'season':
          return [
            {
              id,
              title: text(item.title),
              seriesName: text(item.parentTitle),
              year: text(item.parentYear) ?? text(item.year),
              mediaType: 'season',
              poster: plexPoster(text(item.parentRatingKey) ?? id),
              addedAt,
            },
          ];
        default:
          return [];
      }
    })
    .slice(0, PLEX_LATEST_LIMIT);
}

/** Bibliothèques gérées (vidéo, musique, photos), dans l'ordre de Plex. */
export const PLEX_LIBRARY_TYPES = ['movie', 'show', 'artist', 'photo'] as const;

/** Type Plex des épisodes (`type=4`), compté dans les bibliothèques de séries. */
const EPISODE_TYPE = 4;

/** Identifiants externes d'un élément : `Guid` (agents récents) et `guid` (anciens agents). */
export function externalIds(item: Record<string, unknown>): string[] {
  const ids: string[] = [];
  for (const guid of rows(item.Guid)) {
    const id = text(guid.id);
    if (id !== null) ids.push(id.toLowerCase());
  }
  const legacy = text(item.guid);
  if (legacy !== null) {
    const match = /^com\.plexapp\.agents\.(themoviedb|thetvdb|imdb):\/\/([^?/]+)/i.exec(legacy);
    if (match?.[1] && match[2]) {
      const scheme =
        match[1].toLowerCase() === 'themoviedb'
          ? 'tmdb'
          : match[1].toLowerCase() === 'thetvdb'
            ? 'tvdb'
            : 'imdb';
      ids.push(`${scheme}://${match[2].toLowerCase()}`);
    }
  }
  return ids;
}

/** Fiche TMDB d'un film ou d'une série d'après ses identifiants externes. */
export function plexTmdbId(item: Record<string, unknown>): QuickLook | null {
  const type = text(item.type) === 'movie' ? 'movie' : text(item.type) === 'show' ? 'tv' : null;
  if (type === null) return null;
  for (const id of externalIds(item)) {
    const match = /^tmdb:\/\/(\d+)$/.exec(id);
    if (match?.[1]) return { type, id: Number(match[1]) };
  }
  return null;
}

/** Clé d'index d'un identifiant externe : `movie:tmdb://603`. */
function indexKey(kind: 'movie' | 'show', id: string): string {
  return `${kind}:${id}`;
}

/** Index des films et séries : identifiant externe → `ratingKey`. */
export interface PlexIndex {
  machineIdentifier: string;
  items: Map<string, string>;
}

export function buildPlexIndex(
  machineIdentifier: string,
  sections: { type: 'movie' | 'show'; data: unknown }[],
): PlexIndex {
  const items = new Map<string, string>();
  for (const section of sections) {
    for (const item of rows(container(section.data).Metadata)) {
      const key = text(item.ratingKey);
      if (key === null || !isPlexRatingKey(key)) continue;
      for (const id of externalIds(item)) {
        const entry = indexKey(section.type, id);
        if (!items.has(entry)) items.set(entry, key);
      }
    }
  }
  return { machineIdentifier, items };
}

/** Lien `app.plex.tv` d'un élément de l'index, `null` s'il n'y est pas. */
export function locateInIndex(index: PlexIndex, query: PlexLocateQuery): string | null {
  const candidates = [
    query.tmdbId === undefined ? null : `tmdb://${query.tmdbId}`,
    query.tvdbId === undefined ? null : `tvdb://${query.tvdbId}`,
    query.imdbId === undefined ? null : `imdb://${query.imdbId.toLowerCase()}`,
  ];
  for (const id of candidates) {
    if (id === null) continue;
    const key = index.items.get(indexKey(query.type, id));
    if (key !== undefined) return plexWebUrl(index.machineIdentifier, key);
  }
  return null;
}

export function plexWebUrl(machineIdentifier: string, ratingKey: string): string {
  const key = encodeURIComponent(`/library/metadata/${ratingKey}`);
  return `https://app.plex.tv/desktop/#!/server/${encodeURIComponent(machineIdentifier)}/details?key=${key}`;
}

/** Lecture d'un conteneur paginé réduit à son total (`X-Plex-Container-Size=0`). */
const COUNT_ONLY = { 'X-Plex-Container-Start': 0, 'X-Plex-Container-Size': 0 };
/** Délai de la liste complète des fichiers d'une bibliothèque. */
const MEDIA_FILES_TIMEOUT_MS = 60_000;

/** Taille d'une page de la liste des épisodes (`showEpisodes`). */
export const PLEX_EPISODE_PAGE_SIZE = 500;

/** Épisode d'une bibliothèque de séries : identifiant et titre. */
export interface PlexEpisodeRef {
  ratingKey: string;
  title: string;
}

export class PlexClient {
  constructor(private readonly http: HttpClient | null) {}

  async activity(enabled: boolean, configured: boolean): Promise<Activity> {
    const base = emptyActivity(enabled, configured, true);
    if (!enabled) return base;
    if (!configured) return { ...base, error: 'unconfigured' };
    const response = await safeGet(this.http, '/status/sessions');
    if (response === null) return { ...base, error: 'unreachable' };
    if (!response.ok) return { ...base, error: 'auth' };
    return {
      enabled: true,
      configured: true,
      connected: true,
      error: null,
      ...normalizePlexSessions(response.data),
    };
  }

  /** Derniers ajouts ; `null` si Plex ne répond pas. */
  async latest(): Promise<MediaLatestItem[] | null> {
    const response = await safeGet(this.http, '/library/recentlyAdded', {
      'X-Plex-Container-Start': 0,
      // Marge pour la musique et les photos écartées.
      'X-Plex-Container-Size': PLEX_LATEST_LIMIT * 2,
    });
    return response?.ok ? normalizePlexLatest(response.data) : null;
  }

  async #sections(): Promise<{ key: string; title: string | null; type: string }[] | null> {
    const response = await safeGet(this.http, '/library/sections');
    if (!response?.ok) return null;
    return rows(container(response.data).Directory).flatMap((dir) => {
      const key = text(dir.key);
      const type = text(dir.type);
      if (key === null || !/^\d+$/.test(key) || type === null) return [];
      if (!(PLEX_LIBRARY_TYPES as readonly string[]).includes(type)) return [];
      return [{ key, title: text(dir.title), type }];
    });
  }

  async #count(key: string, query: Record<string, number> = {}): Promise<number | null> {
    const response = await safeGet(this.http, `/library/sections/${key}/all`, {
      ...COUNT_ONLY,
      ...query,
    });
    if (!response?.ok) return null;
    const box = container(response.data);
    return isNumeric(box.totalSize) ? int(box.totalSize) : int(box.size);
  }

  /** Bibliothèques et leur contenu ; `null` si Plex ne répond pas. */
  async libraries(): Promise<MediaLibrary[] | null> {
    const sections = await this.#sections();
    if (sections === null) return null;
    return Promise.all(
      sections.map(async (section) => ({
        name: section.title,
        type: section.type,
        count: (await this.#count(section.key)) ?? 0,
        childCount:
          section.type === 'show' ? await this.#count(section.key, { type: EPISODE_TYPE }) : null,
      })),
    );
  }

  async #metadata(id: string): Promise<Record<string, unknown> | null> {
    const response = await safeGet(this.http, `/library/metadata/${id}`, { includeGuids: 1 });
    if (!response?.ok) return null;
    return rows(container(response.data).Metadata)[0] ?? null;
  }

  /** Fiche TMDB d'un élément ; un épisode ou une saison remonte à sa série. */
  async resolveTmdbId(id: string): Promise<QuickLook | null> {
    if (!isPlexRatingKey(id)) return null;
    const item = await this.#metadata(id);
    if (item === null) return null;
    const found = plexTmdbId(item);
    if (found !== null) return found;
    const type = text(item.type);
    const showId =
      type === 'episode'
        ? text(item.grandparentRatingKey)
        : type === 'season'
          ? text(item.parentRatingKey)
          : null;
    if (showId === null || !isPlexRatingKey(showId)) return null;
    const show = await this.#metadata(showId);
    return show === null ? null : plexTmdbId(show);
  }

  /** Nom du serveur (`friendlyName`) ; `null` si Plex ne répond pas. */
  async serverName(): Promise<string | null> {
    const identity = await safeGet(this.http, '/');
    return identity?.ok ? text(container(identity.data).friendlyName) : null;
  }

  /** Identifiant du serveur (`machineIdentifier`) ; `null` si Plex ne répond pas. */
  async machineIdentifier(): Promise<string | null> {
    const identity = await safeGet(this.http, '/');
    return identity?.ok ? text(container(identity.data).machineIdentifier) : null;
  }

  /** Index des films et séries pour « Ouvrir dans Plex » ; `null` si Plex ne répond pas. */
  async index(): Promise<PlexIndex | null> {
    const machineIdentifier = await this.machineIdentifier();
    if (machineIdentifier === null) return null;
    const sections = await this.#sections();
    if (sections === null) return null;
    const video = sections.filter(
      (s): s is { key: string; title: string | null; type: 'movie' | 'show' } =>
        s.type === 'movie' || s.type === 'show',
    );
    const pages = await Promise.all(
      video.map(async (section) => {
        const response = await safeGet(this.http, `/library/sections/${section.key}/all`, {
          includeGuids: 1,
        });
        return response?.ok ? { type: section.type, data: response.data } : null;
      }),
    );
    return buildPlexIndex(
      machineIdentifier,
      pages.filter((page) => page !== null),
    );
  }

  /**
   * Fichiers des bibliothèques de films et de séries (fichiers orphelins,
   * lot 16) : dossiers des bibliothèques (`Location`) et chemin de chaque
   * fichier (`Media[].Part[].file`) ; `null` si Plex ne répond pas.
   */
  async mediaFiles(): Promise<MediaServerFiles | null> {
    if (this.http === null) return null;
    const http = this.http;
    try {
      const sections = rows(container(await http.get('/library/sections')).Directory).flatMap(
        (dir) => {
          const key = text(dir.key);
          const type = text(dir.type);
          if (key === null || !/^\d+$/.test(key) || (type !== 'movie' && type !== 'show')) {
            return [];
          }
          return [{ key, type, paths: rows(dir.Location).flatMap((loc) => text(loc.path) ?? []) }];
        },
      );
      const files = await Promise.all(
        sections.map(async (section) => {
          const data = await http.get(
            `/library/sections/${section.key}/all`,
            { type: section.type === 'movie' ? 1 : EPISODE_TYPE },
            { timeoutMs: MEDIA_FILES_TIMEOUT_MS },
          );
          return rows(container(data).Metadata).flatMap((item) =>
            rows(item.Media).flatMap((media) =>
              rows(media.Part).flatMap((part) => text(part.file) ?? []),
            ),
          );
        }),
      );
      return {
        locations: sections.flatMap((section) =>
          section.paths.map((path) => ({ library: section.key, path })),
        ),
        files: files.flat(),
      };
    } catch {
      return null;
    }
  }

  /**
   * Films et épisodes ajoutés depuis `since` (secondes Unix) dans les
   * bibliothèques de films et de séries (actualisation des métadonnées,
   * lot 42) : `ratingKey` de chaque élément. `/library/recentlyAdded`
   * regroupe les épisodes par saison ; la liste de chaque bibliothèque,
   * filtrée sur `addedAt>>=`, donne chaque épisode. Lève si Plex ne répond pas.
   */
  async addedSince(since: number): Promise<string[]> {
    if (this.http === null) throw new Error('plex unconfigured');
    const http = this.http;
    const sections = rows(container(await http.get('/library/sections')).Directory).flatMap(
      (dir) => {
        const key = text(dir.key);
        const type = text(dir.type);
        if (key === null || !/^\d+$/.test(key) || (type !== 'movie' && type !== 'show')) return [];
        return [{ key, type }];
      },
    );
    const keys = new Set<string>();
    for (const section of sections) {
      const data = await http.get(
        `/library/sections/${section.key}/all`,
        { type: section.type === 'movie' ? 1 : EPISODE_TYPE, 'addedAt>>': Math.floor(since) },
        { timeoutMs: MEDIA_FILES_TIMEOUT_MS },
      );
      for (const item of rows(container(data).Metadata)) {
        const key = text(item.ratingKey);
        if (key !== null && isPlexRatingKey(key)) keys.add(key);
      }
    }
    return [...keys];
  }

  /**
   * Épisodes de toutes les bibliothèques de séries (épisodes restés en TBA,
   * tâche `plex_episode_tba_refresh`) : `ratingKey` et titre de chacun, lus
   * par pages de `PLEX_EPISODE_PAGE_SIZE`. Lève si Plex ne répond pas.
   */
  async showEpisodes(): Promise<PlexEpisodeRef[]> {
    if (this.http === null) throw new Error('plex unconfigured');
    const http = this.http;
    const sections = rows(container(await http.get('/library/sections')).Directory).flatMap(
      (dir) => {
        const key = text(dir.key);
        return key !== null && /^\d+$/.test(key) && text(dir.type) === 'show' ? [key] : [];
      },
    );
    const episodes: PlexEpisodeRef[] = [];
    for (const section of sections) {
      for (let start = 0; ; start += PLEX_EPISODE_PAGE_SIZE) {
        const page = container(
          await http.get(
            `/library/sections/${section}/all`,
            {
              type: EPISODE_TYPE,
              'X-Plex-Container-Start': start,
              'X-Plex-Container-Size': PLEX_EPISODE_PAGE_SIZE,
            },
            { timeoutMs: MEDIA_FILES_TIMEOUT_MS },
          ),
        );
        const items = rows(page.Metadata);
        for (const item of items) {
          const ratingKey = text(item.ratingKey);
          if (ratingKey !== null && isPlexRatingKey(ratingKey)) {
            episodes.push({ ratingKey, title: text(item.title) ?? '' });
          }
        }
        // Dernière page : moins d'éléments que demandé, ou total atteint.
        const total = typeof page.totalSize === 'number' ? page.totalSize : null;
        if (
          items.length < PLEX_EPISODE_PAGE_SIZE ||
          (total !== null && start + items.length >= total)
        ) {
          break;
        }
      }
    }
    return episodes;
  }

  /** Actualisation des métadonnées d'un élément (`PUT /library/metadata/<id>/refresh`). */
  async refreshMetadata(id: string): Promise<void> {
    if (this.http === null || !isPlexRatingKey(id)) return;
    await this.http.request({
      method: 'PUT',
      path: `/library/metadata/${id}/refresh`,
      responseType: 'none',
    });
  }

  /** Analyse d'un dossier d'une bibliothèque (`/library/sections/<key>/refresh?path=`). */
  async refreshPath(library: string, path: string): Promise<void> {
    if (this.http === null || !/^\d+$/.test(library)) return;
    await this.http.get(`/library/sections/${library}/refresh`, { path });
  }

  async image(id: string): Promise<ProxiedImage | null> {
    if (!isPlexRatingKey(id)) return null;
    return fetchImage(this.http, '/photo/:/transcode', {
      url: `/library/metadata/${id}/thumb`,
      width: 300,
      height: 450,
      minSize: 1,
      upscale: 1,
    });
  }
}
