// SPDX-License-Identifier: AGPL-3.0-or-later
// Suivi de lecture d'Emby (lot 8.2). La clé d'API lit l'état de n'importe
// quel utilisateur (`/Users/<id>/…`, `UserId=`) :
// - « Reprendre » : `/Users/<id>/Items/Resume` ;
// - « À suivre » : `/Shows/NextUp` ;
// - séries commencées non finies : séries pas entièrement vues dont une part
//   est vue (`UserData.PlayedPercentage`, épisodes restants `UnplayedItemCount`).
// Emby n'a pas d'historique des lectures sans greffon : pas de totaux sur
// 30 jours. Titres vus (« Vu », lot 30) : films et épisodes `IsPlayed`, séries
// avec leurs identifiants externes (`ProviderIds`). Aucune méthode ne lève :
// une panne donne `null`.
// Jellyfin (lot 28) : mêmes réponses, chemins sans `/Users/<id>` (10.9+ :
// `/UserItems/Resume`, `/Items?userId=`), voir `JellyfinProgressClient`.

import type { ProgressItem, PausedShow } from '@hubarr/shared';
import type { HttpClient, Query } from '../http';
import {
  addRecentlyViewed,
  VIEWED_MAX_ROWS,
  VIEWED_PAGE,
  clampPercent,
  float,
  int,
  isNumeric,
  isoFromText,
  record,
  rows,
  safeGet,
  text,
  type RecentlyViewed,
  type ViewedTitles,
} from './common';
import { embyPoster, isEmbyItemId, type EmbyFlavor } from './emby';
import { byLastViewed } from './plex-progress';

/** Éléments de « Reprendre » et « À suivre » gardés. */
export const EMBY_PROGRESS_LIMIT = 30;
/** Séries lues au plus pour la vue globale. */
const EMBY_SERIES_LIMIT = 500;

/** Identifiant d'utilisateur Emby (32 caractères hexadécimaux). */
export function isEmbyUserId(id: string): boolean {
  return /^[0-9a-fA-F]{32}$/.test(id);
}

/** `S01E02` d'un épisode Emby. */
function embyEpisodeCode(item: Record<string, unknown>): string | null {
  if (!isNumeric(item.IndexNumber)) return null;
  const ep = `E${String(int(item.IndexNumber)).padStart(2, '0')}`;
  return isNumeric(item.ParentIndexNumber)
    ? `S${String(int(item.ParentIndexNumber)).padStart(2, '0')}${ep}`
    : ep;
}

export function embyProgressItem(
  item: Record<string, unknown>,
  flavor: EmbyFlavor = 'emby',
): ProgressItem | null {
  const id = text(item.Id);
  const type = text(item.Type);
  if (id === null || !isEmbyItemId(id) || (type !== 'Movie' && type !== 'Episode')) return null;
  const episode = type === 'Episode';
  const data = record(item.UserData);
  const runtime = int(item.RunTimeTicks);
  const position = int(data.PlaybackPositionTicks);
  const percent = isNumeric(data.PlayedPercentage)
    ? float(data.PlayedPercentage)
    : runtime > 0
      ? (position * 100) / runtime
      : 0;
  return {
    id,
    mediaType: episode ? 'episode' : 'movie',
    title: text(item.Name),
    seriesName: episode ? text(item.SeriesName) : null,
    seriesId: episode ? text(item.SeriesId) : null,
    episodeCode: episode ? embyEpisodeCode(item) : null,
    year: text(item.ProductionYear),
    poster: embyPoster(episode ? (text(item.SeriesId) ?? id) : id, flavor),
    progressPercent: position > 0 && percent > 0 ? clampPercent(percent) : null,
    lastViewedAt: text(data.LastPlayedDate),
  };
}

export function embyProgressItems(data: unknown, flavor: EmbyFlavor = 'emby'): ProgressItem[] {
  return rows(record(data).Items).flatMap((item) => embyProgressItem(item, flavor) ?? []);
}

