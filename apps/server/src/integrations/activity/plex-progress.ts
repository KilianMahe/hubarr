// SPDX-License-Identifier: AGPL-3.0-or-later
// Suivi de lecture de Plex (lot 8.2). Chaque lecture se fait avec le jeton de
// l'utilisateur concerné pour le serveur (celui du propriétaire, ou celui
// qu'un partage donne, lu sur plex.tv) : Plex ne renvoie l'état « vu » et la
// position que de l'utilisateur du jeton.
//
// - « Reprendre » et « À suivre » : `/library/onDeck` ; un élément avec une
//   position (`viewOffset`) est commencé, les autres sont les prochains épisodes.
// - Séries commencées non finies : séries des bibliothèques de séries
//   (`type=2`) dont une partie seulement des épisodes est vue
//   (`viewedLeafCount` / `leafCount`).
// - Historique (jeton du propriétaire, tous les comptes ; lot 26.2 : aussi
//   par page, pour l'onglet Historique, et noms des comptes par `/accounts`) :
//   `/status/sessions/history/all` trié du plus récent au plus ancien, lu par
//   pages jusqu'à la date de début ; l'historique ne porte pas la durée, lue
//   par lots sur `/library/metadata/<id,id,…>`. Le temps de visionnage est donc
//   une estimation : la durée de chaque titre vu.
// - Titres vus (« Vu », lot 30) : films et épisodes vus (`viewCount` > 0,
//   filtre `viewCount>>=0` côté Plex, vérifié ici), séries avec leurs
//   identifiants externes (`includeGuids`).
// Aucune méthode ne lève : une panne donne `null`.

import type { ProgressItem, PausedShow } from '@hubarr/shared';
import type { HttpClient, Query } from '../http';
import {
  VIEWED_MAX_ROWS,
  VIEWED_PAGE,
  clampPercent,
  episodeCode,
  int,
  addRecentlyViewed,
  isoFromUnix,
  type RecentlyViewed,
  rows,
  safeGet,
  text,
  type ViewedTitles,
} from './common';
import { container, externalIds, isPlexRatingKey, plexPoster } from './plex';

/** Éléments de « Reprendre » et « À suivre » gardés. */
export const PLEX_ON_DECK_LIMIT = 30;
/** Taille d'une page de l'historique. */
export const PLEX_HISTORY_PAGE = 500;
/** Lignes d'historique parcourues au plus. */
export const PLEX_HISTORY_MAX_ROWS = 5_000;
/** Éléments dont la durée est demandée en une requête. */
const METADATA_BATCH = 50;

export function plexProgressItem(item: Record<string, unknown>): ProgressItem | null {
  const id = text(item.ratingKey);
  const type = text(item.type);
  if (id === null || !isPlexRatingKey(id) || (type !== 'movie' && type !== 'episode')) return null;
  const duration = int(item.duration);
  const offset = int(item.viewOffset);
  const episode = type === 'episode';
  return {
    id,
    mediaType: type,
    title: text(item.title),
    seriesName: episode ? text(item.grandparentTitle) : null,
    seriesId: episode ? text(item.grandparentRatingKey) : null,
    episodeCode: episodeCode(type, item.parentIndex, item.index),
    year: text(item.year),
    poster: plexPoster(episode ? (text(item.grandparentRatingKey) ?? id) : id),
    progressPercent: offset > 0 && duration > 0 ? clampPercent((offset * 100) / duration) : null,
    lastViewedAt: isoFromUnix(item.lastViewedAt),
  };
}

/** `/library/onDeck` : éléments commencés d'un côté, prochains épisodes de l'autre. */
export function splitOnDeck(data: unknown): { resume: ProgressItem[]; nextUp: ProgressItem[] } {
  const resume: ProgressItem[] = [];
  const nextUp: ProgressItem[] = [];
  for (const row of rows(container(data).Metadata)) {
    const item = plexProgressItem(row);
    if (item === null) continue;
    (item.progressPercent === null ? nextUp : resume).push(item);
  }
  return { resume, nextUp };
}

/** Séries dont une partie seulement des épisodes est vue. */
export function plexUnfinishedShows(data: unknown): PausedShow[] {
  return rows(container(data).Metadata).flatMap((show): PausedShow[] => {
    const id = text(show.ratingKey);
    const total = int(show.leafCount);
    const viewed = int(show.viewedLeafCount);
    if (id === null || !isPlexRatingKey(id) || viewed <= 0 || viewed >= total) return [];
    return [
      {
        id,
        title: text(show.title),
        poster: plexPoster(id),
        remaining: total - viewed,
        percent: clampPercent((viewed * 100) / total),
        lastViewedAt: isoFromUnix(show.lastViewedAt),
      },
    ];
  });
}

