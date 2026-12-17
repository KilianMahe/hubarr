// SPDX-License-Identifier: AGPL-3.0-or-later
// Routes de la page Livres (`/api/livres…`, lot 36) contre un Chaptarr simulé
// (API v1) : bibliothèque (filtre par type de média, tri, pagination, cache et
// invalidation), auteurs, séries et fiche série (#500), fiches, suivi, commandes, ajout (créé, en attente,
// ambigu, refusé, métadonnées indisponibles), file d'attente, sorties,
// images, droits (lecture, écriture) et CSRF.

import type {
  BookAddResponse,
  BookAuthorDetail,
  BookAuthorsResponse,
  BookDetail,
  BookLibraryResponse,
  BookOptions,
  BookQueueResponse,
  BookReleasesResponse,
  BookSeriesDetail,
  BookSeriesListResponse,
} from '@hubarr/shared';
import { bookImagePath } from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { MockAgent } from 'undici';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../../src/app';
import type { AppDatabase } from '../../../src/db/client';
import { applyServicePatch } from '../../../src/modules/services/config';
import {
  TestBrowser,
  UNUSED_DATA_DIR,
  createTestDatabase,
  createUser,
  demoteUser,
} from '../../helpers';
import { EMAIL, PASSWORD, fakeRadarr, noDns, type FakeRadarr } from '../movies/radarr-env';

const ORIGIN = 'http://chaptarr.test:8789';

function rawAuthor(id: number, overrides: Record<string, unknown> = {}) {
  return {
    id,
    authorName: `Author ${id}`,
    sortName: `author ${id}`,
    foreignAuthorId: `hc:a${id}`,
    status: 'continuing',
    ebookMonitored: true,
    audiobookMonitored: null,
    images: [{ coverType: 'poster', url: `/MediaCover/Authors/${id}/poster.jpg?lastWrite=1` }],
    links: [{ name: 'hardcover', url: `https://hardcover.app/authors/${id}` }],
    statistics: { bookCount: 2, bookFileCount: 1, sizeOnDisk: 100 },
    ...overrides,
  };
}

function rawBook(id: number, overrides: Record<string, unknown> = {}) {
  return {
    id,
    authorId: 1,
    title: `Book ${id}`,
    foreignBookId: `hc:${id}`,
    mediaType: 'ebook',
    monitored: true,
    releaseDate: '2024-05-01T00:00:00Z',
    added: `2024-01-${String((id % 28) + 1).padStart(2, '0')}T00:00:00Z`,
    images: [{ coverType: 'cover', url: `/MediaCover/Books/${id}/cover.jpg?lastWrite=1` }],
    statistics: { bookFileCount: 1, sizeOnDisk: id * 10 },
    ...overrides,
  };
}

let database: AppDatabase;
let agent: MockAgent;
let app: FastifyInstance;
let browser: TestBrowser;
let chaptarr: FakeRadarr;
const url = (path = '') => `/api/livres${path}`;

beforeEach(async () => {
  database = await createTestDatabase();
  agent = new MockAgent();
  agent.disableNetConnect();
  chaptarr = fakeRadarr(agent, ORIGIN);
  app = buildApp({ database, dataDir: UNUSED_DATA_DIR, dispatcher: agent, ...noDns });
  await createUser(database, { email: EMAIL, password: PASSWORD });
  applyServicePatch(database.db, 'chaptarr', { url: ORIGIN, apiKey: 'chaptarr-key' });
  browser = new TestBrowser(() => app);
  const login = await browser.login({ email: EMAIL, password: PASSWORD });
  if (login.statusCode !== 200) throw new Error(`connexion refusée (${login.statusCode})`);
});
afterEach(async () => {
  await app.close();
  await agent.close();
});

