// SPDX-License-Identifier: AGPL-3.0-or-later
// Pages BookOrbit de la famille Livres (#508), routes `/api/livres/bookorbit` :
// parcours (corps `BookQuery` envoyé à BookOrbit, toutes les bibliothèques ou
// une seule), bibliothèques et rayons gardés une minute, listes d'auteurs et
// de séries (recherche, tri, page ; filtre par type regroupé par Hubarr,
// #626), portrait d'un auteur, fiches d'un livre,
// d'une série et d'un auteur (404 de BookOrbit → 404), droits de lecture du
// service, aucun chemin ni URL de BookOrbit dans les réponses.

import {
  bookorbitAuthorSchema,
  bookorbitAuthorsPageSchema,
  bookorbitBookDetailSchema,
  bookorbitBooksPageSchema,
  bookorbitLibrariesSchema,
  bookorbitSeriesPageSchema,
  bookorbitSeriesSchema,
  bookorbitShelvesSchema,
} from '@hubarr/shared';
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
import { EMAIL, PASSWORD, noDns } from '../movies/radarr-env';

const ORIGIN = 'http://bookorbit.test:3000';
const KEY = 'bok_read';
const MINUTE = 60_000;

const card = (id: number, overrides: Record<string, unknown> = {}) => ({
  id,
  libraryId: 1,
  status: 'present',
  title: `Book ${String(id)}`,
  authors: ['Author'],
  files: [{ id: id * 10, format: 'epub', role: 'primary', sizeBytes: 1000 }],
  seriesId: null,
  seriesName: null,
  seriesIndex: null,
  readingProgress: null,
  readStatus: null,
  addedAt: '2026-12-10T10:00:00.000Z',
  coverVersion: `ebook:${String(id)}`,
  hasCover: true,
  ...overrides,
});

interface Call {
  method: string;
  path: string;
  query: string;
  body: unknown;
}

