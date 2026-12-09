// SPDX-License-Identifier: AGPL-3.0-or-later
// Outils communs des clients d'activité (P3e.1) : lecture tolérante des
// valeurs, code d'épisode, contrôle du type des images proxifiées
// (`ProxiedImage`), activité vide ; lecture sans exception et image
// proxifiée des serveurs média (Emby, Plex) ; résumé du visionnage vide et
// classements (lot 8.1).

import {
  WATCH_DAILY_DAYS,
  type Activity,
  type WatchDaily,
  type WatchRankItem,
  type WatchSummary,
} from '@hubarr/shared';
import { UpstreamError, type HttpClient, type Query } from '../http';

/**
 * Fichiers des bibliothèques vidéo d'un serveur média (fichiers orphelins,
 * lot 16), chemins tels que le serveur les voit.
 */
export interface MediaServerFiles {
  /** Dossiers des bibliothèques ; `library` : clé de la bibliothèque (rafraîchissement Plex). */
  locations: { library: string; path: string }[];
  files: string[];
}

/**
 * Titres vus par un utilisateur d'un serveur média (« Vu », lot 30) :
 * identifiants externes au format `tmdb://603`, `tvdb://…`, `imdb://tt…`.
 */
export interface ViewedTitles {
  /** Identifiants de chaque film vu en entier. */
  movies: string[][];
  /** Épisodes vus en entier, avec les identifiants de leur série. */
  episodes: { showIds: string[]; season: number; episode: number }[];
  /**
   * Dernière lecture de chaque film et de chaque série vus (recommandations
   * personnelles, lot 31), sans ordre particulier ; une série n'y figure
   * qu'une fois, à la date de son dernier épisode vu.
   */
  recent: RecentlyViewed[];
}

/** Film ou série vu, à la date de sa dernière lecture (ISO 8601). */
export interface RecentlyViewed {
  kind: 'movie' | 'show';
  ids: string[];
  at: string;
}

/**
 * Ajoute une lecture datée : une série garde la date de son dernier épisode vu.
 * `byKey` regroupe par identifiants externes (`movie|tmdb://603,…`).
 */
export function addRecentlyViewed(
  byKey: Map<string, RecentlyViewed>,
  kind: RecentlyViewed['kind'],
  ids: readonly string[],
  at: string | null,
): void {
  if (at === null || ids.length === 0) return;
  const key = `${kind}|${ids.join(',')}`;
  const current = byKey.get(key);
  if (current === undefined || current.at < at) byKey.set(key, { kind, ids: [...ids], at });
}

/** Éléments lus au plus par type et par bibliothèque (« Vu ») ; au-delà, la liste est tronquée. */
export const VIEWED_MAX_ROWS = 50_000;
/** Taille d'une page de la lecture des titres vus. */
export const VIEWED_PAGE = 1_000;

/** Texte sans espaces autour ; vide, tableau, booléen ou absent → `null` (`str` de l'original). */
export function text(value: unknown): string | null {
  if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'bigint')
    return null;
  const s = String(value).trim();
  return s === '' ? null : s;
}

export function int(value: unknown): number {
  const n = typeof value === 'string' ? Number(value) : value;
  return typeof n === 'number' && Number.isFinite(n) ? Math.trunc(n) : 0;
}

export function float(value: unknown): number {
  const n = typeof value === 'string' ? Number(value) : value;
  return typeof n === 'number' && Number.isFinite(n) ? n : 0;
}

export function isNumeric(value: unknown): boolean {
  return (
    (typeof value === 'number' && Number.isFinite(value)) ||
    (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value)))
  );
}

export function record(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function rows(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.filter(
        (row): row is Record<string, unknown> =>
          typeof row === 'object' && row !== null && !Array.isArray(row),
      )
    : [];
}

export function textList(value: unknown): string[] {
  return Array.isArray(value) ? value.flatMap((item) => text(item) ?? []) : [];
}

/** « S01E02 » pour un épisode, « E02 » sans saison, sinon `null`. */
export function episodeCode(
  mediaType: string | null,
  season: unknown,
  episode: unknown,
): string | null {
  if (mediaType !== 'episode' || !isNumeric(episode)) return null;
  const ep = `E${String(int(episode)).padStart(2, '0')}`;
  return isNumeric(season) ? `S${String(int(season)).padStart(2, '0')}${ep}` : ep;
}

/**
 * Définition d'un fichier (`4k`, `2160`, `1080`, `sd`…) ramenée à une
 * étiquette commune : `4K`, `1080p`, `SD`… ; `null` si inconnue.
 */
export function resolutionLabel(value: unknown): string | null {
  const raw = text(value);
  if (raw === null) return null;
  const lower = raw.toLowerCase();
  if (lower === '4k' || lower === 'uhd' || lower === '2160' || lower === '2160p') return '4K';
  if (lower === 'sd') return 'SD';
  return /^\d+$/.test(lower) ? `${lower}p` : raw;
}

export function clampPercent(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value * 10) / 10));
}

const RASTER_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/bmp',
]);

