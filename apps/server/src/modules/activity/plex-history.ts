// SPDX-License-Identifier: AGPL-3.0-or-later
// Historique de Plex (lot 26.2) : les 365 derniers jours
// (`/status/sessions/history/all`, jeton du service, tous les comptes), gardés
// en base et relus par petits bouts (#336, `history-store.ts`), qui servent la
// page Activité (lot 9, `hub-sources.ts`), le résumé du visionnage (carte de
// l'accueil, résumé de la semaine) et les totaux de la liste des utilisateurs
// (lot 8.2). L'historique ne porte ni la durée (lue à l'import, d'où un temps
// de visionnage estimé : la durée de chaque titre vu), ni la plateforme, ni
// le mode de lecture : pas de classement des clients, part transcodée inconnue.
//
// Les jours et les heures suivent le fuseau du serveur Hubarr (`TZ`).

import {
  ACTIVITY_HUB_DAYS,
  type WatchRankItem,
  type WatchSummary,
  type WatchSummaryRange,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { dailyPlays, localDay, rankItem, topRanked } from '../../integrations/activity/common';

export { localDay };
import { plexPoster } from '../../integrations/activity/plex';
import { PlexProgressClient, type PlexHistoryRow } from '../../integrations/activity/plex-progress';
import { httpFor } from './routes';

/** Jours d'historique lus : la plus longue période de l'activité fusionnée. */
export const PLEX_HISTORY_DAYS = ACTIVITY_HUB_DAYS;
/** Fraîcheur des noms de comptes. */
export const PLEX_ACCOUNTS_TTL_MS = 10 * 60_000;

/** Historique des `PLEX_HISTORY_DAYS` derniers jours, le plus récent d'abord. */
export interface PlexHistoryScan {
  rows: PlexHistoryRow[];
  /** L'historique continue au-delà des lignes lues. */
  truncated: boolean;
  /** Durée (ms) des titres, lue à l'import. */
  durations: Map<string, number>;
  /** Nom de chaque compte (`accountID`). */
  names: Map<string, string>;
}

/** Historique gardé en base ; `null` si Plex n'a jamais pu être lu. */
export async function plexHistoryScan(app: FastifyInstance): Promise<PlexHistoryScan | null> {
  const [history, names] = await Promise.all([
    app.activityHistory.read('plex'),
    plexAccountNames(app),
  ]);
  if (history === null) return null;
  const durations = new Map<string, number>();
  for (const row of history.rows) {
    if (row.ratingKey !== null && row.durationMs > 0) durations.set(row.ratingKey, row.durationMs);
  }
  return { rows: history.rows, truncated: history.truncated, durations, names };
}

/** Noms des comptes du serveur, lecture partagée (une panne n'est pas gardée). */
async function plexAccountNames(app: FastifyInstance): Promise<Map<string, string>> {
  const key = 'plex.accounts';
  const names = await app.live.shared(key, PLEX_ACCOUNTS_TTL_MS, () =>
    new PlexProgressClient(httpFor(app, 'plex')).accountNames(),
  );
  if (names === null) app.live.invalidate(key);
  return names ?? new Map<string, string>();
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
    daily: dailyPlays(
      rows.map((row) => row.viewedAt),
      nowUnix * 1000,
    ),
    truncated: period.truncated,
  };
}