/** Plus récentes d'abord, sans date en dernier, puis par titre. */
export function byLastViewed<T extends { lastViewedAt: string | null; title: string | null }>(
  a: T,
  b: T,
): number {
  if (a.lastViewedAt !== b.lastViewedAt) {
    if (a.lastViewedAt === null) return 1;
    if (b.lastViewedAt === null) return -1;
    return b.lastViewedAt.localeCompare(a.lastViewedAt);
  }
  return (a.title ?? '').localeCompare(b.title ?? '');
}

/** Lecture de l'historique : compte, élément, date (secondes) et ce qui a été vu. */
export interface PlexHistoryRow {
  /** `accountID` du serveur : 1 pour le propriétaire, sinon l'identifiant plex.tv. */
  accountId: string;
  ratingKey: string | null;
  viewedAt: number;
  /** Entrée de l'historique (`historyKey`), `null` si absente. */
  historyKey: string | null;
  /** `movie`, `episode`, ou autre type (musique…). */
  mediaType: string | null;
  title: string | null;
  seriesName: string | null;
  /** Série d'un épisode (`grandparentKey`). */
  seriesKey: string | null;
  episodeCode: string | null;
}

/** `/library/metadata/123` → `123`. */
function metadataKey(value: unknown): string | null {
  const match = /^\/library\/metadata\/(\d{1,12})$/.exec(text(value) ?? '');
  return match?.[1] ?? null;
}

export function plexHistoryRows(data: unknown): PlexHistoryRow[] {
  return rows(container(data).Metadata).flatMap((row) => {
    const accountId = text(row.accountID);
    const viewedAt = int(row.viewedAt);
    if (accountId === null || viewedAt <= 0) return [];
    const key = text(row.ratingKey);
    const mediaType = text(row.type);
    const episode = mediaType === 'episode';
    return [
      {
        accountId,
        ratingKey: key !== null && isPlexRatingKey(key) ? key : null,
        viewedAt,
        historyKey: text(row.historyKey),
        mediaType,
        title: text(row.title),
        seriesName: episode ? text(row.grandparentTitle) : null,
        seriesKey: episode ? metadataKey(row.grandparentKey) : null,
        episodeCode: episodeCode(mediaType, row.parentIndex, row.index),
      },
    ];
  });
}

/** Noms des comptes du serveur (`/accounts`) : identifiant → nom. */
export function plexAccountNames(data: unknown): Map<string, string> {
  const out = new Map<string, string>();
  for (const row of rows(container(data).Account)) {
    const id = text(row.id);
    const name = text(row.name);
    if (id !== null && name !== null && id !== '0') out.set(id, name);
  }
  return out;
}

export class PlexProgressClient {
  constructor(private readonly http: HttpClient | null) {}

  /** « Reprendre » et « À suivre » de l'utilisateur du jeton ; `null` en cas de panne. */
  async onDeck(): Promise<{ resume: ProgressItem[]; nextUp: ProgressItem[] } | null> {
    const response = await safeGet(this.http, '/library/onDeck', {
      'X-Plex-Container-Start': 0,
      'X-Plex-Container-Size': PLEX_ON_DECK_LIMIT,
    });
    return response?.ok ? splitOnDeck(response.data) : null;
  }

  /** Séries commencées non finies, toutes bibliothèques de séries confondues. */
  async unfinishedShows(): Promise<PausedShow[] | null> {
    const sections = await safeGet(this.http, '/library/sections');
    if (!sections?.ok) return null;
    const keys = rows(container(sections.data).Directory).flatMap((dir) => {
      const key = text(dir.key);
      return key !== null && /^\d+$/.test(key) && text(dir.type) === 'show' ? [key] : [];
    });
    const pages = await Promise.all(
      keys.map((key) => safeGet(this.http, `/library/sections/${key}/all`, { type: 2 })),
    );
    if (pages.some((page) => !page?.ok)) return null;
    return pages
      .flatMap((page) => (page?.ok ? plexUnfinishedShows(page.data) : []))
      .sort(byLastViewed);
  }

