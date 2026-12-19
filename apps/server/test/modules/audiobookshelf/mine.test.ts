// SPDX-License-Identifier: AGPL-3.0-or-later
// « Mon Audiobookshelf » (#619) : clé personnelle du compte (vérifiée par
// `/api/me` avant d'être enregistrée, jamais renvoyée, retirée), statistiques
// calculées sur les sessions lues avec cette clé (toutes les pages, gardées
// une minute), période, écoutes en cours, livres terminés, couverture, et
// niveau d'accès `personal` (sans les pages ni les widgets d'Audiobookshelf).

import {
  audiobookshelfHistorySchema,
  audiobookshelfInProgressSchema,
  audiobookshelfListeningStatsSchema,
  audiobookshelfPeriodStatsSchema,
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
const ADMIN_KEY = 'abs_admin';
const PERSONAL_KEY = 'abs_personal_listener';
const LEGACY_TOKEN = 'legacy-session-token';
const MINUTE = 60_000;
const BOOK = '4be7eaf8-33e6-43f7-ad49-e97f406f7b5f';
const FINISHED = 'c094c69f-7e8d-4f00-8ad4-5e8bda0b48e6';

/** Instant local (mois de 1 à 12) : le test ne dépend pas du fuseau. */
const at = (y: number, m: number, d: number, h = 8) => new Date(y, m - 1, d, h).getTime();

function rawSession(id: string, itemId: string, startedAt: number, seconds: number, type = 'book') {
  return {
    id,
    mediaType: type,
    libraryItemId: itemId,
    mediaMetadata: { title: 'Wayfarers', authors: [{ name: 'Becky Chambers' }], genres: ['SF'] },
    displayAuthor: 'Becky Chambers',
    timeListening: seconds,
    startedAt,
    updatedAt: startedAt + seconds * 1000,
  };
}

/** Sessions du compte, deux pages de 500 au plus (la seconde, courte). */
const SESSIONS = [
  rawSession('s1', BOOK, at(2026, 12, 19, 7), 600),
  rawSession('s2', BOOK, at(2026, 12, 18, 21), 1800),
  rawSession('p1', 'episode', at(2026, 12, 18, 22), 900, 'podcast'),
  rawSession('s3', FINISHED, at(2026, 12, 17, 21), 3600),
];

function libraryItem(id: string, title: string) {
  return {
    id,
    libraryId: 'lib-books',
    path: `/audiobooks/${title}`,
    mediaType: 'book',
    addedAt: 1000,
    updatedAt: 2000,
    media: {
      metadata: { title, authorName: 'Becky Chambers' },
      coverPath: `/metadata/items/${id}/cover.jpg`,
      numAudioFiles: 1,
      duration: 36000,
    },
  };
}

interface Call {
  path: string;
  key: string | undefined;
  query: URLSearchParams;
}

function fakeAudiobookshelf(agent: MockAgent) {
  const calls: Call[] = [];
  agent
    .get(ORIGIN)
    .intercept({ path: () => true, method: () => true })
    .reply((options) => {
      const headers = (options.headers ?? {}) as Record<string, string>;
      const key = Object.entries(headers)
        .find(([name]) => name.toLowerCase() === 'authorization')?.[1]
        ?.replace(/^Bearer /, '');
      const url = new URL(options.path, ORIGIN);
      calls.push({ path: url.pathname, key, query: url.searchParams });
      const json = (body: unknown) => ({
        statusCode: 200,
        data: JSON.stringify(body),
        responseOptions: { headers: { 'content-type': 'application/json' } },
      });
      if (key !== ADMIN_KEY && key !== PERSONAL_KEY) {
        return { statusCode: 401, data: 'Unauthorized' };
      }
      const personal = key === PERSONAL_KEY;
      if (url.pathname === '/api/me') {
        return json({
          id: 'u1',
          username: personal ? 'listener' : 'root',
          type: personal ? 'user' : 'root',
          token: LEGACY_TOKEN,
          permissions: {},
          mediaProgress: personal
            ? [
                { libraryItemId: BOOK, episodeId: null, progress: 0.4, lastUpdate: 5000 },
                {
                  libraryItemId: FINISHED,
                  episodeId: null,
                  progress: 1,
                  isFinished: true,
                  finishedAt: at(2026, 12, 18, 23),
                },
              ]
            : [],
        });
      }
      if (url.pathname === '/api/me/listening-sessions') {
        const page = Number(url.searchParams.get('page'));
        const size = Number(url.searchParams.get('itemsPerPage'));
        const all = personal ? SESSIONS : [];
        // Deux pages annoncées : la première porte tout, la seconde est vide.
        return json({
          total: all.length,
          numPages: 2,
          page,
          itemsPerPage: size,
          sessions: page === 0 ? all : [],
        });
      }
      if (url.pathname === '/api/libraries') {
        return json({ libraries: [{ id: 'lib-books', name: 'Books', mediaType: 'book' }] });
      }
      if (url.pathname === '/api/libraries/lib-books/items') {
        return json({ results: [libraryItem(FINISHED, 'Ancillary Justice')], total: 1 });
      }
      if (url.pathname === '/api/me/items-in-progress') {
        return json({
          libraryItems: [{ ...libraryItem(BOOK, 'Wayfarers'), progressLastUpdate: 5000 }],
        });
      }
      if (url.pathname === `/api/items/${BOOK}/cover`) {
        return {
          statusCode: 200,
          data: Buffer.from([0x52, 0x49, 0x46, 0x46]),
          responseOptions: { headers: { 'content-type': 'image/webp' } },
        };
      }
      return { statusCode: 404, data: 'Not Found' };
    })
    .persist();
  return calls;
}

describe('« Mon Audiobookshelf » (#619)', () => {
  let database: AppDatabase;
  let agent: MockAgent;
  let app: FastifyInstance;
  let browser: TestBrowser;
  let calls: Call[];
  let now: number;

  const saveKey = (apiKey: string) => browser.post('/api/profil/audiobookshelf', { apiKey });

  beforeEach(async () => {
    now = at(2026, 12, 19, 10);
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
    applyServicePatch(database.db, 'audiobookshelf', { url: ORIGIN, apiKey: ADMIN_KEY });
    await createUser(database, { email: EMAIL, password: PASSWORD, role: 'admin' });
    browser = new TestBrowser(() => app);
    expect((await browser.login({ email: EMAIL, password: PASSWORD })).statusCode).toBe(200);
  });

  afterEach(async () => {
    await app.close();
    await agent.close();
  });

  it('clé vérifiée par `/api/me` puis enregistrée, jamais renvoyée ; retirée', async () => {
    expect((await browser.get('/api/profil/audiobookshelf')).json()).toEqual({
      hasKey: false,
      account: null,
      problem: null,
    });
    const refused = await saveKey('abs_nope');
    expect(refused.statusCode).toBe(400);
    expect(refused.json()).toMatchObject({ code: 'AUDIOBOOKSHELF_KEY_INVALID' });

    const saved = await saveKey(` ${PERSONAL_KEY} `);
    expect(saved.json()).toEqual({ hasKey: true, account: 'listener', problem: null });
    expect(calls.at(-1)).toMatchObject({ path: '/api/me', key: PERSONAL_KEY });
    const status = await browser.get('/api/profil/audiobookshelf');
    expect(status.json()).toEqual({ hasKey: true, account: 'listener', problem: null });
    expect(status.body).not.toContain(PERSONAL_KEY);
    expect(status.body).not.toContain(LEGACY_TOKEN);
    const bootstrap = await browser.get('/api/bootstrap');
    expect(bootstrap.json()).toMatchObject({
      services: { audiobookshelfPersonal: true, myAudiobookshelf: true },
    });
    expect(bootstrap.body).not.toContain(PERSONAL_KEY);

    expect((await browser.post('/api/profil/audiobookshelf/delete')).json()).toMatchObject({
      hasKey: false,
    });
    expect((await browser.get('/api/bootstrap')).json()).toMatchObject({
      services: { myAudiobookshelf: false },
    });
  });

  it('sans clé personnelle : 409 sur chaque route, sans appel à Audiobookshelf', async () => {
    for (const path of [
      '/api/activite/mon-audiobookshelf',
      '/api/activite/mon-audiobookshelf/periode',
      '/api/activite/mon-audiobookshelf/en-cours',
      '/api/activite/mon-audiobookshelf/historique',
      `/api/activite/mon-audiobookshelf/livres/${BOOK}/couverture`,
    ]) {
      const response = await browser.get(path);
      expect(response.statusCode).toBe(409);
      expect(response.json()).toMatchObject({ code: 'AUDIOBOOKSHELF_KEY_MISSING' });
    }
    expect(calls).toHaveLength(0);
  });

  it('statistiques : sessions lues avec la clé du compte, toutes les pages, gardées une minute', async () => {
    await saveKey(PERSONAL_KEY);
    const response = await browser.get('/api/activite/mon-audiobookshelf');
    expect(response.statusCode).toBe(200);
    const data = audiobookshelfListeningStatsSchema.parse(response.json());
    expect(data).toMatchObject({
      books: { inProgress: 1, completed: 1 },
      meanProgress: 40,
      todaySeconds: 600,
      weekSeconds: 6000,
      currentStreak: 3,
      activeDays: 3,
    });
    const pages = calls.filter((call) => call.path === '/api/me/listening-sessions');
    expect(pages.map((call) => call.query.get('page'))).toEqual(['0', '1']);
    expect(pages.every((call) => call.key === PERSONAL_KEY)).toBe(true);
    expect(pages[0]?.query.get('itemsPerPage')).toBe('500');

    // La période reprend les sessions gardées.
    const period = audiobookshelfPeriodStatsSchema.parse(
      (await browser.get('/api/activite/mon-audiobookshelf/periode?period=2026')).json(),
    );
    expect(period.summary).toMatchObject({ totalSeconds: 6000, finished: 1, daysRead: 3 });
    expect(period.rhythm.every((cell) => cell.readingSeconds === 0)).toBe(true);
    expect(calls.filter((call) => call.path === '/api/me/listening-sessions')).toHaveLength(2);
    now += MINUTE + 1;
    await browser.get('/api/activite/mon-audiobookshelf');
    expect(calls.filter((call) => call.path === '/api/me/listening-sessions')).toHaveLength(4);
    expect(
      (await browser.get('/api/activite/mon-audiobookshelf/periode?period=nope')).statusCode,
    ).toBe(400);
  });

  it('en cours et terminés : clé du compte, temps d’écoute, aucun chemin du serveur', async () => {
    await saveKey(PERSONAL_KEY);
    const current = await browser.get('/api/activite/mon-audiobookshelf/en-cours');
    expect(audiobookshelfInProgressSchema.parse(current.json()).books).toMatchObject([
      { id: BOOK, title: 'Wayfarers', progress: 40 },
    ]);
    const history = await browser.get('/api/activite/mon-audiobookshelf/historique');
    expect(audiobookshelfHistorySchema.parse(history.json()).books).toEqual([
      {
        id: FINISHED,
        title: 'Ancillary Justice',
        author: 'Becky Chambers',
        progress: 100,
        hasCover: true,
        coverVersion: '2000',
        addedAt: new Date(1000).toISOString(),
        listenedAt: null,
        finishedAt: new Date(at(2026, 12, 18, 23)).toISOString(),
        durationSeconds: 36000,
        listenedSeconds: 3600,
      },
    ]);
    const filter = calls.find((call) => call.path === '/api/libraries/lib-books/items');
    expect(filter?.key).toBe(PERSONAL_KEY);
    expect(filter?.query.get('filter')).toBe(
      `progress.${Buffer.from('finished').toString('base64')}`,
    );
    for (const body of [current.body, history.body]) {
      expect(body).not.toContain('/audiobooks/');
      expect(body).not.toContain('/metadata/');
      expect(body).not.toContain('audiobookshelf.test');
    }
  });

  it('couverture : clé personnelle, cache immuable avec la version ; 404 sinon', async () => {
    await saveKey(PERSONAL_KEY);
    const image = await browser.get(
      `/api/activite/mon-audiobookshelf/livres/${BOOK}/couverture?t=2000`,
    );
    expect(image.statusCode).toBe(200);
    expect(image.headers['cache-control']).toBe('private, max-age=31536000, immutable');
    expect(calls.at(-1)).toMatchObject({ path: `/api/items/${BOOK}/cover`, key: PERSONAL_KEY });
    expect(
      (await browser.get('/api/activite/mon-audiobookshelf/livres/other/couverture')).statusCode,
    ).toBe(404);
  });

  it('niveau personnel : clé et statistiques, sans les pages ni les widgets', async () => {
    demoteUser(database, EMAIL, {});
    expect((await browser.get('/api/profil/audiobookshelf')).statusCode).toBe(403);
    expect((await saveKey(PERSONAL_KEY)).statusCode).toBe(403);
    expect((await browser.get('/api/bootstrap')).json()).toMatchObject({
      services: { audiobookshelfPersonal: false, myAudiobookshelf: false },
    });

    demoteUser(database, EMAIL, { audiobookshelf: 'personal' });
    expect((await saveKey(PERSONAL_KEY)).statusCode).toBe(200);
    expect((await browser.get('/api/activite/mon-audiobookshelf')).statusCode).toBe(200);
    expect((await browser.get('/api/audiobookshelf/recent')).statusCode).toBe(403);
    const { services } = (await browser.get('/api/bootstrap')).json<{
      services: { states: Record<string, { configured: boolean }>; myAudiobookshelf: boolean };
    }>();
    expect(services.states.audiobookshelf?.configured).toBe(false);
    expect(services.myAudiobookshelf).toBe(true);
    const dashboard = (await browser.get('/api/tableau-de-bord')).json<{
      configured: Record<string, boolean>;
    }>();
    expect(dashboard.configured).toMatchObject({ audiobookshelf: false, myAudiobookshelf: true });
  });
});