/** Séries dont une part seulement est vue. */
export function embyUnfinishedShows(data: unknown, flavor: EmbyFlavor = 'emby'): PausedShow[] {
  return rows(record(data).Items)
    .flatMap((series): PausedShow[] => {
      const id = text(series.Id);
      const user = record(series.UserData);
      const percent = float(user.PlayedPercentage);
      const remaining = int(user.UnplayedItemCount);
      if (id === null || !isEmbyItemId(id) || user.Played === true) return [];
      if (percent <= 0 || percent >= 100 || remaining <= 0) return [];
      return [
        {
          id,
          title: text(series.Name),
          poster: embyPoster(id, flavor),
          remaining,
          percent: clampPercent(percent),
          lastViewedAt: text(user.LastPlayedDate),
        },
      ];
    })
    .sort(byLastViewed);
}

/** Identifiants externes d'un élément (`ProviderIds`), au format `tmdb://603`. */
export function embyProviderIds(item: Record<string, unknown>): string[] {
  const out: string[] = [];
  for (const [name, value] of Object.entries(record(item.ProviderIds))) {
    const scheme = name.toLowerCase();
    const id = text(value);
    if (id !== null && (scheme === 'tmdb' || scheme === 'tvdb' || scheme === 'imdb')) {
      out.push(`${scheme}://${id.toLowerCase()}`);
    }
  }
  return out;
}

/** Titres vus à partir des films, épisodes et séries lus. */
export function embyViewed(
  movies: readonly Record<string, unknown>[],
  episodes: readonly Record<string, unknown>[],
  series: readonly Record<string, unknown>[],
): ViewedTitles {
  const showIds = new Map<string, string[]>();
  for (const show of series) {
    const id = text(show.Id);
    if (id !== null) showIds.set(id, embyProviderIds(show));
  }
  const played = (item: Record<string, unknown>) => record(item.UserData).Played !== false;
  const playedAt = (item: Record<string, unknown>) =>
    isoFromText(record(item.UserData).LastPlayedDate);
  const recent = new Map<string, RecentlyViewed>();
  const movieIds = movies.flatMap((movie) => {
    const ids = embyProviderIds(movie);
    if (!played(movie) || ids.length === 0) return [];
    addRecentlyViewed(recent, 'movie', ids, playedAt(movie));
    return [ids];
  });
  const episodeRows = episodes.flatMap((episode) => {
    const ids = showIds.get(text(episode.SeriesId) ?? '');
    if (!played(episode) || ids === undefined || ids.length === 0) return [];
    if (!isNumeric(episode.ParentIndexNumber) || !isNumeric(episode.IndexNumber)) return [];
    addRecentlyViewed(recent, 'show', ids, playedAt(episode));
    return [
      {
        showIds: ids,
        season: int(episode.ParentIndexNumber),
        episode: int(episode.IndexNumber),
      },
    ];
  });
  return { movies: movieIds, episodes: episodeRows, recent: [...recent.values()] };
}

export interface EmbyUser {
  id: string;
  name: string;
  /** Dernière activité du compte (ISO 8601), `null` si inconnue. */
  lastActivityAt: string | null;
  /** Administrateur du serveur (import des comptes, lot 29). */
  admin: boolean;
}