  /**
   * Historique depuis `sinceUnix` (secondes), au plus `PLEX_HISTORY_MAX_ROWS`
   * lignes ; `truncated` si l'historique continue au-delà.
   */
  async history(sinceUnix: number): Promise<{ rows: PlexHistoryRow[]; truncated: boolean } | null> {
    const out: PlexHistoryRow[] = [];
    for (let start = 0; start < PLEX_HISTORY_MAX_ROWS; start += PLEX_HISTORY_PAGE) {
      const response = await safeGet(this.http, '/status/sessions/history/all', {
        sort: 'viewedAt:desc',
        'X-Plex-Container-Start': start,
        'X-Plex-Container-Size': PLEX_HISTORY_PAGE,
      });
      if (!response?.ok) return null;
      const page = plexHistoryRows(response.data);
      for (const row of page) {
        if (row.viewedAt < sinceUnix) return { rows: out, truncated: false };
        out.push(row);
      }
      if (rows(container(response.data).Metadata).length < PLEX_HISTORY_PAGE) {
        return { rows: out, truncated: false };
      }
    }
    return { rows: out, truncated: true };
  }

  /**
   * Une page de l'historique, la plus récente d'abord (`accountId` : un seul
   * compte) ; `null` en cas de panne.
   */
  async historyPage(
    start: number,
    size: number,
    accountId?: string,
  ): Promise<PlexHistoryRow[] | null> {
    const response = await safeGet(this.http, '/status/sessions/history/all', {
      sort: 'viewedAt:desc',
      'X-Plex-Container-Start': start,
      'X-Plex-Container-Size': size,
      ...(accountId === undefined ? {} : { accountID: accountId }),
    });
    return response?.ok ? plexHistoryRows(response.data) : null;
  }

  /** Noms des comptes du serveur ; `null` en cas de panne. */
  async accountNames(): Promise<Map<string, string> | null> {
    const response = await safeGet(this.http, '/accounts');
    return response?.ok ? plexAccountNames(response.data) : null;
  }

  /** Durée (ms) des éléments encore présents sur le serveur. */
  async durations(keys: readonly string[]): Promise<Map<string, number>> {
    const out = new Map<string, number>();
    const valid = [...new Set(keys)].filter(isPlexRatingKey);
    for (let i = 0; i < valid.length; i += METADATA_BATCH) {
      const batch = valid.slice(i, i + METADATA_BATCH);
      const response = await safeGet(this.http, `/library/metadata/${batch.join(',')}`);
      if (!response?.ok) continue;
      for (const item of rows(container(response.data).Metadata)) {
        const key = text(item.ratingKey);
        const duration = int(item.duration);
        if (key !== null && duration > 0) out.set(key, duration);
      }
    }
    return out;
  }

  /**
   * État « vu » des films, séries et saisons pour l'utilisateur du jeton,
   * toutes bibliothèques confondues ; `null` si une lecture échoue (un état
   * partiel ferait passer des titres vus pour jamais regardés).
   */
  async watchState(): Promise<PlexWatchState | null> {
    const sections = await safeGet(this.http, '/library/sections');
    if (!sections?.ok) return null;
    const out: PlexWatchState = { titles: [], seasons: [] };
    for (const dir of rows(container(sections.data).Directory)) {
      const key = text(dir.key);
      const type = text(dir.type);
      if (key === null || !/^\d+$/.test(key) || (type !== 'movie' && type !== 'show')) continue;
      const path = `/library/sections/${key}/all`;
      const titles = await safeGet(this.http, path, {
        type: type === 'movie' ? 1 : 2,
        includeGuids: 1,
      });
      if (!titles?.ok) return null;
      out.titles.push(...plexWatchTitles(type, titles.data));
      if (type !== 'show') continue;
      const seasons = await safeGet(this.http, path, { type: 3 });
      if (!seasons?.ok) return null;
      out.seasons.push(...plexWatchSeasons(seasons.data));
    }
    return out;
  }

