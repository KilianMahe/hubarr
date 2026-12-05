// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Musique (Lidarr, lot 35) : critères de la bibliothèque dans l'URL, états
// des artistes et des albums, durées, regroupement des albums, URL des images
// (relatives), routes et entrée du tiroir.

import type { BootstrapServices, MusicAlbum, MusicArtist } from '@hubarr/shared';
import { describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { buildDrawerSections } from '../src/app/drawer';
import { routes } from '../src/app/router';
import { resolveServiceAccess } from '../src/app/router/guards';
import { serviceIndexLocation } from '../src/app/services';
import { musicImageUrl } from '../src/features/music/music-api';
import {
  albumState,
  artistState,
  formatTrackDuration,
  groupAlbums,
  musicApiParams,
  musicQueryOf,
  musicRouteQuery,
  yearOf,
} from '../src/features/music/music';

function artist(overrides: Partial<MusicArtist> = {}): MusicArtist {
  return {
    id: 1,
    name: 'Les Phares',
    sortName: 'phares',
    disambiguation: null,
    artistType: 'Group',
    status: 'continuing',
    monitored: true,
    overview: null,
    genres: [],
    path: '/music/Les Phares',
    qualityProfileId: 1,
    metadataProfileId: 1,
    foreignArtistId: 'mb-1',
    added: null,
    poster: 'poster.jpg',
    fanart: null,
    albumCount: 2,
    trackFileCount: 10,
    trackCount: 10,
    totalTrackCount: 10,
    sizeOnDisk: 0,
    nextAlbum: null,
    lastAlbum: null,
    links: [],
    ...overrides,
  };
}

function album(overrides: Partial<MusicAlbum> = {}): MusicAlbum {
  return {
    id: 11,
    artistId: 1,
    artistName: 'Les Phares',
    title: 'Marée',
    disambiguation: null,
    albumType: 'Album',
    secondaryTypes: [],
    releaseDate: '2024-03-01T00:00:00Z',
    monitored: true,
    overview: null,
    genres: [],
    cover: 'cover.jpg',
    duration: 0,
    trackCount: 8,
    trackFileCount: 8,
    totalTrackCount: 8,
    sizeOnDisk: 0,
    foreignAlbumId: null,
    ...overrides,
  };
}

describe('critères de la bibliothèque', () => {
  it('lit l’URL de façon tolérante et n’y écrit que l’écart au défaut', () => {
    const query = musicQueryOf({ search: ' phares ', filter: 'missing', sort: 'nope', page: '3' });
    expect(query).toEqual({ search: 'phares', filter: 'missing', sort: 'name', page: 3 });
    expect(musicQueryOf({ filter: 'bogus', page: '-2' })).toMatchObject({ filter: 'all', page: 1 });
    expect(musicRouteQuery(query)).toEqual({ search: 'phares', filter: 'missing', page: '3' });
    expect(musicRouteQuery({ search: '', filter: 'all', sort: 'name', page: 1 })).toEqual({});
  });

  it('paramètres de l’API : ordre par défaut du tri', () => {
    const params = musicApiParams({ search: '', filter: 'all', sort: 'size', page: 2 });
    expect(params.get('order')).toBe('desc');
    expect(params.get('page')).toBe('2');
    expect(musicApiParams({ search: '', filter: 'all', sort: 'name', page: 1 }).get('order')).toBe(
      'asc',
    );
  });
});

describe('états', () => {
  it('artiste : non suivi, sans pistes, complet, partiel, manquant', () => {
    expect(artistState(artist({ monitored: false }))).toBe('unmonitored');
    expect(artistState(artist({ trackCount: 0, trackFileCount: 0 }))).toBe('empty');
    expect(artistState(artist())).toBe('complete');
    expect(artistState(artist({ trackFileCount: 4 }))).toBe('partial');
    expect(artistState(artist({ trackFileCount: 0 }))).toBe('missing');
  });

  it('album : une sortie à venir prime sur le reste', () => {
    const now = Date.parse('2026-12-01T00:00:00Z');
    expect(albumState(album({ releaseDate: '2027-01-10T00:00:00Z' }), now)).toBe('upcoming');
    expect(albumState(album({ monitored: false }), now)).toBe('unmonitored');
    expect(albumState(album({ trackFileCount: 3 }), now)).toBe('partial');
    expect(albumState(album({ releaseDate: null, trackFileCount: 0 }), now)).toBe('missing');
  });
});

describe('affichage', () => {
  it('durées et années', () => {
    expect(formatTrackDuration(187_000)).toBe('3:07');
    expect(formatTrackDuration(3_765_000)).toBe('1:02:45');
    expect(formatTrackDuration(-5)).toBe('0:00');
    expect(yearOf('2024-03-01T00:00:00Z')).toBe('2024');
    expect(yearOf(null)).toBeNull();
  });

  it('albums groupés : Album, EP, Single, puis les autres types', () => {
    const groups = groupAlbums([
      album({ id: 1, albumType: 'Single' }),
      album({ id: 2, albumType: 'Album' }),
      album({ id: 3, albumType: 'Mixtape' }),
      album({ id: 4, albumType: 'EP' }),
      album({ id: 5, albumType: 'Album' }),
    ]);
    expect(groups.map((group) => [group.type, group.albums.map((a) => a.id)])).toEqual([
      ['Album', [2, 5]],
      ['EP', [4]],
      ['Single', [1]],
      ['Mixtape', [3]],
    ]);
  });

  it('images : URL relative du proxy, variante réduite', () => {
    expect(musicImageUrl('ma musique', 'album', 11, 'cover.jpg', 250)).toBe(
      'api/medias/ma%20musique/musique/images/album/11/cover-250.jpg',
    );
    expect(musicImageUrl('musique', 'artist', 1, 'poster.png')).toBe(
      'api/medias/musique/musique/images/artist/1/poster.png',
    );
    expect(musicImageUrl('musique', 'artist', 1, null)).toBeNull();
  });
});

function servicesWithLidarr(): BootstrapServices {
  return {
    states: { lidarr: { configured: true, disabled: false } },
    instances: {
      radarr: [],
      sonarr: [],
      lidarr: [{ slug: 'musique', name: 'Musique', enabled: true, isDefault: true }],
    },
    sidebar: {},
  };
}

describe('navigation', () => {
  const router = createRouter({ history: createMemoryHistory(), routes });

  it('routes de l’instance : bibliothèque, fiches, sorties, file d’attente', () => {
    expect(router.resolve('/medias/musique/musique').name).toBe('lidarr');
    expect(router.resolve('/medias/musique/musique/12').name).toBe('lidarr-artist');
    expect(router.resolve('/medias/musique/musique/albums/12').name).toBe('lidarr-album');
    expect(router.resolve('/medias/musique/musique/sorties').name).toBe('lidarr-releases');
    expect(router.resolve('/medias/musique/musique/file-attente').name).toBe('lidarr-queue');
  });

  it('tiroir : entrée « Musique » vers l’instance par défaut ; garde de l’instance', () => {
    const services = servicesWithLidarr();
    const music = buildDrawerSections(services)
      .flatMap((section) => section.items)
      .find((item) => item.key === 'lidarr');
    expect(music).toMatchObject({
      labelKey: 'sidebar.nav.music',
      to: { name: 'lidarr', params: { slug: 'musique' } },
    });
    expect(serviceIndexLocation(services, 'lidarr')).toEqual({
      name: 'lidarr',
      params: { slug: 'musique' },
    });
    const access = { isAdmin: true, services };
    expect(resolveServiceAccess(router.resolve('/medias/musique/musique'), access)).toBe(true);
    expect(resolveServiceAccess(router.resolve('/medias/nope/musique'), access)).toMatchObject({
      to: { name: 'not-found' },
    });
  });
});
