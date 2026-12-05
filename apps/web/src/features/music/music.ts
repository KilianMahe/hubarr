// SPDX-License-Identifier: AGPL-3.0-or-later
// Logique de la page Musique (lot 35), sans Vue : critères de la bibliothèque
// lus et écrits dans l'URL, état d'un artiste ou d'un album (couleur et
// libellé), durées, regroupement des albums par type.

import {
  MUSIC_FILTERS,
  MUSIC_SORTS,
  defaultMusicOrder,
  type MusicAlbum,
  type MusicArtist,
  type MusicFilter,
  type MusicSort,
} from '@hubarr/shared';
import type { LocationQuery } from 'vue-router';

export interface MusicRouteQuery {
  search: string;
  filter: MusicFilter;
  sort: MusicSort;
  page: number;
}

const first = (value: LocationQuery[string] | undefined): string =>
  (Array.isArray(value) ? value[0] : value) ?? '';

/** Critères de la page lus dans l'URL (valeur inconnue → défaut). */
export function musicQueryOf(query: LocationQuery): MusicRouteQuery {
  const filter = first(query.filter);
  const sort = first(query.sort);
  const page = Number.parseInt(first(query.page), 10);
  return {
    search: first(query.search).trim(),
    filter: (MUSIC_FILTERS as readonly string[]).includes(filter) ? (filter as MusicFilter) : 'all',
    sort: (MUSIC_SORTS as readonly string[]).includes(sort) ? (sort as MusicSort) : 'name',
    page: Number.isFinite(page) && page > 0 ? page : 1,
  };
}

/** Requête de l'URL : seules les valeurs différentes du défaut y figurent. */
export function musicRouteQuery(query: MusicRouteQuery): Record<string, string> {
  return {
    ...(query.search === '' ? {} : { search: query.search }),
    ...(query.filter === 'all' ? {} : { filter: query.filter }),
    ...(query.sort === 'name' ? {} : { sort: query.sort }),
    ...(query.page > 1 ? { page: String(query.page) } : {}),
  };
}

/** Paramètres de l'API (ordre par défaut du tri). */
export function musicApiParams(query: MusicRouteQuery): URLSearchParams {
  return new URLSearchParams({
    search: query.search,
    filter: query.filter,
    sort: query.sort,
    order: defaultMusicOrder(query.sort),
    page: String(query.page),
  });
}

export type MusicState = 'complete' | 'partial' | 'missing' | 'unmonitored' | 'upcoming' | 'empty';

/** Couleur de thème de chaque état (point d'état des cartes et des lignes). */
export const MUSIC_STATE_COLORS: Record<MusicState, string> = {
  complete: 'success',
  partial: 'warning',
  missing: 'error',
  unmonitored: 'muted',
  upcoming: 'secondary',
  empty: 'muted',
};

/** État d'un artiste d'après ses pistes et son suivi. */
export function artistState(artist: MusicArtist): MusicState {
  if (!artist.monitored) return 'unmonitored';
  if (artist.trackCount === 0) return 'empty';
  if (artist.trackFileCount >= artist.trackCount) return 'complete';
  return artist.trackFileCount === 0 ? 'missing' : 'partial';
}

/** État d'un album ; `now` : date du jour (ms) pour les sorties à venir. */
export function albumState(album: MusicAlbum, now: number): MusicState {
  const release = album.releaseDate === null ? Number.NaN : Date.parse(album.releaseDate);
  if (!Number.isNaN(release) && release > now) return 'upcoming';
  if (!album.monitored) return 'unmonitored';
  if (album.trackCount === 0) return 'empty';
  if (album.trackFileCount >= album.trackCount) return 'complete';
  return album.trackFileCount === 0 ? 'missing' : 'partial';
}

/** Durée lisible (`3:07`, `1:02:45`) d'une durée en millisecondes. */
export function formatTrackDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, '0');
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}`
    : `${minutes}:${seconds}`;
}

/** Année d'une date ISO, `null` sans date. */
export function yearOf(date: string | null): string | null {
  return date === null || date.length < 4 ? null : date.slice(0, 4);
}

/** Ordre d'affichage des types d'albums (fiche artiste). */
const ALBUM_TYPE_ORDER = ['Album', 'EP', 'Single', 'Broadcast', 'Other'];

/** Albums regroupés par type, dans l'ordre Album, EP, Single… (ordre interne gardé). */
export function groupAlbums(
  albums: readonly MusicAlbum[],
): { type: string; albums: MusicAlbum[] }[] {
  const groups = new Map<string, MusicAlbum[]>();
  for (const album of albums) {
    const type = album.albumType ?? 'Other';
    groups.set(type, [...(groups.get(type) ?? []), album]);
  }
  const rank = (type: string) => {
    const index = ALBUM_TYPE_ORDER.indexOf(type);
    return index === -1 ? ALBUM_TYPE_ORDER.length : index;
  };
  return [...groups.entries()]
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    .map(([type, list]) => ({ type, albums: list }));
}