describe('bibliothèque', () => {
  beforeEach(() => {
    chaptarr.on('GET', '/api/v1/author', [
      rawAuthor(1, { authorName: 'Zoé', sortName: 'zoé' }),
      rawAuthor(2),
    ]);
    chaptarr.on('GET', '/api/v1/book', [
      rawBook(1, { title: 'Zénith' }),
      rawBook(2, { title: 'Écume', mediaType: 'audiobook', narrator: 'N' }),
      rawBook(3, { title: 'Alpha', authorId: 2, statistics: { bookFileCount: 0 } }),
    ]);
  });

  it('une liste, filtre par type de média, tri, statistiques ; noms d’auteur complétés', async () => {
    const response = await browser.get(url('?sort=title&perPage=2'));
    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toBe('no-store');
    const body = response.json<BookLibraryResponse>();
    expect(body.items.map((book) => book.title)).toEqual(['Alpha', 'Écume']);
    expect(body).toMatchObject({ total: 3, libraryTotal: 3, page: 1, perPage: 2 });
    expect(body.stats).toMatchObject({ books: 3, ebooks: 2, audiobooks: 1, downloaded: 2 });
    expect(body.items[0]).toMatchObject({ authorName: 'Author 2', cover: 'cover.jpg' });
    expect(JSON.stringify(body)).not.toContain('chaptarr.test');

    const audio = (await browser.get(url('?media=audiobook'))).json<BookLibraryResponse>();
    expect(audio.items.map((book) => book.title)).toEqual(['Écume']);
    const missing = (await browser.get(url('?filter=missing'))).json<BookLibraryResponse>();
    expect(missing.items.map((book) => book.title)).toEqual(['Alpha']);
    const search = (await browser.get(url('?search=zoe'))).json<BookLibraryResponse>();
    expect(search.items.map((book) => book.title)).toEqual(['Écume', 'Zénith']);
  });

  it('bibliothèque gardée en mémoire, invalidée par une mutation', async () => {
    await browser.get(url());
    await browser.get(url('?media=ebook'));
    expect(chaptarr.callsTo('GET', '/api/v1/book')).toHaveLength(1);
    chaptarr.on('PUT', '/api/v1/book/monitor', {});
    await browser.post(url('/1/monitor'), { monitored: false });
    await browser.get(url());
    expect(chaptarr.callsTo('GET', '/api/v1/book')).toHaveLength(2);
  });

  it('auteurs triés par nom', async () => {
    const body = (await browser.get(url('/auteurs'))).json<BookAuthorsResponse>();
    expect(body.items.map((author) => author.name)).toEqual(['Author 2', 'Zoé']);
    expect(body.items[0]).toMatchObject({ ebookMonitored: true, audiobookMonitored: null });
  });

  it('Chaptarr non configuré : 409 ; injoignable : 503', async () => {
    applyServicePatch(database.db, 'chaptarr', { url: '', apiKey: '' });
    expect((await browser.get(url())).statusCode).toBeGreaterThanOrEqual(400);
    applyServicePatch(database.db, 'chaptarr', { url: 'http://down.test', apiKey: 'k' });
    agent
      .get('http://down.test')
      .intercept({ path: () => true })
      .replyWithError(new Error('ECONNREFUSED'));
    const response = await browser.get(url('/auteurs'));
    expect(response.statusCode).toBe(503);
  });
});

describe('fiches', () => {
  it('fiche auteur : ses livres du plus récent au plus ancien', async () => {
    chaptarr.on('GET', '/api/v1/author/1', rawAuthor(1));
    chaptarr.on('GET', '/api/v1/book', [
      rawBook(1, { releaseDate: '2020-01-01T00:00:00Z' }),
      rawBook(2, { releaseDate: '2024-01-01T00:00:00Z' }),
    ]);
    const body = (await browser.get(url('/auteurs/1'))).json<BookAuthorDetail>();
    expect(body.author.name).toBe('Author 1');
    expect(body.books.map((book) => book.id)).toEqual([2, 1]);
    expect(chaptarr.callsTo('GET', '/api/v1/book')[0]?.query.get('authorId')).toBe('1');
  });

  it('fiche livre : auteur et fichiers', async () => {
    chaptarr.on('GET', '/api/v1/book/5', rawBook(5, { authorId: 1, mediaType: 'audiobook' }));
    chaptarr.on('GET', '/api/v1/author/1', rawAuthor(1));
    chaptarr.on('GET', '/api/v1/bookfile', [
      {
        id: 9,
        path: '/a/b.m4b',
        size: 50,
        mediaType: 'audiobook',
        quality: { quality: { name: 'M4B' } },
      },
    ]);
    const body = (await browser.get(url('/5'))).json<BookDetail>();
    expect(body.book).toMatchObject({ id: 5, authorName: 'Author 1', mediaType: 'audiobook' });
    expect(body.files).toEqual([
      expect.objectContaining({ id: 9, quality: 'M4B', mediaType: 'audiobook', size: 50 }),
    ]);
  });

  it('livre absent : 404', async () => {
    expect((await browser.get(url('/77'))).statusCode).toBe(404);
  });
});

