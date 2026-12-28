// SPDX-License-Identifier: AGPL-3.0-or-later
// « Mon BookOrbit » (#579) : livres en cours, suite des séries, historique
// paginé et son bilan, couvertures, lus avec la clé personnelle du compte
// (jamais celle de l'administration), gardés une minute par compte sauf les
// pages de l'historique ; 409 sans clé.

import {
  bookorbitHistoryPageSchema,
  bookorbitHistorySummarySchema,
  bookorbitNightstandSchema,
  bookorbitUpNextSchema,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { MockAgent } from 'undici';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../../src/app';
import type { AppDatabase } from '../../../src/db/client';
import { applyServicePatch } from '../../../src/modules/services/config';
import { TestBrowser, UNUSED_DATA_DIR, createTestDatabase, createUser } from '../../helpers';
import { EMAIL, PASSWORD, noDns } from '../movies/radarr-env';

const ORIGIN = 'http://bookorbit.test:3000';
const ADMIN_KEY = 'bok_admin';
const PERSONAL_KEY = 'bok_mine';
const MINUTE = 60_000;

const NIGHTSTAND = {
  total: 7,
  books: [
    {
      bookId: 5,
      title: 'Pride and Prejudice',
      authors: ['Jane Austen'],
      hasCover: true,
      coverVersion: 'v5',
      percentage: 42.5,
      lastReadAt: '2026-12-13T09:02:09.675Z',
      medium: 'reading',
      timeLeftSeconds: 7200,
      stalled: false,
    },
    { bookId: 'x' },
    // Livres audio : BookOrbit ignore leur avancement d'écoute (Vikunja #299).
    {
      bookId: 16,
      title: 'The Primal Hunter 16',
      authors: ['Zogarth'],
      hasCover: false,
      percentage: 0,
      lastReadAt: '2026-12-12T09:00:00.000Z',
      medium: 'listening',
      timeLeftSeconds: 100_000,
      stalled: false,
    },
    {
      bookId: 17,
      title: 'Écoute illisible',
      authors: [],
      hasCover: false,
      percentage: 0,
      lastReadAt: '2026-12-11T09:00:00.000Z',
      medium: 'listening',
      timeLeftSeconds: null,
      stalled: false,
    },
  ],
};

const UP_NEXT = [
  {
    id: 11,
    libraryId: 1,
    title: 'Dracula',
    authors: ['Bram Stoker'],
    files: [{ format: 'epub', role: 'primary' }],
    hasCover: true,
    coverVersion: 'v11',
    seriesId: 1,
    seriesName: 'Gothic Tales',
    seriesIndex: '2',
  },
];

const HISTORY = {
  items: [
    {
      id: 100,
      bookId: 12,
      title: 'The Time Machine',
      authors: ['H. G. Wells'],
      seriesName: null,
      seriesIndex: null,
      coverVersion: 'v12',
      startedOn: '2026-11-20',
      endedOn: '2026-12-02',
      outcome: 'completed',
      readNumber: 2,
      progressPercent: null,
      sessions: 9,
      seconds: 14_400,
      rating: 5,
      ratingExact: 4.5,
    },
    { id: 101, bookId: null, title: 'Retiré', outcome: 'abandoned', progressPercent: 23 },
  ],
  offset: 0,
  limit: 50,
  total: 2,
  months: [{ month: '2026-12', reads: 1 }],
};

const SUMMARY = {
  year: 2026,
  years: [
    { year: 2026, reads: 3 },
    { year: 2025, reads: 2 },
  ],
  reads: 3,
  rereads: 1,
  pages: 400,
  seconds: 36_000,
  averageRating: 4.25,
  outcomes: { completed: 3, skimmed: 1, abandoned: 1 },
  goal: { target: 24, reached: 3, metOn: null },
};

interface Call {
  path: string;
  key: string | undefined;
  query: URLSearchParams;
}

function fakeBookorbit(agent: MockAgent) {
  const calls: Call[] = [];
  agent
    .get(ORIGIN)
    .intercept({ path: () => true, method: () => true })
    .reply((options) => {
      const headers = (options.headers ?? {}) as Record<string, string>;
      const key = Object.entries(headers).find(([name]) => name.toLowerCase() === 'x-api-key')?.[1];
      const url = new URL(options.path, ORIGIN);
      calls.push({ path: url.pathname, key, query: url.searchParams });
      const json = (statusCode: number, body: unknown) => ({
        statusCode,
        data: JSON.stringify(body),
        responseOptions: { headers: { 'content-type': 'application/json' } },
      });
      if (key !== ADMIN_KEY && key !== PERSONAL_KEY) return json(401, { statusCode: 401 });
      switch (url.pathname) {
        case '/api/v1/auth/me':
          return json(200, { id: 1, username: 'reader', permissions: [] });
        case '/api/v1/user-statistics/nightstand':
          return json(200, NIGHTSTAND);
        case '/api/v1/books/16/audio-progress':
          return json(200, { bookId: 16, percentage: 73.4 });
        case '/api/v1/books/17/audio-progress':
          return json(500, { statusCode: 500 });
        case '/api/v1/dashboard/scrollers/up-next-in-series':
          return json(200, { books: UP_NEXT, total: null });
        case '/api/v1/reading-history':
          return json(200, HISTORY);
        case '/api/v1/reading-history/summary':
          return json(200, SUMMARY);
        case '/api/v1/books/12/thumbnail':
          return {
            statusCode: 200,
            data: Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
            responseOptions: { headers: { 'content-type': 'image/jpeg' } },
          };
        default:
          return json(404, { statusCode: 404 });
      }
    })
    .persist();
  return calls;
}

describe('« Mon BookOrbit » : livres du compte (#579)', () => {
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
    applyServicePatch(database.db, 'bookorbit', { url: ORIGIN, apiKey: ADMIN_KEY });
    await createUser(database, { email: EMAIL, password: PASSWORD, role: 'admin' });
    browser = new TestBrowser(() => app);
    expect((await browser.login({ email: EMAIL, password: PASSWORD })).statusCode).toBe(200);
  });

  afterEach(async () => {
    await app.close();
    await agent.close();
  });

  const saveKey = () => browser.post('/api/profil/bookorbit', { apiKey: PERSONAL_KEY });

  it('sans clé personnelle : 409 sur chaque route, sans appel à BookOrbit', async () => {
    for (const path of ['en-cours', 'series', 'historique', 'historique/bilan']) {
      const response = await browser.get(`/api/activite/mon-bookorbit/${path}`);
      expect(response.statusCode).toBe(409);
      expect(response.json()).toMatchObject({ code: 'BOOKORBIT_KEY_MISSING' });
    }
    expect(calls).toHaveLength(0);
  });

  it('livres en cours : clé personnelle, livre illisible écarté, gardés une minute', async () => {
    await saveKey();
    const response = await browser.get('/api/activite/mon-bookorbit/en-cours');
    expect(response.statusCode).toBe(200);
    expect(bookorbitNightstandSchema.parse(response.json())).toEqual({
      total: 7,
      books: [
        {
          id: 5,
          title: 'Pride and Prejudice',
          authors: ['Jane Austen'],
          seriesName: null,
          hasCover: true,
          coverVersion: 'v5',
          progress: 42.5,
          lastReadAt: '2026-12-13T09:02:09.675Z',
          medium: 'reading',
          timeLeftSeconds: 7200,
          stalled: false,
        },
        expect.objectContaining({ id: 16, progress: 73.4, timeLeftSeconds: 26_600 }),
        expect.objectContaining({ id: 17, progress: 0, timeLeftSeconds: null }),
      ],
    });
    // Avancement d'écoute lu avec la clé personnelle, pour les seuls livres audio.
    const audio = calls.filter((call) => call.path.endsWith('/audio-progress'));
    expect(new Set(audio.map((call) => call.path))).toEqual(
      new Set(['/api/v1/books/16/audio-progress', '/api/v1/books/17/audio-progress']),
    );
    expect(new Set(audio.map((call) => call.key))).toEqual(new Set([PERSONAL_KEY]));
    await browser.get('/api/activite/mon-bookorbit/en-cours');
    const reads = () => calls.filter((call) => call.path.endsWith('/nightstand'));
    expect(reads().map((call) => call.key)).toEqual([PERSONAL_KEY]);
    now += MINUTE + 1;
    await browser.get('/api/activite/mon-bookorbit/en-cours');
    expect(reads()).toHaveLength(2);
  });

  it('suite des séries : rayon `up-next-in-series` lu avec la clé personnelle', async () => {
    await saveKey();
    const response = await browser.get('/api/activite/mon-bookorbit/series');
    const { books } = bookorbitUpNextSchema.parse(response.json());
    expect(books).toMatchObject([{ id: 11, seriesName: 'Gothic Tales', seriesIndex: '2' }]);
    const shelf = calls.find((call) => call.path.endsWith('/up-next-in-series'));
    expect(shelf?.key).toBe(PERSONAL_KEY);
  });

  it('historique : toutes les fins par défaut, filtre, année et page transmis, jamais gardé', async () => {
    await saveKey();
    const response = await browser.get('/api/activite/mon-bookorbit/historique');
    expect(response.statusCode).toBe(200);
    const page = bookorbitHistoryPageSchema.parse(response.json());
    expect(page.items).toEqual([
      expect.objectContaining({
        id: 100,
        bookId: 12,
        hasCover: true,
        outcome: 'completed',
        readNumber: 2,
        progress: null,
        rating: 4.5,
      }),
      expect.objectContaining({
        id: 101,
        bookId: null,
        title: 'Retiré',
        hasCover: false,
        outcome: 'abandoned',
        progress: 23,
        readNumber: null,
      }),
    ]);
    expect(page.months).toEqual([{ month: '2026-12', reads: 1 }]);
    const first = calls.findLast((call) => call.path === '/api/v1/reading-history');
    expect(first?.key).toBe(PERSONAL_KEY);
    expect(Object.fromEntries(first?.query ?? [])).toEqual({
      outcomes: 'completed,skimmed,abandoned',
      sort: 'newest',
      offset: '0',
      limit: '50',
    });

    await browser.get(
      '/api/activite/mon-bookorbit/historique?year=2025&outcome=abandoned&offset=50',
    );
    const second = calls.findLast((call) => call.path === '/api/v1/reading-history');
    expect(Object.fromEntries(second?.query ?? [])).toMatchObject({
      outcomes: 'abandoned',
      offset: '50',
      year: '2025',
    });
    expect(calls.filter((call) => call.path === '/api/v1/reading-history')).toHaveLength(2);
    expect(
      (await browser.get('/api/activite/mon-bookorbit/historique?outcome=read')).statusCode,
    ).toBe(400);
  });

  it('bilan : année transmise, années triées, gardé par année', async () => {
    await saveKey();
    const response = await browser.get('/api/activite/mon-bookorbit/historique/bilan?year=2026');
    expect(bookorbitHistorySummarySchema.parse(response.json())).toEqual({
      year: 2026,
      years: [2026, 2025],
      reads: 3,
      rereads: 1,
      pages: 400,
      seconds: 36_000,
      averageRating: 4.25,
      outcomes: { completed: 3, skimmed: 1, abandoned: 1 },
      goal: { target: 24, reached: 3, metOn: null },
    });
    await browser.get('/api/activite/mon-bookorbit/historique/bilan?year=2026');
    await browser.get('/api/activite/mon-bookorbit/historique/bilan');
    const summaries = calls.filter((call) => call.path.endsWith('/summary'));
    expect(summaries.map((call) => call.query.get('year'))).toEqual(['2026', null]);
  });

  it('couverture : clé personnelle, cache immuable avec la version ; 404 sinon', async () => {
    await saveKey();
    const cover = await browser.get('/api/activite/mon-bookorbit/livres/12/couverture?t=v12');
    expect(cover.statusCode).toBe(200);
    expect(cover.headers['content-type']).toBe('image/jpeg');
    expect(cover.headers['cache-control']).toContain('immutable');
    const thumbnail = calls.find((call) => call.path === '/api/v1/books/12/thumbnail');
    expect(thumbnail?.key).toBe(PERSONAL_KEY);
    expect((await browser.get('/api/activite/mon-bookorbit/livres/7/couverture')).statusCode).toBe(
      404,
    );
  });
});