function fakeBookorbit(agent: MockAgent) {
  const calls: Call[] = [];
  agent
    .get(ORIGIN)
    .intercept({ path: () => true, method: () => true })
    .reply((options) => {
      const url = new URL(options.path, ORIGIN);
      const body = typeof options.body === 'string' ? (JSON.parse(options.body) as unknown) : null;
      calls.push({ method: options.method, path: url.pathname, query: url.search, body });
      const json = (statusCode: number, data: unknown) => ({
        statusCode,
        data: JSON.stringify(data),
        responseOptions: { headers: { 'content-type': 'application/json' } },
      });
      const shelf = /^\/api\/v1\/dashboard\/scrollers\/([a-z-]+)$/.exec(url.pathname)?.[1];
      if (shelf !== undefined) {
        const books =
          {
            'continue-reading': [
              card(5, {
                readingProgress: 42.5,
                readStatus: { status: 'reading', updatedAt: '2026-12-13T09:00:00Z' },
              }),
            ],
            'continue-listening': [
              card(2, {
                files: [{ id: 20, format: 'm4b', role: 'primary' }],
                readingProgress: 31.2,
                readStatus: { status: 'reading', updatedAt: '2026-12-13T10:00:00Z' },
              }),
            ],
            'want-to-read': [card(10, { readStatus: { status: 'want_to_read' } })],
            'up-next-in-series': [
              card(11, { seriesId: 1, seriesName: 'Gothic Tales', seriesIndex: '2' }),
            ],
          }[shelf] ?? [];
        return json(200, { books, total: null });
      }
      // Lecture des livres d'un type rangés dans une série (#626) : une page
      // pleine de 200 livres de la série « Bulk », puis un livre lu de « Gothic Tales ».
      const rules = JSON.stringify(body);
      if (url.pathname === '/api/v1/books/query' && rules.includes('"field":"series"')) {
        const page = (body as { pagination: { page: number } }).pagination.page;
        const items =
          page === 0
            ? Array.from({ length: 200 }, (_, index) =>
                card(1000 + index, {
                  seriesMemberships: [{ seriesId: 5, seriesName: 'Bulk', seriesIndex: index }],
                }),
              )
            : [
                card(7, {
                  authors: ['Mary Shelley'],
                  readStatus: { status: 'read' },
                  seriesMemberships: [
                    { seriesId: 1, seriesName: 'Gothic Tales', seriesIndex: '1' },
                  ],
                }),
              ];
        return json(201, { items, total: 201, page, size: 200 });
      }
      switch (`${options.method} ${url.pathname}`) {
        case 'POST /api/v1/books/query':
        case 'POST /api/v1/libraries/2/books':
          return json(201, {
            items: [card(5), card(3, { status: 'missing' })],
            total: 61,
            page: 1,
            size: 48,
          });
        case 'GET /api/v1/libraries':
          return json(200, [
            { id: 2, name: 'Audiobooks' },
            { id: 1, name: 'Ebooks' },
          ]);
        case 'GET /api/v1/libraries/1/stats':
          return json(200, { totalBooks: 3, totalSizeBytes: 3000, formatCounts: { epub: 3 } });
        case 'GET /api/v1/libraries/2/stats':
          return json(200, {
            totalBooks: 2,
            totalSizeBytes: 9000,
            formatCounts: { m4b: 1, mp3: 1 },
          });
        case 'GET /api/v1/books/5':
          return json(200, {
            id: 5,
            libraryId: 1,
            libraryName: 'Ebooks',
            folderPath: '/books/ebooks/5',
            title: 'Pride and Prejudice',
            authors: [{ id: 6, name: 'Jane Austen' }],
            files: [
              {
                id: 50,
                format: 'epub',
                role: 'primary',
                sizeBytes: 1000,
                absolutePath: '/books/ebooks/5/book.epub',
              },
            ],
            covers: { ebook: { source: 'extracted' }, audio: null },
            coverAspectRatio: '2/3',
            coverVersion: 'ebook:5',
            readStatus: { status: 'reading' },
            audioMetadata: null,
          });
        case 'GET /api/v1/books/5/progress':
          return json(200, [{ fileId: 50, percentage: 42.5 }]);
        case 'GET /api/v1/books/5/audio-progress':
          return json(200, null);
        case 'GET /api/v1/series/1/books':
          return json(200, {
            items: [card(7, { seriesId: 1 }), card(11, { seriesId: 1 })],
            total: 2,
            seriesInfo: {
              name: 'Gothic Tales',
              readCount: 0,
              authors: ['Mary Shelley', 'Bram Stoker'],
            },
          });
        case 'GET /api/v1/authors':
          return json(200, {
            items: [
              {
                id: 2,
                name: 'Bram Stoker',
                bookCount: 1,
                coverBookId: 11,
                imageUrl: '/api/v1/authors/2/thumbnail',
              },
              { id: 6, name: 'Jane Austen', bookCount: 2, coverBookId: null, imageUrl: null },
              { name: 'sans identifiant' },
            ],
            total: 7,
            page: 0,
            size: 48,
          });
        case 'GET /api/v1/series':
          return json(200, {
            items: [
              {
                id: 1,
                name: 'Gothic Tales',
                bookCount: 2,
                readCount: 0,
                readingCount: 1,
                authors: ['Mary Shelley', 'Bram Stoker'],
                coverBookIds: [7, 11],
              },
            ],
            total: 1,
            page: 0,
            size: 48,
            facets: { all: 1 },
          });
        case 'GET /api/v1/authors/2':
          return json(200, {
            id: 2,
            name: 'Bram Stoker',
            description: null,
            imageUrl: '/api/v1/authors/2/image',
          });
        case 'GET /api/v1/authors/2/thumbnail':
          return {
            statusCode: 200,
            data: Buffer.from([0xff, 0xd8, 0xff]),
            responseOptions: { headers: { 'content-type': 'image/jpeg' } },
          };
        case 'GET /api/v1/authors/2/books':
          return json(200, { items: [card(11)], total: 1 });
        default:
          return json(404, { statusCode: 404, message: 'Not found' });
      }
    })
    .persist();
  return calls;
}