describe('séries (#500)', () => {
  function rawSeries(id: number, overrides: Record<string, unknown> = {}) {
    return {
      id,
      title: `Série ${id}`,
      description: 'Une saga.',
      foreignSeriesId: `hc:s${id}`,
      mediaType: 'ebook',
      primaryWorkCount: 3,
      workCount: 5,
      images: [],
      links: [],
      books: [],
      ...overrides,
    };
  }

  beforeEach(() => {
    chaptarr.on('GET', '/api/v1/author', [rawAuthor(1)]);
    chaptarr.on('GET', '/api/v1/book', [
      rawBook(1, { title: 'Tome deux' }),
      rawBook(2, { title: 'Tome un', images: [], statistics: { bookFileCount: 0 } }),
      rawBook(3, { title: 'Tome un audio', mediaType: 'audiobook', foreignBookId: 'hc:2' }),
    ]);
    // Par défaut, aucune série listée : la fiche lit alors la série directement.
    chaptarr.on('GET', '/api/v1/series', []);
  });

  it('liste triée par titre, livres reliés à la bibliothèque, couverture du premier livre', async () => {
    chaptarr.on('GET', '/api/v1/series', [
      rawSeries(7, {
        title: 'Zodiaque',
        links: [
          { bookId: 1, position: '2', positionOrder: 2 },
          { bookId: 2, position: '1', positionOrder: 1 },
          { bookId: 99, position: '3', positionOrder: 3 },
        ],
      }),
      rawSeries(8, { title: 'Aube', mediaType: 'audiobook', primaryWorkCount: 0, workCount: 4 }),
      rawSeries(0, { title: 'Sans id' }),
    ]);
    const response = await browser.get(url('/series'));
    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toBe('no-store');
    const body = response.json<BookSeriesListResponse>();
    expect(body.items.map((series) => series.title)).toEqual(['Aube', 'Zodiaque']);
    expect(body.items[1]).toMatchObject({
      id: 7,
      mediaType: 'ebook',
      bookCount: 2,
      bookFileCount: 1,
      workCount: 3,
      // Le tome 1 n'a pas de couverture : celle du tome 2.
      cover: { bookId: 1, file: 'cover.jpg' },
    });
    expect(body.items[0]).toMatchObject({ bookCount: 0, workCount: 4, cover: null });
    expect(JSON.stringify(body)).not.toContain('chaptarr.test');
    // Chaptarr ne liste les séries que par auteur : un appel par auteur.
    expect(
      chaptarr.callsTo('GET', '/api/v1/series').map((call) => call.query.get('authorId')),
    ).toEqual(['1']);

    // Gardées une minute : la fiche les reprend sans relire Chaptarr.
    const detail = (await browser.get(url('/series/7'))).json<BookSeriesDetail>();
    expect(detail.series.title).toBe('Zodiaque');
    expect(chaptarr.callsTo('GET', '/api/v1/series')).toHaveLength(1);
    expect(chaptarr.callsTo('GET', '/api/v1/series/7')).toHaveLength(0);
  });

  it('fiche : livres dans l’ordre de la série, avec leur position', async () => {
    chaptarr.on(
      'GET',
      '/api/v1/series/7',
      rawSeries(7, {
        links: [
          { bookId: 1, position: '2', positionOrder: 2 },
          { bookId: 2, position: '1', positionOrder: 1 },
        ],
      }),
    );
    const response = await browser.get(url('/series/7'));
    expect(response.statusCode).toBe(200);
    const body = response.json<BookSeriesDetail>();
    expect(body.series).toMatchObject({ id: 7, title: 'Série 7', description: 'Une saga.' });
    expect(body.books.map((entry) => [entry.position, entry.book.title])).toEqual([
      ['1', 'Tome un'],
      ['2', 'Tome deux'],
    ]);
    expect(body.books[0]?.book.authorName).toBe('Author 1');
  });

  it('fiche sans liens : livres retrouvés par identifiant fournisseur, au format de la série', async () => {
    chaptarr.on(
      'GET',
      '/api/v1/series/8',
      rawSeries(8, {
        mediaType: 'audiobook',
        books: [
          { title: 'Tome un', foreignBookId: 'hc:2', position: '1' },
          { title: 'Absent', foreignBookId: 'hc:404', position: '2' },
        ],
      }),
    );
    const body = (await browser.get(url('/series/8'))).json<BookSeriesDetail>();
    expect(body.books.map((entry) => entry.book.id)).toEqual([3]);
    expect(body.series).toMatchObject({ bookCount: 1, bookFileCount: 1 });
  });

  it('série absente : 404 ; lecture seule : accessible', async () => {
    expect((await browser.get(url('/series/77'))).statusCode).toBe(404);
    demoteUser(database, EMAIL, { chaptarr: 'read' });
    expect((await browser.get(url('/series'))).statusCode).toBe(200);
    demoteUser(database, EMAIL, {});
    expect((await browser.get(url('/series'))).statusCode).toBe(403);
  });
});

