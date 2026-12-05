// SPDX-License-Identifier: AGPL-3.0-or-later
// Filtre, tri, pagination et statistiques de la bibliothèque d'artistes d'une
// instance Lidarr (page Musique, lot 35). Fonctions pures, testées seules.

import type { MusicArtist, MusicLibraryQuery, MusicLibraryStats } from '@hubarr/shared';

/** Texte comparable : minuscules, sans accents. */
function fold(value: string): string {
  return value.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Artiste suivi dont des pistes attendues manquent. */
export function hasMissingTracks(artist: MusicArtist): boolean {
  return artist.monitored && artist.trackFileCount < artist.trackCount;
}

function matches(artist: MusicArtist, query: MusicLibraryQuery): boolean {
  if (query.search !== '') {
    const needle = fold(query.search);
    const haystack = [artist.name, artist.disambiguation ?? '', ...artist.genres];
    if (!haystack.some((value) => fold(value).includes(needle))) return false;
  }
  switch (query.filter) {
    case 'monitored':
      return artist.monitored;
    case 'unmonitored':
      return !artist.monitored;
    case 'missing':
      return hasMissingTracks(artist);
    case 'complete':
      return artist.trackCount > 0 && artist.trackFileCount >= artist.trackCount;
    default:
      return true;
  }
}

function compare(a: MusicArtist, b: MusicArtist, query: MusicLibraryQuery): number {
  const byName = fold(a.sortName).localeCompare(fold(b.sortName));
  let result: number;
  switch (query.sort) {
    case 'added':
      result = (a.added ?? '').localeCompare(b.added ?? '');
      break;
    case 'size':
      result = a.sizeOnDisk - b.sizeOnDisk;
      break;
    case 'albums':
      result = a.albumCount - b.albumCount;
      break;
    case 'tracks':
      result = a.trackFileCount - b.trackFileCount;
      break;
    default:
      result = byName;
  }
  if (result === 0 && query.sort !== 'name') return byName;
  return query.order === 'asc' ? result : -result;
}

export function musicStats(artists: readonly MusicArtist[]): MusicLibraryStats {
  return {
    artists: artists.length,
    monitored: artists.filter((artist) => artist.monitored).length,
    albums: artists.reduce((sum, artist) => sum + artist.albumCount, 0),
    trackFiles: artists.reduce((sum, artist) => sum + artist.trackFileCount, 0),
    tracks: artists.reduce((sum, artist) => sum + artist.trackCount, 0),
    sizeOnDisk: artists.reduce((sum, artist) => sum + artist.sizeOnDisk, 0),
  };
}

export interface MusicLibraryPage {
  items: MusicArtist[];
  total: number;
  libraryTotal: number;
  page: number;
  perPage: number;
}

/** Page demandée de la bibliothèque filtrée et triée (page ramenée dans les bornes). */
export function applyMusicLibraryFilter(
  artists: readonly MusicArtist[],
  query: MusicLibraryQuery,
): MusicLibraryPage {
  const filtered = artists.filter((artist) => matches(artist, query));
  filtered.sort((a, b) => compare(a, b, query));
  const pages = Math.max(1, Math.ceil(filtered.length / query.perPage));
  const page = Math.min(query.page, pages);
  const start = (page - 1) * query.perPage;
  return {
    items: filtered.slice(start, start + query.perPage),
    total: filtered.length,
    libraryTotal: artists.length,
    page,
    perPage: query.perPage,
  };
}
