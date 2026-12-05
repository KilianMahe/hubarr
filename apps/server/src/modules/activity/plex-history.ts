// SPDX-License-Identifier: AGPL-3.0-or-later
// Historique de Plex (lot 26.2) : une seule lecture partagée des 90 derniers
// jours (`/status/sessions/history/all`, jeton du service, tous les comptes),
// gardée 10 minutes, qui sert le résumé et les statistiques de la page Plex
// et les totaux de la liste des utilisateurs (lot 8.2). L'historique ne porte
// ni la durée (lue par lots, d'où un temps de visionnage estimé : la durée de
// chaque titre vu), ni la plateforme, ni le mode de lecture : pas de
// classement des clients, part transcodée inconnue.
//
// Les jours et les heures suivent le fuseau du serveur Hubarr (`TZ`).

import {
  WATCH_SUMMARY_RANGES,
  type Chart,
  type PlexHistory,
  type PlexStats,
  type WatchRankItem,
  type WatchSummary,
  type WatchSummaryRange,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { rankItem, topRanked } from '../../integrations/activity/common';
import { plexPoster } from '../../integrations/activity/plex';
import { PlexProgressClient, type PlexHistoryRow } from '../../integrations/activity/plex-progress';
import { httpFor } from './routes';

/** Jours d'historique lus : la plus longue période du résumé. */
export const PLEX_HISTORY_DAYS = Math.max(...WATCH_SUMMARY_RANGES);
/** Fraîcheur de la lecture partagée. */
export const PLEX_HISTORY_TTL_MS = 10 * 60_000;
/** Utilisateurs du graphique « Lectures par utilisateur ». */
const BY_USER_LIMIT = 10;

/** Historique des `PLEX_HISTORY_DAYS` derniers jours, le plus récent d'abord. */
export interface PlexHistoryScan {
  rows: PlexHistoryRow[];
  /** L'historique continue au-delà des lignes lues. */
  truncated: boolean;
  /** Durée (ms) des titres encore sur le serveur. */
  durations: Map<string, number>;
  /** Nom de chaque compte (`accountID`). */
  names: Map<string, string>;
}

/** Lecture partagée ; `null` si Plex ne répond pas (rien n'est alors gardé). */
export async function plexHistoryScan(app: FastifyInstance): Promise<PlexHistoryScan | null> {
  const key = 'plex.history';
  const found = await app.live.shared(key, PLEX_HISTORY_TTL_MS, async () => {
    const http = httpFor(app, 'plex');
    if (http === null) return null;
    const client = new PlexProgressClient(http);
    const since = Math.floor(Date.now() / 1000) - PLEX_HISTORY_DAYS * 86_400;
    const [history, names] = await Promise.all([client.history(since), client.accountNames()]);
    if (history === null) return null;
    const durations = await client.durations(history.rows.flatMap((row) => row.ratingKey ?? []));
    return { ...history, durations, names: names ?? new Map<string, string>() };
  });
  if (found === null) app.live.invalidate(key);
  return found;
}

/** Lectures depuis `sinceUnix`, et si la période dépasse les lignes lues. */
export function rowsSince(
  scan: PlexHistoryScan,
  sinceUnix: number,
): { rows: PlexHistoryRow[]; truncated: boolean } {
  const rows = scan.rows.filter((row) => row.viewedAt >= sinceUnix);
  const oldest = scan.rows.at(-1)?.viewedAt;
  return { rows, truncated: scan.truncated && oldest !== undefined && oldest >= sinceUnix };
}

/** Films et épisodes seulement : la musique n'est pas montrée. */
const videoRows = (rows: readonly PlexHistoryRow[]) =>
  rows.filter((row) => row.mediaType === 'movie' || row.mediaType === 'episode');

const durationOf = (scan: PlexHistoryScan, row: PlexHistoryRow) =>
  row.ratingKey === null ? 0 : (scan.durations.get(row.ratingKey) ?? 0);

const nameOf = (scan: PlexHistoryScan, accountId: string) => scan.names.get(accountId) ?? '—';

/** Classements des utilisateurs, films et séries ; une lecture compte une fois. */
function rank(scan: PlexHistoryScan, rows: readonly PlexHistoryRow[]) {
  const users = new Map<string, WatchRankItem>();
  const movies = new Map<string, WatchRankItem>();
  const shows = new Map<string, WatchRankItem>();
  const add = (
    map: Map<string, WatchRankItem>,
    id: string,
    make: () => WatchRankItem,
    ms: number,
  ) => {
    const item = map.get(id) ?? make();
    item.plays += 1;
    item.watchTimeMs += ms;
    map.set(id, item);
  };
  let watchTimeMs = 0;
  for (const row of rows) {
    const ms = durationOf(scan, row);
    watchTimeMs += ms;
    add(
      users,
      `user:${row.accountId}`,
      () => rankItem(`user:${row.accountId}`, nameOf(scan, row.accountId), 0, 0),
      ms,
    );
    if (row.mediaType === 'movie' && row.title !== null) {
      const title = row.title;
      const id = row.ratingKey === null ? `title:${title}` : `movie:${row.ratingKey}`;
      add(
        movies,
        id,
        () => ({ ...rankItem(id, title, 0, 0), poster: plexPoster(row.ratingKey) }),
        ms,
      );
    }
    if (row.mediaType === 'episode' && row.seriesName !== null) {
      const name = row.seriesName;
      const id = row.seriesKey === null ? `show:${name}` : `show:${row.seriesKey}`;
      add(
        shows,
        id,
        () => ({ ...rankItem(id, name, 0, 0), poster: plexPoster(row.seriesKey) }),
        ms,
      );
    }
  }
  return { users, movies, shows, watchTimeMs };
}

/** Résumé du visionnage (onglet Résumé), même forme que Tracearr et Tautulli. */
export function plexWatchSummary(
  scan: PlexHistoryScan,
  range: WatchSummaryRange,
  nowUnix: number,
): WatchSummary {
  const period = rowsSince(scan, nowUnix - range * 86_400);
  const rows = videoRows(period.rows);
  const { users, movies, shows, watchTimeMs } = rank(scan, rows);
  return {
    range,
    available: true,
    totals: { plays: rows.length, watchTimeMs, viewers: users.size, transcodePercent: null },
    topUsers: topRanked(users.values()),
    topMovies: topRanked(movies.values()),
    topShows: topRanked(shows.values()),
    topClients: [],
    truncated: period.truncated,
  };
}

const pad = (n: number) => String(n).padStart(2, '0');
/** `AAAA-MM-JJ` dans le fuseau du serveur. */
export function localDay(unix: number): string {
  const date = new Date(unix * 1000);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Graphique à deux séries (films, épisodes) sur des catégories fixes. */
function splitChart(
  categories: string[],
  rows: readonly PlexHistoryRow[],
  categoryOf: (row: PlexHistoryRow) => string,
): Chart {
  const index = new Map(categories.map((category, i) => [category, i]));
  const movies = categories.map(() => 0);
  const episodes = categories.map(() => 0);
  for (const row of rows) {
    const i = index.get(categoryOf(row));
    if (i === undefined) continue;
    if (row.mediaType === 'movie') movies[i] = (movies[i] ?? 0) + 1;
    else if (row.mediaType === 'episode') episodes[i] = (episodes[i] ?? 0) + 1;
  }
  return {
    categories,
    series: [
      { name: 'movies', data: movies },
      { name: 'episodes', data: episodes },
    ],
  };
}

/** Statistiques (onglet Statistiques), d'un compte ou de tous. */
export function plexStats(
  scan: PlexHistoryScan,
  range: WatchSummaryRange,
  user: string | undefined,
  nowUnix: number,
): PlexStats {
  const period = rowsSince(scan, nowUnix - range * 86_400);
  const video = videoRows(period.rows);
  const users = [...new Set(video.map((row) => row.accountId))]
    .map((id) => ({ id, name: nameOf(scan, id) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const rows = user === undefined ? video : video.filter((row) => row.accountId === user);
  const ranked = rank(scan, rows);

  // Un jour par date de la période, aujourd'hui compris.
  const days: string[] = [];
  for (let i = range - 1; i >= 0; i--) days.push(localDay(nowUnix - i * 86_400));
  const daily = splitChart(days, rows, (row) => localDay(row.viewedAt));
  let busiestDay: PlexStats['busiestDay'] = null;
  days.forEach((date, i) => {
    const plays = (daily.series[0]?.data[i] ?? 0) + (daily.series[1]?.data[i] ?? 0);
    if (plays > 0 && (busiestDay === null || plays > busiestDay.plays))
      busiestDay = { date, plays };
  });

  const byUser = [...ranked.users.values()]
    .sort((a, b) => b.plays - a.plays || a.label.localeCompare(b.label))
    .slice(0, BY_USER_LIMIT);
  return {
    range,
    available: true,
    truncated: period.truncated,
    users,
    totals: { plays: rows.length, watchTimeMs: ranked.watchTimeMs },
    topMovie: topRanked(ranked.movies.values())[0] ?? null,
    topShow: topRanked(ranked.shows.values())[0] ?? null,
    topUser: topRanked(ranked.users.values())[0] ?? null,
    busiestDay,
    daily,
    weekdays: splitChart(['1', '2', '3', '4', '5', '6', '7'], rows, (row) =>
      String(((new Date(row.viewedAt * 1000).getDay() + 6) % 7) + 1),
    ),
    hours: splitChart(
      Array.from({ length: 24 }, (_, hour) => String(hour)),
      rows,
      (row) => String(new Date(row.viewedAt * 1000).getHours()),
    ),
    byUser: {
      categories: byUser.map((item) => item.label),
      series: [{ name: 'plays', data: byUser.map((item) => item.plays) }],
    },
  };
}

/** Statistiques vides : Plex n'a pas répondu. */
export function emptyPlexStats(range: number): PlexStats {
  const empty: Chart = { categories: [], series: [] };
  return {
    range,
    available: false,
    truncated: false,
    users: [],
    totals: { plays: 0, watchTimeMs: 0 },
    topMovie: null,
    topShow: null,
    topUser: null,
    busiestDay: null,
    daily: empty,
    weekdays: empty,
    hours: empty,
    byUser: empty,
  };
}

/**
 * Une page de l'onglet Historique, lue directement (pas de lecture partagée :
 * chaque page est une requête), avec la durée de ses titres et le nom des
 * comptes de la lecture partagée quand elle est déjà là.
 */
export async function plexHistoryPage(
  app: FastifyInstance,
  start: number,
  size: number,
  user: string | undefined,
): Promise<PlexHistory> {
  const client = new PlexProgressClient(httpFor(app, 'plex'));
  // Une ligne de plus pour savoir s'il reste une page.
  const page = await client.historyPage(start, size + 1, user);
  if (page === null) return { available: false, rows: [], nextStart: null };
  // Films et épisodes seulement ; la page suivante reprend après les lignes lues.
  const rows = videoRows(page.slice(0, size));
  const [durations, names] = await Promise.all([
    client.durations(rows.flatMap((row) => row.ratingKey ?? [])),
    app.live.shared('plex.accounts', PLEX_HISTORY_TTL_MS, () => client.accountNames()),
  ]);
  if (names === null) app.live.invalidate('plex.accounts');
  return {
    available: true,
    nextStart: page.length > size ? start + size : null,
    rows: rows.map((row, i) => ({
      id: row.historyKey ?? `${row.ratingKey ?? 'x'}-${row.viewedAt}-${start + i}`,
      ratingKey: row.ratingKey,
      mediaType: row.mediaType,
      title: row.title,
      seriesName: row.seriesName,
      episodeCode: row.episodeCode,
      poster: plexPoster(row.seriesKey ?? row.ratingKey),
      userName: names?.get(row.accountId) ?? null,
      viewedAt: row.viewedAt,
      durationMs: row.ratingKey === null ? null : (durations.get(row.ratingKey) ?? null),
    })),
  };
}