describe('actions', () => {
  it('suivi, recherche et suppression d’un livre', async () => {
    chaptarr.on('PUT', '/api/v1/book/monitor', {});
    chaptarr.on('POST', '/api/v1/command', { id: 42 });
    chaptarr.on('GET', '/api/v1/book/3', rawBook(3));
    chaptarr.on('DELETE', '/api/v1/book/3', {});
    const monitor = await browser.post(url('/3/monitor'), { monitored: false });
    expect(monitor.json()).toEqual({ ok: true, monitored: false });
    expect(chaptarr.callsTo('PUT', '/api/v1/book/monitor')[0]?.body).toEqual({
      bookIds: [3],
      monitored: false,
    });
    expect((await browser.post(url('/3/search'))).json()).toEqual({ ok: true, cmdId: 42 });
    expect((await browser.post(url('/3/delete'), { deleteFiles: true })).statusCode).toBe(200);
    expect(chaptarr.callsTo('DELETE', '/api/v1/book/3')[0]?.query.get('deleteFiles')).toBe('true');
  });

  it('auteur : suivi par format, recherche, actualisation, suppression', async () => {
    chaptarr.on('PUT', '/api/v1/author/1/monitor/audiobook', {});
    chaptarr.on('POST', '/api/v1/command', { id: 7 });
    chaptarr.on('GET', '/api/v1/author/1', rawAuthor(1));
    chaptarr.on('DELETE', '/api/v1/author/1', {});
    const monitor = await browser.post(url('/auteurs/1/monitor'), {
      mediaType: 'audiobook',
      monitored: true,
    });
    expect(monitor.statusCode).toBe(200);
    await browser.post(url('/auteurs/1/search'));
    await browser.post(url('/auteurs/1/refresh'));
    expect(
      chaptarr
        .callsTo('POST', '/api/v1/command')
        .map((call) => (call.body as { name: string }).name),
    ).toEqual(['AuthorSearch', 'RefreshAuthor']);
    expect((await browser.post(url('/auteurs/1/delete'), {})).statusCode).toBe(200);
    expect(chaptarr.callsTo('DELETE', '/api/v1/author/1')[0]?.query.get('applyToBothFormats')).toBe(
      'true',
    );
  });

  it('recherche puis ajout : créé, en attente, ambigu, refusé', async () => {
    chaptarr.on('GET', '/api/v1/book/lookup', [
      { id: 0, foreignBookId: 'hc:1', title: 'Neuf', author: { authorName: 'A' } },
      { id: 8, foreignBookId: 'hc:2', title: 'Déjà là', mediaType: 'audiobook' },
    ]);
    const found = (await browser.get(url('/lookup?term=neuf&mediaType=ebook'))).json<unknown[]>();
    expect(found).toEqual([
      expect.objectContaining({ foreignBookId: 'hc:1', libraryId: null, authorName: 'A' }),
      expect.objectContaining({ foreignBookId: 'hc:2', libraryId: 8, mediaType: 'audiobook' }),
    ]);
    expect(chaptarr.callsTo('GET', '/api/v1/book/lookup')[0]?.query.get('mediaType')).toBe('ebook');

    const add = () =>
      browser.post(url('/add'), {
        term: 'neuf',
        foreignBookId: 'hc:1',
        mediaType: 'ebook',
        rootFolderPath: '/books',
        qualityProfileId: 1,
        metadataProfileId: 1,
        monitored: true,
        searchForNewBook: false,
      });
    chaptarr.on('POST', '/api/v1/book', { id: 50, title: 'Neuf', mediaType: 'ebook' });
    chaptarr.on('PUT', '/api/v1/book/monitor', {});
    expect((await add()).json<BookAddResponse>()).toEqual({
      status: 'added',
      id: 50,
      title: 'Neuf',
    });
    // Suivi posé sur le livre créé (#502).
    expect(chaptarr.callsTo('PUT', '/api/v1/book/monitor')[0]?.body).toEqual({
      bookIds: [50],
      monitored: true,
    });
    chaptarr.on('POST', '/api/v1/book', { pendingId: 1, message: 'wait' }, 202);
    expect((await add()).json<BookAddResponse>()).toEqual({ status: 'pending', message: 'wait' });
    chaptarr.on('POST', '/api/v1/book', { candidates: [{ id: 3, title: 'x' }] }, 409);
    expect((await add()).json<BookAddResponse>()).toMatchObject({
      status: 'ambiguous',
      candidates: [{ id: 3 }],
    });
    chaptarr.on('POST', '/api/v1/book', { message: 'no' }, 422);
    expect((await add()).json<BookAddResponse>()).toEqual({ status: 'refused', message: 'no' });
  });

  it('serveur de métadonnées indisponible : 503 METADATA_UNAVAILABLE', async () => {
    chaptarr.on('GET', '/api/v1/book/lookup', { message: 'down' }, 503);
    const response = await browser.get(url('/lookup?term=x'));
    expect(response.statusCode).toBe(503);
    expect(response.json()).toMatchObject({ code: 'METADATA_UNAVAILABLE', service: 'chaptarr' });
  });

  it('options d’ajout d’un type de média', async () => {
    chaptarr.on('GET', '/api/v1/qualityprofile', [
      { id: 2, name: 'Audio', profileType: 'audiobook' },
    ]);
    chaptarr.on('GET', '/api/v1/metadataprofile', [{ id: 3, name: 'Standard' }]);
    chaptarr.on('GET', '/api/v1/rootfolder', [
      { id: 1, path: '/audiobooks', accessible: true, freeSpace: 10 },
    ]);
    const body = (await browser.get(url('/options?mediaType=audiobook'))).json<BookOptions>();
    expect(body).toEqual({
      qualityProfiles: [{ id: 2, name: 'Audio' }],
      metadataProfiles: [{ id: 3, name: 'Standard' }],
      rootFolders: [{ id: 1, path: '/audiobooks', accessible: true, freeSpace: 10 }],
    });
    expect(chaptarr.callsTo('GET', '/api/v1/rootfolder')[0]?.query.get('mediaType')).toBe(
      'audiobook',
    );
    expect((await browser.get(url('/options?mediaType=comic'))).statusCode).toBe(400);
  });
});

