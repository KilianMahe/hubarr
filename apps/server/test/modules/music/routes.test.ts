// SPDX-License-Identifier: AGPL-3.0-or-later
// Routes de la page Musique (`/api/medias/:slug/musique…`, lot 35) contre un
// Lidarr simulé (API v1) : bibliothèque (filtre, tri, pagination, cache et
// invalidation), fiches, suivi, commandes, ajout, file d'attente, sorties,
// images, droits (lecture, écriture) et CSRF.

import type {
  MusicAlbumDetail,
  MusicArtistDetail,
  MusicLibraryResponse,
  MusicLookupArtist,
  MusicOptions,
  MusicQueueResponse,
  MusicReleasesResponse,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { MockAgent } from 'undici';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../../src/app';
import { libraryKey } from '../../../src/cache';
import type { AppDatabase } from '../../../src/db/client';
import { createInstance, type InstanceRow } from '../../../src/modules/instances/instances';
import {
  TestBrowser,
  UNUSED_DATA_DIR,
  createTestDatabase,
  createUser,
  demoteUser,
} from '../../helpers';
import { EMAIL, PASSWORD, fakeRadarr as fakeArrServer, noDns } from '../movies/radarr-env';

type FakeLidarr = ReturnType<typeof fakeArrServer>;

function rawArtist(id: number, overrides: Record<string, unknown> = {}) {
  return {
    id,
    artistName: `Artist ${id}`,
    sortName: `artist ${id}`,
    foreignArtistId: `mb-${id}`,
    status: 'continuing',
    monitored: true,
    genres: [],
    images: [{ coverType: 'poster', url: `/MediaCover/${id}/poster.jpg?lastWrite=1` }],
    links: [{ name: 'musicbrainz', url: `https://musicbrainz.org/artist/mb-${id}` }],
    added: `2024-01-${String((id % 28) + 1).padStart(2, '0')}T00:00:00Z`,
    statistics: { albumCount: 2, trackFileCount: 10, trackCount: 10, sizeOnDisk: id * 1000 },
    ...overrides,
  };
}

function rawAlbum(id: number, overrides: Record<string, unknown> = {}) {
  return {
    id,
    artistId: 1,
    title: `Album ${id}`,
    albumType: 'Album',
    secondaryTypes: [],
    releaseDate: '2024-05-01T00:00:00Z',
    monitored: true,
    images: [{ coverType: 'cover', url: `/MediaCover/Albums/${id}/cover.jpg` }],
    statistics: { trackFileCount: 1, trackCount: 2, totalTrackCount: 2, sizeOnDisk: 10 },
    ...overrides,
  };
}

let database: AppDatabase;
let agent: MockAgent;
let app: FastifyInstance;
let browser: TestBrowser;
let lidarr: FakeLidarr;
let instance: InstanceRow;
const url = (path = '') => `/api/medias/${instance.slug}/musique${path}`;

beforeEach(async () => {
  database = await createTestDatabase();
  agent = new MockAgent();
  agent.disableNetConnect();
  lidarr = fakeArrServer(agent, 'http://lidarr.test');
  app = buildApp({ database, dataDir: UNUSED_DATA_DIR, dispatcher: agent, ...noDns });
  await createUser(database, { email: EMAIL, password: PASSWORD });
  instance = await createInstance(
    database.db,
    'lidarr',
    { name: 'Musique', url: 'http://lidarr.test', apiKey: 'k' },
    noDns,
  );
  browser = new TestBrowser(() => app);
  const login = await browser.login({ email: EMAIL, password: PASSWORD });
  if (login.statusCode !== 200) throw new Error(`connexion refusée (${login.statusCode})`);
});
afterEach(async () => {
  await app.close();
  await agent.close();
});

describe('bibliothèque', () => {
  it('filtre, tri, pagination et statistiques ; images réduites à un nom de fichier', async () => {
    lidarr.on('GET', '/api/v1/artist', [
      rawArtist(1, { artistName: 'Zebra', sortName: 'zebra' }),
      rawArtist(2, { artistName: 'Écho', sortName: 'echo', monitored: false }),
      rawArtist(3, {
        artistName: 'Alpha',
        sortName: 'alpha',
        statistics: { albumCount: 1, trackFileCount: 2, trackCount: 5, sizeOnDisk: 0 },
      }),
    ]);
    const response = await browser.get(url('?sort=name&perPage=2'));
    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toBe('no-store');
    const body = response.json<MusicLibraryResponse>();
    expect(body.items.map((item) => item.name)).toEqual(['Alpha', 'Écho']);
    expect(body).toMatchObject({ total: 3, libraryTotal: 3, page: 1, perPage: 2 });
    expect(body.stats).toMatchObject({ artists: 3, monitored: 2, albums: 5, trackFiles: 22 });
    expect(body.items[0]?.poster).toBe('poster.jpg');
    expect(JSON.stringify(body)).not.toContain('lidarr.test');

    const missing = (await browser.get(url('?filter=missing'))).json<MusicLibraryResponse>();
    expect(missing.items.map((item) => item.name)).toEqual(['Alpha']);
    const search = (await browser.get(url('?search=echo'))).json<MusicLibraryResponse>();
    expect(search.items.map((item) => item.name)).toEqual(['Écho']);
    // Bibliothèque en cache entre deux lectures, appelée en API v1.
    expect(lidarr.callsTo('GET', '/api/v1/artist')).toHaveLength(1);
    expect(app.cache.swr.read(libraryKey('artists', instance.slug), 60_000)).not.toBeNull();
  });

  it('Lidarr injoignable : 503 propre', async () => {
    agent
      .get('http://down.test')
      .intercept({ path: () => true, method: () => true })
      .replyWithError(Object.assign(new Error('refused'), { code: 'ECONNREFUSED' }))
      .persist();
    const down = await createInstance(
      database.db,
      'lidarr',
      { name: 'En panne', url: 'http://down.test', apiKey: 'k' },
      noDns,
    );
    const response = await browser.get(`/api/medias/${down.slug}/musique`);
    expect(response.statusCode).toBe(503);
    expect(response.json()).toMatchObject({ code: 'SERVICE_UNREACHABLE', service: 'lidarr' });
  });

  it('slug inconnu : 404', async () => {
    expect((await browser.get('/api/medias/inconnu/musique')).statusCode).toBe(404);
  });
});

describe('fiches', () => {
  it('fiche artiste : albums du plus récent au plus ancien', async () => {
    lidarr.on('GET', '/api/v1/artist/1', rawArtist(1, { overview: 'Bio' }));
    lidarr.on('GET', '/api/v1/album', [
      rawAlbum(10, { releaseDate: '2020-01-01T00:00:00Z' }),
      rawAlbum(11, { releaseDate: '2024-01-01T00:00:00Z', secondaryTypes: ['Live'] }),
    ]);
    const body = (await browser.get(url('/1'))).json<MusicArtistDetail>();
    expect(body.artist).toMatchObject({ id: 1, overview: 'Bio' });
    expect(body.albums.map((album) => album.id)).toEqual([11, 10]);
    expect(body.albums[0]).toMatchObject({ cover: 'cover.jpg', secondaryTypes: ['Live'] });
    expect(lidarr.callsTo('GET', '/api/v1/album')[0]?.query.get('artistId')).toBe('1');
  });

  it('fiche album : pistes avec la qualité de leur fichier', async () => {
    lidarr.on('GET', '/api/v1/album/10', rawAlbum(10));
    lidarr.on('GET', '/api/v1/artist/1', rawArtist(1));
    lidarr.on('GET', '/api/v1/track', [
      {
        id: 2,
        title: 'B',
        trackNumber: '2',
        absoluteTrackNumber: 2,
        mediumNumber: 1,
        hasFile: false,
      },
      {
        id: 1,
        title: 'A',
        trackNumber: '1',
        absoluteTrackNumber: 1,
        mediumNumber: 1,
        hasFile: true,
        trackFileId: 7,
      },
    ]);
    lidarr.on('GET', '/api/v1/trackfile', [
      { id: 7, size: 123, quality: { quality: { id: 6, name: 'FLAC' } } },
    ]);
    const body = (await browser.get(url('/albums/10'))).json<MusicAlbumDetail>();
    expect(body.artist).toEqual({ id: 1, name: 'Artist 1' });
    expect(body.album.artistName).toBe('Artist 1');
    expect(body.tracks.map((track) => [track.title, track.quality, track.size])).toEqual([
      ['A', 'FLAC', 123],
      ['B', null, null],
    ]);
  });

  it('artiste absent : 404', async () => {
    lidarr.on('GET', '/api/v1/artist/9', { message: 'NotFound' }, 404);
    lidarr.on('GET', '/api/v1/album', []);
    const response = await browser.get(url('/9'));
    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ code: 'NOT_FOUND', service: 'lidarr' });
  });
});

