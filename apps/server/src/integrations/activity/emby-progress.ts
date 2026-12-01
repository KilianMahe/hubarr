// SPDX-License-Identifier: AGPL-3.0-or-later
// Suivi de lecture d'Emby (lot 8.2). La clé d'API lit l'état de n'importe
// quel utilisateur (`/Users/<id>/…`, `UserId=`) :
// - « Reprendre » : `/Users/<id>/Items/Resume` ;
// - « À suivre » : `/Shows/NextUp` ;
// - séries commencées non finies : séries pas entièrement vues dont une part
//   est vue (`UserData.PlayedPercentage`, épisodes restants `UnplayedItemCount`).
// Emby n'a pas d'historique des lectures sans greffon : pas de totaux sur
// 30 jours. Aucune méthode ne lève : une panne donne `null`.

import type { ProgressItem, PausedShow } from '@hubarr/shared';
import type { HttpClient } from '../http';
import { clampPercent, float, int, isNumeric, record, rows, safeGet, text } from './common';
import { embyPoster, isEmbyItemId } from './emby';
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

export function embyProgressItem(item: Record<string, unknown>): ProgressItem | null {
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
    poster: embyPoster(episode ? (text(item.SeriesId) ?? id) : id),
    progressPercent: position > 0 && percent > 0 ? clampPercent(percent) : null,
    lastViewedAt: text(data.LastPlayedDate),
  };
}

export function embyProgressItems(data: unknown): ProgressItem[] {
  return rows(record(data).Items).flatMap((item) => embyProgressItem(item) ?? []);
}

/** Séries dont une part seulement est vue. */
export function embyUnfinishedShows(data: unknown): PausedShow[] {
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
          poster: embyPoster(id),
          remaining,
          percent: clampPercent(percent),
          lastViewedAt: text(user.LastPlayedDate),
        },
      ];
    })
    .sort(byLastViewed);
}

export interface EmbyUser {
  id: string;
  name: string;
}

/** Utilisateurs actifs (comptes désactivés écartés). */
export function embyUsers(data: unknown): EmbyUser[] {
  return rows(data)
    .flatMap((user) => {
      const id = text(user.Id);
      const name = text(user.Name);
      if (id === null || !isEmbyUserId(id) || name === null) return [];
      if (record(user.Policy).IsDisabled === true) return [];
      return [{ id: id.toLowerCase(), name }];
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

const ITEM_FIELDS = 'ProductionYear,UserData';

export class EmbyProgressClient {
  constructor(private readonly http: HttpClient | null) {}

  async users(): Promise<EmbyUser[] | null> {
    const response = await safeGet(this.http, '/Users');
    return response?.ok ? embyUsers(response.data) : null;
  }

  async resume(userId: string): Promise<ProgressItem[] | null> {
    if (!isEmbyUserId(userId)) return null;
    const response = await safeGet(this.http, `/Users/${userId}/Items/Resume`, {
      Recursive: 'true',
      MediaTypes: 'Video',
      IncludeItemTypes: 'Movie,Episode',
      Fields: ITEM_FIELDS,
      Limit: EMBY_PROGRESS_LIMIT,
    });
    // Un élément de « Reprendre » sans position reste un élément commencé.
    return response?.ok
      ? embyProgressItems(response.data).map((item) => ({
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
    return response?.ok ? embyProgressItems(response.data) : null;
  }

  async unfinishedShows(userId: string): Promise<PausedShow[] | null> {
    if (!isEmbyUserId(userId)) return null;
    const response = await safeGet(this.http, `/Users/${userId}/Items`, {
      IncludeItemTypes: 'Series',
      Recursive: 'true',
      IsPlayed: 'false',
      Fields: 'UserData',
      SortBy: 'DatePlayed',
      SortOrder: 'Descending',
      Limit: EMBY_SERIES_LIMIT,
    });
    return response?.ok ? embyUnfinishedShows(response.data) : null;
  }
}
