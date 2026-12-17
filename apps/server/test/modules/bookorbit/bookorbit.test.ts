// SPDX-License-Identifier: AGPL-3.0-or-later
// BookOrbit (#507) : routes des widgets et de la tuile des Indicateurs
// (droits de lecture du service, livres normalisés, cache d'une minute),
// miniatures proxifiées (aucune URL BookOrbit dans la réponse), « Tester la
// connexion » (clé validée par `auth/me`, avertissements d'une clé en
// écriture ou administrateur), version pour le monitoring et statistiques de
// lecture de « Mon BookOrbit » avec la clé personnelle du compte (#527),
// sur une période (#578).

import {
  bookorbitPeriodStatsSchema,
  bookorbitReadingSchema,
  bookorbitReadingStatsSchema,
  bookorbitRecentSchema,
  bookorbitStatsSchema,
  serviceTestResponseSchema,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { MockAgent } from 'undici';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../../src/app';
import type { AppDatabase } from '../../../src/db/client';
import { readVersion } from '../../../src/modules/monitoring/versions';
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
const READ_KEY = 'bok_read';
const WRITE_KEY = 'bok_write';
const ADMIN_KEY = 'bok_admin';
/** Clé en écriture qui gère les demandes de livres (#509). */
const REQUESTS_KEY = 'bok_requests';
/** Clé en écriture qui envoie des fichiers, pour l'import des livres audio (#511). */
const UPLOAD_KEY = 'bok_upload';
/** Clé personnelle d'un compte, saisie dans son Profil (#527). */
const PERSONAL_KEY = 'bok_mine';
const MINUTE = 60_000;

const card = (id: number, overrides: Record<string, unknown> = {}) => ({
  id,
  libraryId: 1,
  status: 'present',
  title: `Book ${String(id)}`,
  authors: ['Author'],
  files: [{ id: id * 10, format: 'epub', role: 'primary', sizeBytes: 1000 }],
  readingProgress: null,
  readStatus: null,
  addedAt: `2026-12-1${String(id % 10)}T10:00:00.000Z`,
  coverVersion: `ebook:${String(id)}`,
  hasCover: true,
  ...overrides,
});
const reading = (percent: number, updatedAt: string) => ({
  readingProgress: percent,
  readStatus: { status: 'reading', source: 'auto', updatedAt },
});

const SHELVES: Record<string, unknown[]> = {
  'recently-added': [card(3), card(2, { status: 'missing' }), card(1, { hasCover: false })],
  'continue-reading': [card(1, reading(42.5, '2026-12-13T09:00:00Z'))],
  'continue-listening': [
    card(4, {
      files: [{ id: 40, format: 'm4b', role: 'primary', sizeBytes: 5000 }],
      ...reading(31.2, '2026-12-13T10:00:00Z'),
    }),
  ],
};

/** Calendrier de BookOrbit 3.13 (#574) : jours lus seulement, écoute à part. */
const CALENDAR = {
  period: {
    key: 'last-12-months',
    startDay: '2025-12-14',
    endDay: '2026-12-13',
    today: '2026-12-13',
    previousStartDay: '2024-12-14',
    previousEndDay: '2025-12-13',
    timezone: 'Europe/Paris',
  },
  days: [
    { day: '2026-12-09', readingSeconds: 1800, listeningSeconds: 0, sessionsCount: 1 },
    { day: '2026-12-11', readingSeconds: 2640, listeningSeconds: 0, sessionsCount: 1 },
    { day: '2026-12-12', readingSeconds: 600, listeningSeconds: 1500, sessionsCount: 2 },
    { day: '2026-12-13', readingSeconds: 2400, listeningSeconds: 0, sessionsCount: 1 },
  ],
  parts: [],
};

/** Période d'une année passée, pour les routes « My Reading » (#578). */
const YEAR_2025 = {
  key: '2025',
  startDay: '2025-01-01',
  endDay: '2025-12-31',
  today: '2026-12-13',
  previousStartDay: '2024-01-01',
  previousEndDay: '2024-12-31',
  timezone: 'Europe/Paris',
};
const funnel = { started: 6, reached25: 5, reached50: 4, reached75: 3, finished: 2 };
/** Routes de l'onglet « My Reading » de BookOrbit 3.13 (année 2025). */
const MY_READING: Record<string, unknown> = {
  'reading-year': {
    period: YEAR_2025,
    availableYears: [2026, 2025],
    totalSeconds: 90_000,
    previousTotalSeconds: 45_000,
    finishedCount: 9,
    goalBooks: 12,
    goalReachedOn: null,
    currentStreak: 3,
    longestStreak: 15,
    longestStreakEnd: '2025-07-20',
    daysRead: 80,
    daysElapsed: 365,
  },
  'reading-rhythm': {
    period: YEAR_2025,
    cells: [
      { dayOfWeek: 0, hour: 21, readingSeconds: 3600, listeningSeconds: 0, sessionsCount: 2 },
    ],
  },
  'genre-hours': {
    period: YEAR_2025,
    totalSeconds: 90_000,
    genres: [
      {
        name: 'Fantasy',
        seconds: 60_000,
        authors: [{ name: 'Robin Hobb', seconds: 60_000, books: [] }],
        moreAuthorsCount: 0,
        moreAuthorsSeconds: 0,
      },
    ],
    moreGenresCount: 0,
    moreGenresSeconds: 0,
  },
  'where-you-stop': {
    period: YEAR_2025,
    current: { all: funnel, reading: funnel, listening: funnel },
    previous: { all: funnel, reading: funnel, listening: funnel },
  },
  'session-length': {
    period: YEAR_2025,
    typicalSeconds: 1800,
    buckets: [{ bucket: 'medium', sessionsCount: 4, totalSeconds: 6000 }],
    weeks: [
      { weekStart: '2024-12-30', sessionsCount: 1, totalSeconds: 1200, typicalSeconds: 1200 },
    ],
  },
};

interface Call {
  method: string;
  path: string;
  key: string | undefined;
  query: string;
}

/** Faux BookOrbit 3.13 : clés en lecture, en écriture, administrateur. */
function fakeBookorbit(agent: MockAgent) {
  const calls: Call[] = [];
  agent
    .get(ORIGIN)
    .intercept({ path: () => true, method: () => true })
    .reply((options) => {
      const headers = (options.headers ?? {}) as Record<string, string>;
      const key = Object.entries(headers).find(([name]) => name.toLowerCase() === 'x-api-key')?.[1];
      const url = new URL(options.path, ORIGIN);
      calls.push({ method: options.method, path: url.pathname, key, query: url.search });
      const json = (statusCode: number, body: unknown) => ({
        statusCode,
        data: JSON.stringify(body),
        responseOptions: { headers: { 'content-type': 'application/json' } },
      });
      if (
        ![READ_KEY, WRITE_KEY, ADMIN_KEY, REQUESTS_KEY, UPLOAD_KEY, PERSONAL_KEY].includes(
          key ?? '',
        )
      ) {
        return json(401, { statusCode: 401, message: 'Invalid API key' });
      }
      if (options.method !== 'GET') {
        return key === READ_KEY
          ? json(403, { statusCode: 403, errorCode: 'API_KEY_READ_ONLY' })
          : json(400, { statusCode: 400, message: ['writes must be an array'] });
      }
      const shelf = /^\/api\/v1\/dashboard\/scrollers\/([a-z-]+)$/.exec(url.pathname)?.[1];
      if (shelf !== undefined) {
        const books = SHELVES[shelf] ?? [];
        return json(200, { books, total: books.length });
      }
      const myReading = /^\/api\/v1\/user-statistics\/([a-z-]+)$/.exec(url.pathname)?.[1];
      if (myReading !== undefined && MY_READING[myReading] !== undefined) {
        return json(200, MY_READING[myReading]);
      }
      const thumbnail = /^\/api\/v1\/books\/(\d+)\/thumbnail$/.exec(url.pathname)?.[1];
      if (thumbnail !== undefined) {
        return thumbnail === '3'
          ? {
              statusCode: 200,
              data: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 1]),
              responseOptions: { headers: { 'content-type': 'image/jpeg' } },
            }
          : json(404, { statusCode: 404, message: `No thumbnail for book ${thumbnail}` });
      }
      switch (url.pathname) {
        case '/api/v1/auth/me':
          return json(200, {
            id: 1,
            username: 'reader',
            isSuperuser: key === ADMIN_KEY,
            authenticationMethod: 'api_key',
            permissions:
              key === ADMIN_KEY
                ? ['*']
                : key === REQUESTS_KEY
                  ? ['book_request_access', 'manage_book_requests']
                  : key === UPLOAD_KEY
                    ? ['library_upload']
                    : [],
          });
        case '/api/v1/user-statistics/summary':
          return json(200, {
            trackedBooks: 4,
            startedBooks: 3,
            inProgressBooks: 2,
            completedBooks: 1,
            meanProgressPercent: 61.37,
          });
        case '/api/v1/user-statistics/reading-calendar':
          return json(
            200,
            url.searchParams.get('period') === '2025'
              ? { period: YEAR_2025, days: [], parts: [] }
              : CALENDAR,
          );
        case '/api/v1/app-info':
          return json(200, { version: 'v3.12.0', updateAvailable: false });
        case '/api/v1/libraries':
          return json(200, [
            { id: 2, name: 'Audiobooks' },
            { id: 1, name: 'Ebooks' },
          ]);
        case '/api/v1/libraries/1/stats':
          return json(200, { totalBooks: 3, totalSizeBytes: 3000, formatCounts: { epub: 3 } });
        case '/api/v1/libraries/2/stats':
          return json(200, {
            totalBooks: 2,
            totalSizeBytes: 9000,
            formatCounts: { m4b: 1, mp3: 1 },
          });
        default:
          return json(404, { statusCode: 404, message: `Cannot GET ${url.pathname}` });
      }
    })
    .persist();
  return calls;
}