/** Utilisateurs actifs (comptes désactivés écartés). */
export function embyUsers(data: unknown): EmbyUser[] {
  return rows(data)
    .flatMap((user) => {
      const id = text(user.Id);
      const name = text(user.Name);
      if (id === null || !isEmbyUserId(id) || name === null) return [];
      const policy = record(user.Policy);
      if (policy.IsDisabled === true) return [];
      return [
        {
          id: id.toLowerCase(),
          name,
          lastActivityAt: text(user.LastActivityDate),
          admin: policy.IsAdministrator === true,
        },
      ];
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

const ITEM_FIELDS = 'ProductionYear,UserData';

/** Chemin et paramètres d'une lecture propre à un utilisateur. */
export interface UserScopedRequest {
  path: string;
  query: Query;
}

export class EmbyProgressClient {
  constructor(
    private readonly http: HttpClient | null,
    protected readonly flavor: EmbyFlavor = 'emby',
  ) {}

  /** « Reprendre » d'un utilisateur (Emby : `/Users/<id>/Items/Resume`). */
  protected resumeRequest(userId: string): UserScopedRequest {
    return { path: `/Users/${userId}/Items/Resume`, query: {} };
  }

  /** Éléments d'un utilisateur (Emby : `/Users/<id>/Items`). */
  protected itemsRequest(userId: string): UserScopedRequest {
    return { path: `/Users/${userId}/Items`, query: {} };
  }

  async users(): Promise<EmbyUser[] | null> {
    const response = await safeGet(this.http, '/Users');
    return response?.ok ? embyUsers(response.data) : null;
  }

  async resume(userId: string): Promise<ProgressItem[] | null> {
    if (!isEmbyUserId(userId)) return null;
    const request = this.resumeRequest(userId);
    const response = await safeGet(this.http, request.path, {
      ...request.query,
      Recursive: 'true',
      MediaTypes: 'Video',
      IncludeItemTypes: 'Movie,Episode',
      Fields: ITEM_FIELDS,
      Limit: EMBY_PROGRESS_LIMIT,
    });
    // Un élément de « Reprendre » sans position reste un élément commencé.
    return response?.ok
      ? embyProgressItems(response.data, this.flavor).map((item) => ({
          ...item,
          progressPercent: item.progressPercent ?? 0,
        }))
      : null;
  }

  async nextUp(userId: string): Promise<ProgressItem[] | null> {
    if (!isEmbyUserId(userId)) return null;
    const response = await safeGet(this.http, '/Shows/NextUp', {
      UserId: userId,
      Fields: ITEM_FIELDS,
      Limit: EMBY_PROGRESS_LIMIT,
    });
    return response?.ok ? embyProgressItems(response.data, this.flavor) : null;
  }

  async unfinishedShows(userId: string): Promise<PausedShow[] | null> {
    if (!isEmbyUserId(userId)) return null;
    const request = this.itemsRequest(userId);
    const response = await safeGet(this.http, request.path, {
      ...request.query,
      IncludeItemTypes: 'Series',
      Recursive: 'true',
      IsPlayed: 'false',
      Fields: 'UserData',
      SortBy: 'DatePlayed',
      SortOrder: 'Descending',
      Limit: EMBY_SERIES_LIMIT,
    });
    return response?.ok ? embyUnfinishedShows(response.data, this.flavor) : null;
  }

  /** Éléments d'un utilisateur, lus par pages ; `null` si une page échoue. */
  private async userItems(userId: string, query: Query): Promise<Record<string, unknown>[] | null> {
    const request = this.itemsRequest(userId);
    const out: Record<string, unknown>[] = [];
    for (let start = 0; start < VIEWED_MAX_ROWS; start += VIEWED_PAGE) {
      const response = await safeGet(this.http, request.path, {
        ...request.query,
        ...query,
        Recursive: 'true',
        StartIndex: start,
        Limit: VIEWED_PAGE,
      });
      if (!response?.ok) return null;
      const page = rows(record(response.data).Items);
      out.push(...page);
      const total = int(record(response.data).TotalRecordCount);
      if (page.length < VIEWED_PAGE || (total > 0 && out.length >= total)) break;
    }
    return out;
  }

  /** Films et épisodes vus par un utilisateur ; `null` si une lecture échoue. */
  async viewed(userId: string): Promise<ViewedTitles | null> {
    if (!isEmbyUserId(userId)) return null;
    const fields = 'ProviderIds,UserData';
    const [movies, episodes, series] = await Promise.all([
      this.userItems(userId, { IncludeItemTypes: 'Movie', IsPlayed: 'true', Fields: fields }),
      this.userItems(userId, { IncludeItemTypes: 'Episode', IsPlayed: 'true', Fields: 'UserData' }),
      this.userItems(userId, { IncludeItemTypes: 'Series', Fields: 'ProviderIds' }),
    ]);
    if (movies === null || episodes === null || series === null) return null;
    return embyViewed(movies, episodes, series);
  }
}
