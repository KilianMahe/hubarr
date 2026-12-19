// SPDX-License-Identifier: AGPL-3.0-or-later
// Pages Audiobookshelf de la famille Livres (#618), sous
// `/api/livres/audiobookshelf` : parcours (bibliothèque entière lue au format
// réduit, filtres et pages de Hubarr), bibliothèques, onglet Écoute, auteurs,
// séries (filtre `series.<base64>`), fiches d'un livre, d'une série et d'un
// auteur (404 d'un livre inconnu ou sans audio), portrait d'un auteur ;
// lectures gardées une minute, droits de lecture, aucune URL, clé ni chemin
// du serveur Audiobookshelf dans les réponses.

import {
  audiobookshelfAuthorSchema,
  audiobookshelfAuthorsPageSchema,
  audiobookshelfBookDetailSchema,
  audiobookshelfBooksPageSchema,
  audiobookshelfLibrariesSchema,
  audiobookshelfSeriesPageSchema,
  audiobookshelfSeriesSchema,
  audiobookshelfShelvesSchema,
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

const ORIGIN = 'http://audiobookshelf.test:13378';
const KEY = 'abs_read';
const MINUTE = 60_000;
const PHM = '4be7eaf8-33e6-43f7-ad49-e97f406f7b5f';
const SERIES_ID = 'ser-mistborn';
const AUTHOR_ID = 'aut-weir';

/** Livre au format réduit (Audiobookshelf 2.39). */
function item(id: string, title: string, addedAt: number, extra: Record<string, unknown> = {}) {
  return {
    id,
    libraryId: 'lib-books',
    path: `/audiobooks/${title}`,
    relPath: title,
    mediaType: 'book',
    addedAt,
    updatedAt: addedAt + 1000,
    isMissing: false,
    media: {
      metadata: {
        title,
        titleIgnorePrefix: title,
        authorName: 'Andy Weir',
        authorNameLF: 'Weir, Andy',
        narratorName: 'Ray Porter',
        seriesName: '',
        ...extra,
      },
      coverPath: `/metadata/items/${id}/cover.jpg`,
      numAudioFiles: (extra.audio as number | undefined) ?? 1,
      duration: 3600,
      size: 1000,
    },
  };
}

const ITEMS = [
  item(PHM, 'Project Hail Mary', 3000),
  item('martian', 'The Martian', 1000),
  item('empire', 'The Final Empire', 2000, {
    authorName: 'Brandon Sanderson',
    seriesName: 'Mistborn #1',
  }),
  item('ebook', 'Ebook', 500, { audio: 0 }),
];
const ME = {
  id: 'u1',
  token: 'legacy-session-token',
  mediaProgress: [
    { libraryItemId: PHM, progress: 0.5, lastUpdate: 9000 },
    { libraryItemId: 'martian', progress: 1, isFinished: true, lastUpdate: 8000 },
  ],
};

interface Call {
  path: string;
  query: URLSearchParams;
}

function fakeAudiobookshelf(agent: MockAgent) {
  const calls: Call[] = [];
  agent
    .get(ORIGIN)
    .intercept({ path: () => true, method: () => true })
    .reply((options) => {
      const url = new URL(options.path, ORIGIN);
      calls.push({ path: url.pathname, query: url.searchParams });
      const json = (body: unknown) => ({
        statusCode: 200,
        data: JSON.stringify(body),
        responseOptions: { headers: { 'content-type': 'application/json' } },
      });
      const notFound = { statusCode: 404, data: 'Not Found' };
      switch (url.pathname) {
        case '/api/me':
          return json(ME);
        case '/api/libraries':
          return json({
            libraries: [
              {
                id: 'lib-books',
                name: 'Audiobooks',
                mediaType: 'book',
                settings: { coverAspectRatio: 1 },
              },
              { id: 'lib-pods', name: 'Podcasts', mediaType: 'podcast' },
            ],
          });
        case '/api/libraries/lib-books/items': {
          const filter = url.searchParams.get('filter');
          if (filter === `series.${Buffer.from(SERIES_ID).toString('base64')}`) {
            return json({
              results: [
                {
                  ...ITEMS[2],
                  media: {
                    ...ITEMS[2]?.media,
                    metadata: {
                      ...ITEMS[2]?.media.metadata,
                      series: { id: SERIES_ID, name: 'Mistborn', sequence: '1' },
                    },
                  },
                },
              ],
              total: 1,
            });
          }
          return json({ results: ITEMS, total: ITEMS.length });
        }
        case '/api/libraries/lib-books/personalized':
          return json([
            { id: 'continue-listening', entities: [ITEMS[0]] },
            { id: 'continue-series', entities: [ITEMS[2]] },
          ]);
        case '/api/libraries/lib-books/authors':
          return json({
            authors: [
              { id: AUTHOR_ID, name: 'Andy Weir', imagePath: '/metadata/a.jpg', updatedAt: 7 },
              { id: 'aut-sanderson', name: 'Brandon Sanderson', imagePath: null },
            ],
          });
        case '/api/libraries/lib-books/series':
          return json({
            results: [{ id: SERIES_ID, name: 'Mistborn', books: [ITEMS[2]] }],
            total: 1,
          });
        case `/api/items/${PHM}`:
          return json({
            ...ITEMS[0],
            userMediaProgress: { progress: 0.5, currentTime: 1800, lastUpdate: 9000 },
            media: {
              ...ITEMS[0]?.media,
              metadata: {
                ...ITEMS[0]?.media.metadata,
                authors: [{ id: AUTHOR_ID, name: 'Andy Weir' }],
                narrators: ['Ray Porter'],
                series: [],
              },
              audioFiles: [{ metadata: { ext: '.m4b', path: '/audiobooks/phm/book.m4b' } }],
              chapters: [{ id: 0, start: 0, end: 3600, title: 'Chapter 1' }],
            },
          });
        case '/api/items/ebook':
          return json(ITEMS[3]);
        case `/api/series/${SERIES_ID}`:
          return json({ id: SERIES_ID, name: 'Mistborn', libraryId: 'lib-books' });
        case `/api/authors/${AUTHOR_ID}`:
          return json({
            id: AUTHOR_ID,
            name: 'Andy Weir',
            description: 'Novelist.',
            imagePath: '/metadata/a.jpg',
            updatedAt: 7,
            libraryItems: [ITEMS[1], ITEMS[0]],
          });
        case `/api/authors/${AUTHOR_ID}/image`:
          return {
            statusCode: 200,
            data: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
            responseOptions: { headers: { 'content-type': 'image/png' } },
          };
        default:
          return notFound;
      }
    })
    .persist();
  return calls;
}

describe('pages Audiobookshelf', () => {
  let database: AppDatabase;
  let agent: MockAgent;
  let app: FastifyInstance;
  let browser: TestBrowser;
  let calls: Call[];
  let now: number;

  beforeEach(async () => {
    now = Date.parse('2026-12-19T10:00:00Z');
    database = await createTestDatabase();
    agent = new MockAgent();
    agent.disableNetConnect();
    calls = fakeAudiobookshelf(agent);
    app = buildApp({
      database,
      dataDir: UNUSED_DATA_DIR,
      dispatcher: agent,
      now: () => now,
      watchSyncIntervalMs: 0,
      ...noDns,
    });
    applyServicePatch(database.db, 'audiobookshelf', { url: ORIGIN, apiKey: KEY });
    await createUser(database, { email: EMAIL, password: PASSWORD, role: 'admin' });
    browser = new TestBrowser(() => app);
    expect((await browser.login({ email: EMAIL, password: PASSWORD })).statusCode).toBe(200);
  });

  afterEach(async () => {
    await app.close();
    await agent.close();
  });

  /** Aucune URL, clé, ancien jeton ni chemin du serveur Audiobookshelf. */
  function expectClean(body: string): void {
    for (const secret of ['audiobookshelf.test', KEY, 'legacy-session-token', '/audiobooks/']) {
      expect(body).not.toContain(secret);
    }
    expect(body).not.toContain('/metadata/');
  }

  it('parcours : bibliothèque entière au format réduit, filtres et pages de Hubarr', async () => {
    const response = await browser.get('/api/livres/audiobookshelf?status=in_progress');
    expect(response.statusCode).toBe(200);
    const page = audiobookshelfBooksPageSchema.parse(response.json());
    expect(page.items.map((book) => book.id)).toEqual([PHM]);
    expect(page).toMatchObject({ total: 1, page: 1, perPage: 48 });
    const listed = calls.find((call) => call.path === '/api/libraries/lib-books/items');
    expect(listed?.query.get('minified')).toBe('1');
    expect(listed?.query.get('limit')).toBe('0');
    expect(calls.some((call) => call.path.startsWith('/api/libraries/lib-pods'))).toBe(false);
    expectClean(response.body);

    const all = audiobookshelfBooksPageSchema.parse(
      (await browser.get('/api/livres/audiobookshelf?q=weir&sort=title')).json(),
    );
    expect(all.items.map((book) => book.id)).toEqual([PHM, 'martian']);
    expect((await browser.get('/api/livres/audiobookshelf?sort=nope')).statusCode).toBe(400);
  });

  it('bibliothèques et leurs chiffres, podcasts et ebooks écartés', async () => {
    const data = audiobookshelfLibrariesSchema.parse(
      (await browser.get('/api/livres/audiobookshelf/bibliotheques')).json(),
    );
    expect(data.libraries).toEqual([
      { id: 'lib-books', name: 'Audiobooks', books: 3, durationSeconds: 10800, sizeBytes: 3000 },
    ]);
  });

  it('bibliothèque lue une fois par minute pour le parcours et les chiffres', async () => {
    const count = () =>
      calls.filter((call) => call.path === '/api/libraries/lib-books/items').length;
    await browser.get('/api/livres/audiobookshelf');
    await browser.get('/api/livres/audiobookshelf?page=2');
    await browser.get('/api/livres/audiobookshelf/bibliotheques');
    expect(count()).toBe(1);
    now += MINUTE + 1;
    await browser.get('/api/livres/audiobookshelf');
    expect(count()).toBe(2);
  });

  it('onglet Écoute : en cours et suite de la série', async () => {
    const response = await browser.get('/api/livres/audiobookshelf/ecoute');
    const data = audiobookshelfShelvesSchema.parse(response.json());
    expect(data.listening.map((book) => [book.id, book.progress])).toEqual([[PHM, 50]]);
    expect(data.continueSeries.map((book) => book.id)).toEqual(['empire']);
    expectClean(response.body);
  });

  it('auteurs comptés sur les livres audio, séries', async () => {
    const authors = audiobookshelfAuthorsPageSchema.parse(
      (await browser.get('/api/livres/audiobookshelf/auteurs?sort=books')).json(),
    );
    expect(authors.items).toEqual([
      { id: AUTHOR_ID, name: 'Andy Weir', books: 2, hasImage: true, imageVersion: '7' },
      {
        id: 'aut-sanderson',
        name: 'Brandon Sanderson',
        books: 1,
        hasImage: false,
        imageVersion: '',
      },
    ]);
    const series = audiobookshelfSeriesPageSchema.parse(
      (await browser.get('/api/livres/audiobookshelf/series')).json(),
    );
    expect(series.items).toMatchObject([{ id: SERIES_ID, books: 1, coverBookId: 'empire' }]);
  });

  it('fiche d’un livre ; 404 d’un livre inconnu ou sans audio', async () => {
    const response = await browser.get(`/api/livres/audiobookshelf/${PHM}`);
    expect(response.statusCode).toBe(200);
    const book = audiobookshelfBookDetailSchema.parse(response.json());
    expect(book).toMatchObject({
      authors: [{ id: AUTHOR_ID, name: 'Andy Weir' }],
      libraryName: 'Audiobooks',
      squareCover: true,
      formats: ['m4b'],
      chapters: [{ title: 'Chapter 1', start: 0, end: 3600 }],
      progress: 50,
      currentTime: 1800,
    });
    const call = calls.find((entry) => entry.path === `/api/items/${PHM}`);
    expect(call?.query.get('expanded')).toBe('1');
    expect(call?.query.get('include')).toBe('progress');
    expectClean(response.body);
    expect((await browser.get('/api/livres/audiobookshelf/unknown')).statusCode).toBe(404);
    expect((await browser.get('/api/livres/audiobookshelf/ebook')).statusCode).toBe(404);
    expect((await browser.get('/api/livres/audiobookshelf/..%2Fme')).statusCode).toBe(400);
  });

  it('fiche d’une série : livres de sa bibliothèque filtrés sur elle', async () => {
    const data = audiobookshelfSeriesSchema.parse(
      (await browser.get(`/api/livres/audiobookshelf/series/${SERIES_ID}`)).json(),
    );
    expect(data).toMatchObject({ name: 'Mistborn', total: 1, authors: ['Brandon Sanderson'] });
    expect(data.books[0]).toMatchObject({ id: 'empire', sequence: '1' });
    expect((await browser.get('/api/livres/audiobookshelf/series/unknown')).statusCode).toBe(404);
  });

  it('fiche d’un auteur et portrait proxifié', async () => {
    const response = await browser.get(`/api/livres/audiobookshelf/auteurs/${AUTHOR_ID}`);
    const data = audiobookshelfAuthorSchema.parse(response.json());
    expect(data).toMatchObject({ name: 'Andy Weir', total: 2, hasImage: true });
    expect(data.books.map((book) => book.id)).toEqual([PHM, 'martian']);
    expectClean(response.body);
    const call = calls.find((entry) => entry.path === `/api/authors/${AUTHOR_ID}`);
    expect(call?.query.get('include')).toBe('items');

    const image = await browser.get(`/api/audiobookshelf/authors/${AUTHOR_ID}/image?t=7`);
    expect(image.statusCode).toBe(200);
    expect(image.headers['cache-control']).toBe('private, max-age=31536000, immutable');
    expect((await browser.get('/api/audiobookshelf/authors/aut-sanderson/image')).statusCode).toBe(
      404,
    );
    expect((await browser.get('/api/livres/audiobookshelf/auteurs/unknown')).statusCode).toBe(404);
  });

  it('droits : anonyme 401, sans droit 403, lecture suffisante', async () => {
    const path = '/api/livres/audiobookshelf';
    expect((await new TestBrowser(() => app).get(path)).statusCode).toBe(401);
    demoteUser(database, EMAIL, {});
    expect((await browser.get(path)).statusCode).toBe(403);
    expect((await browser.get(`/api/audiobookshelf/authors/${AUTHOR_ID}/image`)).statusCode).toBe(
      403,
    );
    demoteUser(database, EMAIL, { audiobookshelf: 'read' });
    expect((await browser.get(path)).statusCode).toBe(200);
  });
});