describe('BookOrbit : pages de la famille Livres', () => {
  let database: AppDatabase;
  let agent: MockAgent;
  let app: FastifyInstance;
  let browser: TestBrowser;
  let calls: Call[];
  let now = Date.UTC(2026, 11, 13, 12, 0, 0);

  beforeEach(async () => {
    now = Date.UTC(2026, 11, 13, 12, 0, 0);
    database = await createTestDatabase();
    agent = new MockAgent();
    agent.disableNetConnect();
    calls = fakeBookorbit(agent);
    app = buildApp({
      database,
      dataDir: UNUSED_DATA_DIR,
      dispatcher: agent,
      now: () => now,
      watchSyncIntervalMs: 0,
      ...noDns,
    });
    applyServicePatch(database.db, 'bookorbit', { url: ORIGIN, apiKey: KEY });
    await createUser(database, { email: EMAIL, password: PASSWORD, role: 'admin' });
    browser = new TestBrowser(() => app);
    expect((await browser.login({ email: EMAIL, password: PASSWORD })).statusCode).toBe(200);
  });

  afterEach(async () => {
    await app.close();
    await agent.close();
  });

  it('parcours : requête BookOrbit traduite, toutes les bibliothèques ou une seule', async () => {
    const response = await browser.get(
      '/api/livres/bookorbit?q=austen&kind=ebook&status=finished&sort=title&page=2',
    );
    expect(response.statusCode).toBe(200);
    const page = bookorbitBooksPageSchema.parse(response.json());
    expect(page).toMatchObject({ total: 61, page: 2, perPage: 48 });
    expect(page.items.map((book) => book.id)).toEqual([5]);
    expect(calls.at(-1)).toMatchObject({
      method: 'POST',
      path: '/api/v1/books/query',
      body: {
        q: 'austen',
        sort: [{ field: 'title', dir: 'asc' }],
        pagination: { page: 1, size: 48 },
        filter: { type: 'group', join: 'AND' },
      },
    });

    await browser.get('/api/livres/bookorbit?library=2');
    expect(calls.at(-1)).toMatchObject({ method: 'POST', path: '/api/v1/libraries/2/books' });
    expect((await browser.get('/api/livres/bookorbit?kind=comic')).statusCode).toBe(400);
  });

  it('bibliothèques et rayons, gardés une minute', async () => {
    const libraries = bookorbitLibrariesSchema.parse(
      (await browser.get('/api/livres/bookorbit/bibliotheques')).json(),
    );
    expect(libraries.libraries).toEqual([
      { id: 2, name: 'Audiobooks', books: 2, ebooks: 0, audiobooks: 2, sizeBytes: 9000 },
      { id: 1, name: 'Ebooks', books: 3, ebooks: 3, audiobooks: 0, sizeBytes: 3000 },
    ]);

    const shelves = bookorbitShelvesSchema.parse(
      (await browser.get('/api/livres/bookorbit/lecture')).json(),
    );
    expect(shelves.reading.map((book) => book.id)).toEqual([2, 5]);
    expect(shelves.wantToRead).toMatchObject([{ id: 10, readStatus: 'want_to_read' }]);
    expect(shelves.upNext).toMatchObject([
      { id: 11, seriesName: 'Gothic Tales', seriesIndex: '2' },
    ]);

    const count = () => calls.filter((call) => call.path.endsWith('/want-to-read')).length;
    await browser.get('/api/livres/bookorbit/lecture');
    expect(count()).toBe(1);
    now += MINUTE + 1;
    await browser.get('/api/livres/bookorbit/lecture');
    expect(count()).toBe(2);
  });

  it('fiche d’un livre : avancement, aucun chemin ni URL de BookOrbit ; 404', async () => {
    const response = await browser.get('/api/livres/bookorbit/5');
    expect(response.statusCode).toBe(200);
    expect(bookorbitBookDetailSchema.parse(response.json())).toMatchObject({
      id: 5,
      title: 'Pride and Prejudice',
      authors: [{ id: 6, name: 'Jane Austen' }],
      progress: 42.5,
      hasCover: true,
    });
    expect(response.body).not.toContain('/books/ebooks');
    expect(response.body).not.toContain('bookorbit.test');
    expect((await browser.get('/api/livres/bookorbit/99')).statusCode).toBe(404);
    expect((await browser.get('/api/livres/bookorbit/abc')).statusCode).toBe(400);
  });

  it('série et auteur ; 404 s’ils sont inconnus', async () => {
    const series = bookorbitSeriesSchema.parse(
      (await browser.get('/api/livres/bookorbit/series/1')).json(),
    );
    expect(series).toMatchObject({ name: 'Gothic Tales', total: 2 });
    expect(series.books.map((book) => book.id)).toEqual([7, 11]);
    expect(calls.at(-1)?.path).toBe('/api/v1/series/1/books');
    const author = bookorbitAuthorSchema.parse(
      (await browser.get('/api/livres/bookorbit/auteurs/2')).json(),
    );
    expect(author).toMatchObject({
      name: 'Bram Stoker',
      hasImage: true,
      total: 1,
      books: [{ id: 11 }],
    });
    expect((await browser.get('/api/livres/bookorbit/series/9')).statusCode).toBe(404);
    expect((await browser.get('/api/livres/bookorbit/auteurs/9')).statusCode).toBe(404);
  });

  it('onglets Auteurs et Séries : recherche, tri, page ; entrée invalide écartée', async () => {
    const authors = bookorbitAuthorsPageSchema.parse(
      (await browser.get('/api/livres/bookorbit/auteurs?q=stoker&sort=books&page=2')).json(),
    );
    expect(authors).toEqual({
      items: [
        { id: 2, name: 'Bram Stoker', books: 1, hasImage: true, coverBookId: 11 },
        { id: 6, name: 'Jane Austen', books: 2, hasImage: false, coverBookId: null },
      ],
      total: 7,
      page: 2,
      perPage: 48,
    });
    expect(calls.at(-1)).toMatchObject({ method: 'GET', path: '/api/v1/authors' });
    expect(Object.fromEntries(new URLSearchParams(calls.at(-1)?.query))).toEqual({
      q: 'stoker',
      sort: 'bookCount',
      order: 'desc',
      page: '1',
      size: '48',
    });
    const series = bookorbitSeriesPageSchema.parse(
      (await browser.get('/api/livres/bookorbit/series')).json(),
    );
    expect(series.items).toEqual([
      {
        id: 1,
        name: 'Gothic Tales',
        authors: ['Mary Shelley', 'Bram Stoker'],
        books: 2,
        readCount: 0,
        readingCount: 1,
        coverBookId: 7,
      },
    ]);
    expect(Object.fromEntries(new URLSearchParams(calls.at(-1)?.query))).toEqual({
      sort: 'name',
      order: 'asc',
      page: '0',
      size: '48',
    });
    expect((await browser.get('/api/livres/bookorbit/series?sort=nope')).statusCode).toBe(400);
  });

  it('séries filtrées par type : livres du type lus et regroupés, gardés une minute', async () => {
    const scans = () =>
      calls.filter((call) => call.path === '/api/v1/books/query' && call.query === '');
    const series = bookorbitSeriesPageSchema.parse(
      (await browser.get('/api/livres/bookorbit/series?kind=audiobook&sort=books')).json(),
    );
    expect(series).toMatchObject({ total: 2, page: 1, perPage: 48 });
    expect(series.items).toEqual([
      {
        id: 5,
        name: 'Bulk',
        authors: ['Author'],
        books: 200,
        readCount: 0,
        readingCount: 0,
        coverBookId: 1000,
      },
      {
        id: 1,
        name: 'Gothic Tales',
        authors: ['Mary Shelley'],
        books: 1,
        readCount: 1,
        readingCount: 0,
        coverBookId: 7,
      },
    ]);
    // Deux pages lues (la première était pleine), règle du type livre audio.
    expect(scans().map((call) => call.body)).toMatchObject([
      { pagination: { page: 0, size: 200 } },
      { pagination: { page: 1, size: 200 } },
    ]);
    expect(JSON.stringify(scans()[0]?.body)).toContain('"operator":"includesAny"');
    expect(calls.some((call) => call.path === '/api/v1/series')).toBe(false);

    // Recherche et page servies par le cache ; l'autre type a le sien.
    const found = bookorbitSeriesPageSchema.parse(
      (await browser.get('/api/livres/bookorbit/series?kind=audiobook&q=gothic')).json(),
    );
    expect(found.items.map((item) => item.id)).toEqual([1]);
    expect(scans()).toHaveLength(2);
    await browser.get('/api/livres/bookorbit/series?kind=ebook');
    expect(scans()).toHaveLength(4);
    expect(JSON.stringify(scans()[2]?.body)).toContain('"operator":"excludesAll"');
    now += MINUTE + 1;
    await browser.get('/api/livres/bookorbit/series?kind=audiobook');
    expect(scans()).toHaveLength(6);

    expect((await browser.get('/api/livres/bookorbit/series?kind=comic')).statusCode).toBe(400);
  });

  it('portrait d’un auteur proxifié ; 404 sans portrait', async () => {
    const image = await browser.get('/api/bookorbit/authors/2/thumbnail');
    expect(image.statusCode).toBe(200);
    expect(image.headers['content-type']).toBe('image/jpeg');
    expect((await browser.get('/api/bookorbit/authors/6/thumbnail')).statusCode).toBe(404);
  });

  it('droits : anonyme 401, sans droit 403, lecture suffisante', async () => {
    const anonymous = new TestBrowser(() => app);
    expect((await anonymous.get('/api/livres/bookorbit')).statusCode).toBe(401);
    demoteUser(database, EMAIL, { chaptarr: 'write' });
    for (const path of [
      '',
      '/bibliotheques',
      '/lecture',
      '/auteurs',
      '/series',
      '/5',
      '/series/1',
      '/auteurs/2',
    ]) {
      expect((await browser.get(`/api/livres/bookorbit${path}`)).statusCode).toBe(403);
    }
    demoteUser(database, EMAIL, { bookorbit: 'read' });
    expect((await browser.get('/api/livres/bookorbit')).statusCode).toBe(200);
    expect((await browser.get('/api/livres/bookorbit/5')).statusCode).toBe(200);
  });

  it('non configuré : refusé sans appel à BookOrbit', async () => {
    applyServicePatch(database.db, 'bookorbit', { remove: true });
    expect((await browser.get('/api/livres/bookorbit')).statusCode).toBeGreaterThanOrEqual(400);
    expect(calls).toHaveLength(0);
  });
});