describe('BookOrbit', () => {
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
    applyServicePatch(database.db, 'bookorbit', { url: ORIGIN, apiKey: READ_KEY });
    await createUser(database, { email: EMAIL, password: PASSWORD, role: 'admin' });
    browser = new TestBrowser(() => app);
    expect((await browser.login({ email: EMAIL, password: PASSWORD })).statusCode).toBe(200);
  });

  afterEach(async () => {
    await app.close();
    await agent.close();
  });

  it('livres récents : livres disparus écartés, clé en X-Api-Key', async () => {
    const response = await browser.get('/api/bookorbit/recent');
    expect(response.statusCode).toBe(200);
    const data = bookorbitRecentSchema.parse(response.json());
    expect(data.books.map((book) => book.id)).toEqual([3, 1]);
    expect(data.books[1]).toMatchObject({ kind: 'ebook', hasCover: false, progress: null });
    const shelf = calls.find((call) => call.path.endsWith('/recently-added'));
    expect(shelf?.key).toBe(READ_KEY);
    // Aucune URL ni clé de BookOrbit dans la réponse.
    expect(response.body).not.toContain('bookorbit.test');
    expect(response.body).not.toContain(READ_KEY);
  });

  it('lecture en cours : lectures et écoutes réunies, la plus récente d’abord', async () => {
    const data = bookorbitReadingSchema.parse((await browser.get('/api/bookorbit/reading')).json());
    expect(data.books).toMatchObject([
      { id: 4, kind: 'audiobook', format: 'm4b', progress: 31.2 },
      { id: 1, kind: 'ebook', progress: 42.5 },
    ]);
  });

  it('statistiques : bibliothèques réunies, livres audio par format', async () => {
    const data = bookorbitStatsSchema.parse((await browser.get('/api/bookorbit/stats')).json());
    expect(data).toEqual({ libraries: 2, books: 5, ebooks: 3, audiobooks: 2, sizeBytes: 12000 });
  });

  it('lectures gardées une minute', async () => {
    await browser.get('/api/bookorbit/recent');
    await browser.get('/api/bookorbit/recent');
    const count = () => calls.filter((call) => call.path.endsWith('/recently-added')).length;
    expect(count()).toBe(1);
    now += MINUTE + 1;
    await browser.get('/api/bookorbit/recent');
    expect(count()).toBe(2);
  });

  it('miniature proxifiée, cache immuable avec la version ; 404 sans couverture', async () => {
    const image = await browser.get('/api/bookorbit/books/3/thumbnail?t=ebook%3A3');
    expect(image.statusCode).toBe(200);
    expect(image.headers['content-type']).toBe('image/jpeg');
    expect(image.headers['cache-control']).toBe('private, max-age=31536000, immutable');
    expect(calls.at(-1)?.path).toBe('/api/v1/books/3/thumbnail');
    const plain = await browser.get('/api/bookorbit/books/3/thumbnail');
    expect(plain.headers['cache-control']).toBe('private, max-age=86400');
    expect((await browser.get('/api/bookorbit/books/1/thumbnail')).statusCode).toBe(404);
    expect((await browser.get('/api/bookorbit/books/abc/thumbnail')).statusCode).toBe(400);
  });

  it('droits : anonyme 401, sans droit 403, lecture suffisante', async () => {
    const anonymous = new TestBrowser(() => app);
    expect((await anonymous.get('/api/bookorbit/recent')).statusCode).toBe(401);
    demoteUser(database, EMAIL, {});
    expect((await browser.get('/api/bookorbit/recent')).statusCode).toBe(403);
    expect((await browser.get('/api/bookorbit/books/3/thumbnail')).statusCode).toBe(403);
    demoteUser(database, EMAIL, { bookorbit: 'read' });
    expect((await browser.get('/api/bookorbit/recent')).statusCode).toBe(200);
    expect((await browser.get('/api/bookorbit/stats')).statusCode).toBe(200);
  });

  it('non configuré : refusé sans appel à BookOrbit', async () => {
    applyServicePatch(database.db, 'bookorbit', { remove: true });
    const response = await browser.get('/api/bookorbit/recent');
    expect(response.statusCode).toBeGreaterThanOrEqual(400);
    expect(calls).toHaveLength(0);
  });

  describe('Tester la connexion', () => {
    const test = async (apiKey: string) =>
      serviceTestResponseSchema.parse(
        (await browser.post('/api/admin/settings/test/bookorbit', { apiKey })).json(),
      );

    it('clé en lecture : connecté, sans avertissement', async () => {
      const result = await test(READ_KEY);
      expect(result).toMatchObject({ ok: true, category: 'ok', service: 'BookOrbit' });
      expect(result.warnings).toBeUndefined();
      expect(calls.some((call) => call.path === '/api/v1/auth/me')).toBe(true);
    });

    it('clé en écriture ou administrateur : avertissements ; rien n’est écrit', async () => {
      expect((await test(WRITE_KEY)).warnings).toEqual(['key_write']);
      expect((await test(ADMIN_KEY)).warnings).toEqual(['key_write', 'key_admin']);
      // Écriture justifiée : la clé gère les demandes de livres (#509), ou
      // envoie les livres audio importés (#511).
      expect((await test(REQUESTS_KEY)).warnings).toBeUndefined();
      expect((await test(UPLOAD_KEY)).warnings).toBeUndefined();
      // La seule écriture tentée est le PUT à corps vide, refusé par la validation.
      const writes = calls.filter((call) => call.method !== 'GET');
      expect(writes.every((call) => call.path === '/api/v1/reading-progress')).toBe(true);
    });

    it('clé inconnue : authentification refusée', async () => {
      expect(await test('bok_nope')).toMatchObject({ ok: false, category: 'auth', http: 401 });
    });
  });

  describe('« Mon BookOrbit » : clé personnelle du compte (#527)', () => {
    const saveKey = (apiKey: string) => browser.post('/api/profil/bookorbit', { apiKey });

    it('clé vérifiée par `auth/me` puis enregistrée, jamais renvoyée ; retirée', async () => {
      expect((await browser.get('/api/profil/bookorbit')).json()).toEqual({
        hasKey: false,
        account: null,
        problem: null,
      });
      const refused = await saveKey('bok_nope');
      expect(refused.statusCode).toBe(400);
      expect(refused.json()).toMatchObject({ code: 'BOOKORBIT_KEY_INVALID' });
      expect((await browser.get('/api/profil/bookorbit')).json()).toMatchObject({ hasKey: false });

      const saved = await saveKey(` ${PERSONAL_KEY} `);
      expect(saved.statusCode).toBe(200);
      expect(saved.json()).toEqual({ hasKey: true, account: 'reader', problem: null });
      expect(calls.at(-1)).toMatchObject({ path: '/api/v1/auth/me', key: PERSONAL_KEY });
      const status = await browser.get('/api/profil/bookorbit');
      expect(status.json()).toEqual({ hasKey: true, account: 'reader', problem: null });
      expect(status.body).not.toContain(PERSONAL_KEY);
      const bootstrap = await browser.get('/api/bootstrap');
      expect(bootstrap.json()).toMatchObject({
        services: { bookorbitPersonal: true, myBookorbit: true },
      });
      expect(bootstrap.body).not.toContain(PERSONAL_KEY);

      expect((await browser.post('/api/profil/bookorbit/delete')).json()).toMatchObject({
        hasKey: false,
      });
      expect((await browser.get('/api/bootstrap')).json()).toMatchObject({
        services: { myBookorbit: false },
      });
      expect((await browser.get('/api/activite/mon-bookorbit')).json()).toMatchObject({
        code: 'BOOKORBIT_KEY_MISSING',
      });
    });

    it('statistiques lues avec la clé du compte : résumé, semaine et série de jours', async () => {
      await saveKey(PERSONAL_KEY);
      const response = await browser.get('/api/activite/mon-bookorbit');
      expect(response.statusCode).toBe(200);
      const data = bookorbitReadingStatsSchema.parse(response.json());
      expect(data).toMatchObject({
        books: { tracked: 4, started: 3, inProgress: 2, completed: 1 },
        meanProgress: 61.4,
        todaySeconds: 2400,
        weekSeconds: 8940,
        previousWeekSeconds: 0,
        currentStreak: 3,
        longestStreak: 3,
        activeDays: 4,
      });
      expect(data.days).toHaveLength(365);
      expect(data.days.at(-1)).toEqual({ day: '2026-12-13', seconds: 2400, sessions: 1 });
      expect(data.days.at(-2)).toEqual({ day: '2026-12-12', seconds: 2100, sessions: 2 });
      const calendar = calls.find((call) => call.path.endsWith('/reading-calendar'));
      expect(calendar).toMatchObject({ key: PERSONAL_KEY, query: '?period=last-12-months' });
      expect(response.body).not.toContain('bookorbit.test');
      // Gardées une minute ; une nouvelle clé les relit.
      await browser.get('/api/activite/mon-bookorbit');
      const summaries = () => calls.filter((call) => call.path.endsWith('/summary'));
      expect(summaries()).toHaveLength(1);
      await saveKey(WRITE_KEY);
      await browser.get('/api/activite/mon-bookorbit');
      expect(summaries().map((call) => call.key)).toEqual([PERSONAL_KEY, WRITE_KEY]);
    });

    it('statistiques d’une période (#578) : six routes, période transmise, gardées par période', async () => {
      expect((await browser.get('/api/activite/mon-bookorbit/periode')).json()).toMatchObject({
        code: 'BOOKORBIT_KEY_MISSING',
      });
      await saveKey(PERSONAL_KEY);
      expect(
        (await browser.get('/api/activite/mon-bookorbit/periode?period=12-mois')).statusCode,
      ).toBe(400);
      const response = await browser.get('/api/activite/mon-bookorbit/periode?period=2025');
      expect(response.statusCode).toBe(200);
      const data = bookorbitPeriodStatsSchema.parse(response.json());
      expect(data).toMatchObject({
        period: { key: '2025', startDay: '2025-01-01', endDay: '2025-12-31', today: '2026-12-13' },
        years: [2026, 2025],
        summary: { totalSeconds: 90_000, finished: 9, goalBooks: 12, longestStreak: 15 },
        rhythm: [{ weekday: 6, hour: 21, readingSeconds: 3600, sessions: 2 }],
        genres: { items: [{ name: 'Fantasy', authors: [{ name: 'Robin Hobb' }] }] },
        stops: { current: { all: { started: 6, finished: 2 } } },
        sessions: { typicalSeconds: 1800 },
      });
      // Année passée : jusqu'au 31 décembre, pas jusqu'à aujourd'hui.
      expect(data.days).toHaveLength(365);
      expect(data.days.at(-1)?.day).toBe('2025-12-31');
      const periodCalls = calls.filter((call) => call.query === '?period=2025');
      expect(periodCalls.map((call) => call.path.split('/').at(-1)).sort()).toEqual([
        'genre-hours',
        'reading-calendar',
        'reading-rhythm',
        'reading-year',
        'session-length',
        'where-you-stop',
      ]);
      expect(periodCalls.every((call) => call.key === PERSONAL_KEY)).toBe(true);
      expect(response.body).not.toContain('bookorbit.test');
      // Gardées une minute par période ; une autre période se lit à part.
      await browser.get('/api/activite/mon-bookorbit/periode?period=2025');
      const years = () => calls.filter((call) => call.path.endsWith('/reading-year'));
      expect(years()).toHaveLength(1);
      await browser.get('/api/activite/mon-bookorbit/periode');
      expect(years().map((call) => call.query)).toEqual(['?period=2025', '?period=last-12-months']);
    });

    it('niveau personnel : clé et statistiques, sans les pages de BookOrbit', async () => {
      demoteUser(database, EMAIL, {});
      expect((await browser.get('/api/profil/bookorbit')).statusCode).toBe(403);
      expect((await saveKey(PERSONAL_KEY)).statusCode).toBe(403);
      expect((await browser.get('/api/bootstrap')).json()).toMatchObject({
        services: { bookorbitPersonal: false, myBookorbit: false },
      });

      demoteUser(database, EMAIL, { bookorbit: 'personal' });
      expect((await saveKey(PERSONAL_KEY)).statusCode).toBe(200);
      expect((await browser.get('/api/activite/mon-bookorbit')).statusCode).toBe(200);
      // Les lectures de la clé de l'administration exigent toujours la lecture.
      expect((await browser.get('/api/bookorbit/recent')).statusCode).toBe(403);
      const { services } = (await browser.get('/api/bootstrap')).json<{
        services: { states: Record<string, { configured: boolean }>; myBookorbit: boolean };
      }>();
      expect(services.states.bookorbit?.configured).toBe(false);
      expect(services.myBookorbit).toBe(true);
      const dashboard = (await browser.get('/api/tableau-de-bord')).json<{
        configured: Record<string, boolean>;
      }>();
      expect(dashboard.configured).toMatchObject({ bookorbit: false, myBookorbit: true });
    });
  });

  it('version pour le monitoring (`app-info`)', async () => {
    expect(
      await readVersion(app, { key: 'bookorbit', service: 'bookorbit', instance: null, name: '' }),
    ).toBe('v3.12.0');
  });
});