  /** Éléments d'une bibliothèque, lus par pages ; `null` si une page échoue. */
  async #sectionRows(key: string, query: Query): Promise<Record<string, unknown>[] | null> {
    const out: Record<string, unknown>[] = [];
    for (let start = 0; start < VIEWED_MAX_ROWS; start += VIEWED_PAGE) {
      const response = await safeGet(this.http, `/library/sections/${key}/all`, {
        ...query,
        'X-Plex-Container-Start': start,
        'X-Plex-Container-Size': VIEWED_PAGE,
      });
      if (!response?.ok) return null;
      const page = rows(container(response.data).Metadata);
      out.push(...page);
      if (page.length < VIEWED_PAGE) break;
    }
    return out;
  }

  /**
   * Films et épisodes vus par l'utilisateur du jeton, toutes bibliothèques
   * confondues ; `null` si une lecture échoue.
   */
  async viewed(): Promise<ViewedTitles | null> {
    const sections = await safeGet(this.http, '/library/sections');
    if (!sections?.ok) return null;
    const out: ViewedTitles = { movies: [], episodes: [], recent: [] };
    const recent = new Map<string, RecentlyViewed>();
    const seen = { 'viewCount>>': 0 };
    for (const dir of rows(container(sections.data).Directory)) {
      const key = text(dir.key);
      const type = text(dir.type);
      if (key === null || !/^\d+$/.test(key)) continue;
      if (type === 'movie') {
        const movies = await this.#sectionRows(key, { type: 1, includeGuids: 1, ...seen });
        if (movies === null) return null;
        for (const movie of movies) {
          const ids = externalIds(movie);
          if (int(movie.viewCount) <= 0 || ids.length === 0) continue;
          out.movies.push(ids);
          addRecentlyViewed(recent, 'movie', ids, isoFromUnix(movie.lastViewedAt));
        }
      } else if (type === 'show') {
        const [shows, episodes] = await Promise.all([
          this.#sectionRows(key, { type: 2, includeGuids: 1 }),
          this.#sectionRows(key, { type: 4, ...seen }),
        ]);
        if (shows === null || episodes === null) return null;
        const showIds = new Map<string, string[]>();
        for (const show of shows) {
          const id = text(show.ratingKey);
          if (id !== null) showIds.set(id, externalIds(show));
        }
        for (const episode of episodes) {
          const ids = showIds.get(text(episode.grandparentRatingKey) ?? '');
          if (int(episode.viewCount) <= 0 || ids === undefined || ids.length === 0) continue;
          if (typeof episode.parentIndex !== 'number' || typeof episode.index !== 'number')
            continue;
          out.episodes.push({ showIds: ids, season: episode.parentIndex, episode: episode.index });
          addRecentlyViewed(recent, 'show', ids, isoFromUnix(episode.lastViewedAt));
        }
      }
    }
    out.recent = [...recent.values()];
    return out;
  }

  /** Comptes du serveur (`/accounts`) : identifiant local → nom. */
  async accounts(): Promise<Map<string, string> | null> {
    const response = await safeGet(this.http, '/accounts');
    if (!response?.ok) return null;
    const out = new Map<string, string>();
    for (const account of rows(container(response.data).Account)) {
      const id = text(account.id);
      const name = text(account.name);
      if (id !== null && name !== null) out.set(id, name);
    }
    return out;
  }
}

// ── État « vu » des bibliothèques (suggestions de nettoyage, lot 15) ─────────

/** Film ou série vu par l'utilisateur du jeton. */
export interface PlexWatchTitle {
  kind: 'movie' | 'show';
  ratingKey: string;
  /** Identifiants externes (`tmdb://603`, `tvdb://…`, `imdb://…`). */
  ids: string[];
  /** Dernière lecture (secondes), `null` si jamais. */
  lastViewedAt: number | null;
  /** Film vu en entier au moins une fois (séries : voir les saisons). */
  viewed: boolean;
  /** Épisodes vus (séries). */
  viewedLeafCount: number;
}

/** Saison d'une série, pour l'utilisateur du jeton. */
export interface PlexWatchSeason {
  showKey: string;
  season: number;
  lastViewedAt: number | null;
  viewedLeafCount: number;
  leafCount: number;
}

export interface PlexWatchState {
  titles: PlexWatchTitle[];
  seasons: PlexWatchSeason[];
}

const lastViewed = (item: Record<string, unknown>): number | null => {
  const at = int(item.lastViewedAt);
  return at > 0 ? at : null;
};

/** Films (`type=1`) ou séries (`type=2`) d'une bibliothèque. */
export function plexWatchTitles(kind: 'movie' | 'show', data: unknown): PlexWatchTitle[] {
  return rows(container(data).Metadata).flatMap((item) => {
    const ratingKey = text(item.ratingKey);
    if (ratingKey === null || !isPlexRatingKey(ratingKey)) return [];
    return [
      {
        kind,
        ratingKey,
        ids: externalIds(item),
        lastViewedAt: lastViewed(item),
        viewed: kind === 'movie' && int(item.viewCount) > 0,
        viewedLeafCount: int(item.viewedLeafCount),
      },
    ];
  });
}

/** Saisons (`type=3`) d'une bibliothèque de séries. */
export function plexWatchSeasons(data: unknown): PlexWatchSeason[] {
  return rows(container(data).Metadata).flatMap((item) => {
    const showKey = text(item.parentRatingKey);
    const index = item.index;
    if (showKey === null || !isPlexRatingKey(showKey) || typeof index !== 'number') return [];
    return [
      {
        showKey,
        season: index,
        lastViewedAt: lastViewed(item),
        viewedLeafCount: int(item.viewedLeafCount),
        leafCount: int(item.leafCount),
      },
    ];
  });
}