describe('actions', () => {
  it('suivi d’un artiste : PUT complet, bibliothèque invalidée', async () => {
    lidarr.on('GET', '/api/v1/artist', [rawArtist(1)]);
    await browser.get(url());
    lidarr.on('GET', '/api/v1/artist/1', rawArtist(1));
    lidarr.on('PUT', '/api/v1/artist/1', rawArtist(1, { monitored: false }));
    const response = await browser.post(url('/1/monitor'), { monitored: false });
    expect(response.json()).toEqual({ ok: true, monitored: false });
    expect(lidarr.callsTo('PUT', '/api/v1/artist/1')[0]?.body).toMatchObject({
      id: 1,
      artistName: 'Artist 1',
      monitored: false,
    });
    expect(app.cache.swr.read(libraryKey('artists', instance.slug), 60_000)).toBeNull();
  });

  it('suivi d’un album, recherches et actualisation', async () => {
    lidarr.on('PUT', '/api/v1/album/monitor', {});
    lidarr.on('POST', '/api/v1/command', { id: 42, name: 'x' });
    expect((await browser.post(url('/albums/10/monitor'), { monitored: true })).statusCode).toBe(
      200,
    );
    expect(lidarr.callsTo('PUT', '/api/v1/album/monitor')[0]?.body).toEqual({
      albumIds: [10],
      monitored: true,
    });
    expect((await browser.post(url('/albums/10/search'))).json()).toEqual({ ok: true, cmdId: 42 });
    await browser.post(url('/1/search'));
    await browser.post(url('/1/refresh'));
    expect(lidarr.callsTo('POST', '/api/v1/command').map((call) => call.body)).toEqual([
      { albumIds: [10], name: 'AlbumSearch' },
      { artistId: 1, name: 'ArtistSearch' },
      { artistId: 1, name: 'RefreshArtist' },
    ]);
  });

  it('suppression d’un artiste avec ses fichiers', async () => {
    lidarr.on('GET', '/api/v1/artist/1', rawArtist(1));
    lidarr.on('DELETE', '/api/v1/artist/1', {});
    const response = await browser.post(url('/1/delete'), { deleteFiles: true });
    expect(response.json()).toEqual({ ok: true });
    const call = lidarr.callsTo('DELETE', '/api/v1/artist/1')[0];
    expect(call?.query.get('deleteFiles')).toBe('true');
    expect(call?.query.get('addImportListExclusion')).toBe('false');
  });

  it('recherche et ajout d’un artiste', async () => {
    lidarr.on('GET', '/api/v1/artist', [rawArtist(1)]);
    lidarr.on('GET', '/api/v1/artist/lookup', [
      { foreignArtistId: 'mb-1', artistName: 'Artist 1' },
      { foreignArtistId: 'mb-new', artistName: 'Nouveau', genres: ['Jazz'] },
      { artistName: 'Sans identifiant' },
    ]);
    const found = (await browser.get(url('/lookup?term=art'))).json<MusicLookupArtist[]>();
    expect(found.map((artist) => [artist.foreignArtistId, artist.libraryId])).toEqual([
      ['mb-1', 1],
      ['mb-new', null],
    ]);
    lidarr.on('POST', '/api/v1/artist', rawArtist(7, { artistName: 'Nouveau' }));
    const added = await browser.post(url('/add'), {
      foreignArtistId: 'mb-new',
      rootFolderPath: '/music',
      qualityProfileId: 1,
      metadataProfileId: 2,
      monitor: 'future',
      searchForMissingAlbums: false,
    });
    expect(added.json()).toEqual({ ok: true, id: 7 });
    expect(lidarr.callsTo('POST', '/api/v1/artist')[0]?.body).toMatchObject({
      foreignArtistId: 'mb-new',
      artistName: 'Nouveau',
      rootFolderPath: '/music',
      qualityProfileId: 1,
      metadataProfileId: 2,
      monitored: true,
      addOptions: { monitor: 'future', searchForMissingAlbums: false },
    });
  });

  it('options d’ajout : profils et dossiers', async () => {
    lidarr.on('GET', '/api/v1/qualityprofile', [{ id: 1, name: 'Lossless' }]);
    lidarr.on('GET', '/api/v1/metadataprofile', [{ id: 2, name: 'Standard' }]);
    lidarr.on('GET', '/api/v1/rootfolder', [{ id: 1, path: '/music', accessible: true }]);
    const body = (await browser.get(url('/options'))).json<MusicOptions>();
    expect(body).toEqual({
      qualityProfiles: [{ id: 1, name: 'Lossless' }],
      metadataProfiles: [{ id: 2, name: 'Standard' }],
      rootFolders: [{ id: 1, path: '/music', accessible: true, freeSpace: null }],
      defaultQualityProfileId: null,
    });
  });
});