/** Type d'image matricielle normalisé, ou `null` (SVG et autres refusés). */
export function rasterContentType(header: string | string[] | undefined): string | null {
  const raw = Array.isArray(header) ? (header[0] ?? '') : (header ?? '');
  let type = (raw.split(';')[0] ?? '').trim().toLowerCase();
  if (type === 'image/jpg') type = 'image/jpeg';
  return RASTER_TYPES.has(type) ? type : null;
}

export interface ProxiedImage {
  body: Uint8Array;
  contentType: string;
}

export function emptyActivity(enabled: boolean, configured: boolean, bandwidth: boolean): Activity {
  return {
    enabled,
    configured,
    connected: false,
    error: null,
    streamCount: 0,
    directPlayCount: 0,
    directStreamCount: 0,
    transcodeCount: 0,
    bandwidth: bandwidth ? { totalKbps: 0, lanKbps: 0, wanKbps: 0 } : null,
    totalBitrate: null,
    sessions: [],
  };
}

/**
 * Réponse d'une lecture qui ne lève pas : `ok` avec les données, `{ ok: false }`
 * si le service a répondu par une erreur (statut, réponse illisible : jeton
 * refusé le plus souvent), `null` s'il est injoignable ou non configuré.
 */
export type SafeResponse = { ok: true; data: unknown } | { ok: false } | null;

export async function safeGet(
  http: HttpClient | null,
  path: string,
  query: Query = {},
): Promise<SafeResponse> {
  if (http === null) return null;
  try {
    return { ok: true, data: await http.get(path, query) };
  } catch (error) {
    if (
      error instanceof UpstreamError &&
      (error.kind === 'http' || error.kind === 'invalid_response')
    ) {
      return { ok: false };
    }
    return null;
  }
}

/** Image matricielle lue sur le service, `null` si absente, vide ou d'un autre type. */
export async function fetchImage(
  http: HttpClient | null,
  path: string,
  query: Query,
): Promise<ProxiedImage | null> {
  if (http === null) return null;
  try {
    const response = await http.request<Uint8Array>({
      path,
      query,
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

/** Date d'ajout ISO 8601 d'un horodatage Unix en secondes, `null` s'il manque. */
/** Date textuelle (Emby, Jellyfin : `2026-11-20T21:00:00.0000000Z`) en ISO 8601, `null` si illisible. */
export function isoFromText(value: unknown): string | null {
  const raw = text(value);
  if (raw === null) return null;
  const ms = Date.parse(raw);
  return Number.isNaN(ms) || ms <= 0 ? null : new Date(ms).toISOString();
}

export function isoFromUnix(value: unknown): string | null {
  const seconds = int(value);
  return seconds > 0 ? new Date(seconds * 1000).toISOString() : null;
}

/** Éléments de chaque classement du résumé du visionnage. */
export const WATCH_RANK_SIZE = 5;

/** Résumé du visionnage d'un service qui n'a pas répondu. */
export function emptyWatchSummary(range: number): WatchSummary {
  return {
    range,
    available: false,
    totals: { plays: 0, watchTimeMs: 0, viewers: 0, transcodePercent: null },
    topUsers: [],
    topMovies: [],
    topShows: [],
    topClients: [],
    daily: [],
    truncated: false,
  };
}

const pad = (n: number) => String(n).padStart(2, '0');

/** `AAAA-MM-JJ` dans le fuseau du serveur. */
export function localDay(unix: number): string {
  const date = new Date(unix * 1000);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Les `WATCH_DAILY_DAYS` derniers jours (`AAAA-MM-JJ`), du plus ancien à aujourd'hui. */
export function lastDays(nowMs: number): string[] {
  const nowUnix = Math.floor(nowMs / 1000);
  const days: string[] = [];
  for (let i = WATCH_DAILY_DAYS - 1; i >= 0; i--) days.push(localDay(nowUnix - i * 86_400));
  return days;
}

/** Lectures par jour des `WATCH_DAILY_DAYS` derniers jours ; `unixTimes` en secondes. */
export function dailyPlays(unixTimes: Iterable<number>, nowMs: number): WatchDaily[] {
  const counts = new Map(lastDays(nowMs).map((date) => [date, 0]));
  for (const unix of unixTimes) {
    if (unix <= 0) continue;
    const day = localDay(unix);
    const count = counts.get(day);
    if (count !== undefined) counts.set(day, count + 1);
  }
  return [...counts].map(([date, plays]) => ({ date, plays }));
}

/** Élément de classement sans affiche ni utilisateur. */
export function rankItem(
  id: string,
  label: string,
  plays: number,
  watchTimeMs: number,
): WatchRankItem {
  return { id, label, poster: null, userKey: null, plays, watchTimeMs };
}

/** Les `WATCH_RANK_SIZE` premiers : lectures, puis durée, puis libellé. */
export function topRanked(items: Iterable<WatchRankItem>): WatchRankItem[] {
  return [...items]
    .sort(
      (a, b) =>
        b.plays - a.plays || b.watchTimeMs - a.watchTimeMs || a.label.localeCompare(b.label),
    )
    .slice(0, WATCH_RANK_SIZE);
}
