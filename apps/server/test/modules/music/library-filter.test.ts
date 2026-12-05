// SPDX-License-Identifier: AGPL-3.0-or-later
// Filtre, tri et pagination de la bibliothèque d'artistes (lot 35).

import { parseMusicLibraryQuery, type MusicArtist } from '@hubarr/shared';
import { describe, expect, it } from 'vitest';
import {
  applyMusicLibraryFilter,
  hasMissingTracks,
  musicStats,
} from '../../../src/modules/music/library-filter';

function artist(id: number, overrides: Partial<MusicArtist> = {}): MusicArtist {
  return {
    id,
    name: `Artist ${id}`,
    sortName: `artist ${id}`,
    disambiguation: null,
    artistType: null,
    status: 'continuing',
    monitored: true,
    overview: null,
    genres: [],
    path: null,
    qualityProfileId: 1,
    metadataProfileId: 1,
    foreignArtistId: `mb-${id}`,
    added: `2024-0${id}-01T00:00:00Z`,
    poster: null,
    fanart: null,
    albumCount: id,
    trackFileCount: 10,
    trackCount: 10,
    totalTrackCount: 10,
    sizeOnDisk: id * 100,
    nextAlbum: null,
    lastAlbum: null,
    links: [],
    ...overrides,
  };
}

const query = (raw: Record<string, unknown> = {}) => parseMusicLibraryQuery(raw, 50);

describe('parseMusicLibraryQuery', () => {
  it('valeurs inconnues ramenées au défaut, ordre par défaut selon le tri', () => {
    expect(query({ filter: 'bidon', sort: 'bidon', page: '-3' })).toEqual({
      search: '',
      filter: 'all',
      sort: 'name',
      order: 'asc',
      page: 1,
      perPage: 50,
    });
    expect(query({ sort: 'size', perPage: '999' })).toMatchObject({ order: 'desc', perPage: 200 });
  });
});

describe('applyMusicLibraryFilter', () => {
  const library = [
    artist(1, { name: 'Björk', sortName: 'bjork', genres: ['Electronic'] }),
    artist(2, { name: 'Air', sortName: 'air', monitored: false }),
    artist(3, { name: 'Cure', sortName: 'cure', trackFileCount: 4 }),
  ];

  it('recherche sans accents, dans les genres', () => {
    expect(applyMusicLibraryFilter(library, query({ search: 'bjo' })).items).toHaveLength(1);
    expect(applyMusicLibraryFilter(library, query({ search: 'electro' })).items[0]?.id).toBe(1);
  });

  it('filtres suivis, manquants, complets', () => {
    const ids = (filter: string) =>
      applyMusicLibraryFilter(library, query({ filter })).items.map((item) => item.id);
    expect(ids('unmonitored')).toEqual([2]);
    expect(ids('missing')).toEqual([3]);
    expect(ids('complete')).toEqual([2, 1]);
  });

  it('tri par taille décroissante, page ramenée dans les bornes', () => {
    const page = applyMusicLibraryFilter(library, query({ sort: 'size', perPage: '2', page: '9' }));
    expect(page.page).toBe(2);
    expect(page.items.map((item) => item.id)).toEqual([1]);
  });

  it('statistiques et manquants', () => {
    expect(musicStats(library)).toMatchObject({ artists: 3, monitored: 2, albums: 6 });
    expect(library[2] !== undefined && hasMissingTracks(library[2])).toBe(true);
    expect(hasMissingTracks(artist(4, { monitored: false, trackFileCount: 0 }))).toBe(false);
  });
});