describe('file d’attente, sorties, images', () => {
  it('file normalisée et retrait', async () => {
    lidarr.on('GET', '/api/v1/queue', {
      totalRecords: 1,
      records: [
        {
          id: 3,
          artistId: 1,
          albumId: 10,
          title: 'Release',
          size: 200,
          sizeleft: 50,
          status: 'downloading',
          artist: { artistName: 'Artist 1' },
          album: { title: 'Album 10' },
          quality: { quality: { name: 'FLAC' } },
          statusMessages: [{ title: 'a.flac', messages: ['Unable to parse'] }],
        },
      ],
    });
    const body = (await browser.get(url('/file-attente'))).json<MusicQueueResponse>();
    expect(body.total).toBe(1);
    expect(body.items[0]).toMatchObject({
      artistName: 'Artist 1',
      albumTitle: 'Album 10',
      progress: 75,
      quality: 'FLAC',
      statusMessages: ['a.flac', 'Unable to parse'],
    });
    lidarr.on('DELETE', '/api/v1/queue/3', {});
    const removed = await browser.post(url('/file-attente/3/delete'), { blocklist: true });
    expect(removed.json()).toEqual({ ok: true });
    expect(lidarr.callsTo('DELETE', '/api/v1/queue/3')[0]?.query.get('blocklist')).toBe('true');
  });

  it('sorties triées par date', async () => {
    lidarr.on('GET', '/api/v1/calendar', [
      rawAlbum(2, { releaseDate: '2026-12-20T00:00:00Z', artist: { artistName: 'B' } }),
      rawAlbum(1, { releaseDate: '2026-12-05T00:00:00Z', artist: { artistName: 'A' } }),
    ]);
    const body = (await browser.get(url('/sorties'))).json<MusicReleasesResponse>();
    expect(body.items.map((album) => [album.id, album.artistName])).toEqual([
      [1, 'A'],
      [2, 'B'],
    ]);
    const call = lidarr.callsTo('GET', '/api/v1/calendar')[0];
    expect(call?.query.get('includeArtist')).toBe('true');
  });

  it('image : nom de fichier validé, servie par le proxy', async () => {
    // Instance à part : le faux Lidarr répond toujours en JSON.
    agent
      .get('http://covers.test')
      .intercept({ path: '/api/v1/mediacover/artist/1/poster-250.jpg', method: 'GET' })
      .reply(200, Buffer.from([0x89, 0x50, 0x4e, 0x47]), {
        headers: { 'content-type': 'image/png' },
      });
    const covers = await createInstance(
      database.db,
      'lidarr',
      { name: 'Pochettes', url: 'http://covers.test', apiKey: 'k' },
      noDns,
    );
    const base = `/api/medias/${covers.slug}/musique/images/artist/1`;
    const image = await browser.get(`${base}/poster-250.jpg`);
    expect(image.statusCode).toBe(200);
    expect(image.headers['content-type']).toBe('image/png');
    expect((await browser.get(`${base}/..%2Fsecret`)).statusCode).toBe(400);
  });
});

describe('droits', () => {
  it('lecture seule : la page s’ouvre, les mutations sont refusées', async () => {
    lidarr.on('GET', '/api/v1/artist', [rawArtist(1)]);
    demoteUser(database, EMAIL, { [`lidarr:${instance.slug}`]: 'read' });
    expect((await browser.get(url())).statusCode).toBe(200);
    const response = await browser.post(url('/1/monitor'), { monitored: false });
    expect(response.statusCode).toBe(403);
  });

  it('sans droit : 403 ; sans CSRF : refusé', async () => {
    const response = await browser.post(url('/1/refresh'), {}, { 'x-csrf-token': 'faux' });
    expect(response.statusCode).toBe(403);
    demoteUser(database, EMAIL, {});
    expect((await browser.get(url())).statusCode).toBe(403);
  });
});