describe('file d’attente, sorties, images', () => {
  it('file normalisée (import à confirmer) et retrait', async () => {
    chaptarr.on('GET', '/api/v1/queue', {
      totalRecords: 1,
      records: [
        {
          id: 3,
          bookId: 5,
          authorId: 1,
          title: 'Release',
          size: 100,
          sizeleft: 25,
          status: 'completed',
          trackedDownloadState: 'importPending',
          awaitingImportConfirmation: true,
          author: { authorName: 'A' },
          book: { title: 'B', mediaType: 'audiobook' },
        },
      ],
    });
    chaptarr.on('DELETE', '/api/v1/queue/3', {});
    const body = (await browser.get(url('/file-attente'))).json<BookQueueResponse>();
    expect(body.items[0]).toMatchObject({
      authorName: 'A',
      bookTitle: 'B',
      mediaType: 'audiobook',
      progress: 75,
      awaitingImportConfirmation: true,
    });
    const removed = await browser.post(url('/file-attente/3/delete'), { blocklist: true });
    expect(removed.statusCode).toBe(200);
  });

  it('sorties triées par date', async () => {
    chaptarr.on('GET', '/api/v1/calendar', [
      rawBook(2, { releaseDate: '2026-12-20T00:00:00Z', author: { authorName: 'B' } }),
      rawBook(1, { releaseDate: '2026-12-05T00:00:00Z', author: { authorName: 'A' } }),
    ]);
    const body = (await browser.get(url('/sorties'))).json<BookReleasesResponse>();
    expect(body.items.map((book) => [book.id, book.authorName])).toEqual([
      [1, 'A'],
      [2, 'B'],
    ]);
    expect(chaptarr.callsTo('GET', '/api/v1/calendar')[0]?.query.get('includeAuthor')).toBe('true');
  });

  it('image : nom de fichier validé, servie par le proxy', async () => {
    applyServicePatch(database.db, 'chaptarr', { url: 'http://covers.test', apiKey: 'k' });
    agent
      .get('http://covers.test')
      .intercept({ path: '/api/v1/mediacover/book/1/cover-250.jpg', method: 'GET' })
      .reply(200, Buffer.from([0x89, 0x50, 0x4e, 0x47]), {
        headers: { 'content-type': 'image/png' },
      });
    const image = await browser.get(url('/images/book/1/cover-250.jpg'));
    expect(image.statusCode).toBe(200);
    expect(image.headers['content-type']).toBe('image/png');
    expect((await browser.get(url('/images/book/1/..%2Fsecret'))).statusCode).toBe(400);
  });

  it('image d’auteur : le nom renvoyé donne une URL acceptée par le proxy (#499)', async () => {
    chaptarr.on('GET', '/api/v1/author', [
      rawAuthor(4, {
        images: [{ coverType: 'poster', url: '/MediaCover/Authors/4/poster-250.jpg?lastWrite=1' }],
      }),
    ]);
    chaptarr.on('GET', '/api/v1/book', []);
    const authors = (await browser.get(url('/auteurs'))).json<BookAuthorsResponse>();
    const poster = authors.items[0]?.poster ?? null;
    expect(poster).toBe('poster.jpg');
    const path = bookImagePath('author', 4, poster, 250);
    expect(path).toBe('api/livres/images/author/4/poster-250.jpg');

    applyServicePatch(database.db, 'chaptarr', { url: 'http://covers.test', apiKey: 'k' });
    agent
      .get('http://covers.test')
      .intercept({ path: '/api/v1/mediacover/author/4/poster-250.jpg', method: 'GET' })
      .reply(200, Buffer.from([0x89, 0x50, 0x4e, 0x47]), {
        headers: { 'content-type': 'image/png' },
      });
    expect((await browser.get(`/${path ?? ''}`)).statusCode).toBe(200);
    expect((await browser.get(url('/images/author/4/poster-250-250.jpg'))).statusCode).toBe(400);
  });
});

describe('droits', () => {
  it('lecture seule : la page s’ouvre, les mutations sont refusées', async () => {
    chaptarr.on('GET', '/api/v1/author', []);
    chaptarr.on('GET', '/api/v1/book', [rawBook(1)]);
    demoteUser(database, EMAIL, { chaptarr: 'read' });
    expect((await browser.get(url())).statusCode).toBe(200);
    expect((await browser.post(url('/1/monitor'), { monitored: false })).statusCode).toBe(403);
  });

  it('sans droit : 403 ; sans CSRF : refusé', async () => {
    const response = await browser.post(url('/1/search'), {}, { 'x-csrf-token': 'faux' });
    expect(response.statusCode).toBe(403);
    demoteUser(database, EMAIL, {});
    expect((await browser.get(url())).statusCode).toBe(403);
  });
});
