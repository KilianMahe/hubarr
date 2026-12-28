// SPDX-License-Identifier: AGPL-3.0-or-later
// Routes de Découvrir (Vikunja #298) : clé personnelle du compte seulement,
// état gardé une minute quand Discover est utilisable, réponses gardées de
// BookOrbit sans curseur, reprise du début après un curseur périmé, couverture
// relayée, droits de lecture du service. Actions (Vikunja #302) : corps
// transmis, refus traduits, droit d'écriture, option des demandes.

import {
  bookorbitDiscoverHiddenSchema,
  bookorbitDiscoverPageSchema,
  bookorbitDiscoverRequestStatesSchema,
  bookorbitDiscoverStatusSchema,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { MockAgent } from 'undici';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../../src/app';
import type { AppDatabase } from '../../../src/db/client';
import { savePersonalKey } from '../../../src/modules/books/personal';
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
const PERSONAL_KEY = 'bok_mine';
const BASE = '/api/livres/bookorbit';
const CURSOR = 'a1b2c3d4e5f60718.1';
const STALE = '0000000000000000.1';

const WORK = {
  key: 'k',
  title: 'Carmilla',
  authors: ['Sheridan Le Fanu'],
  cover: null,
  square: true,
  links: [{ source: 'audible', id: 'B0' }],
  seriesName: null,
  seriesIndex: null,
};

interface Call {
  path: string;
  query: string;
  key: string | undefined;
}

describe('BookOrbit : Découvrir', () => {
  let database: AppDatabase;
  let agent: MockAgent;
  let app: FastifyInstance;
  let browser: TestBrowser;
  let userId: number;
  let calls: Call[];
  let statusCode: number;
  let now: number;
  let writes: { method: string; path: string; body: unknown }[];
  /** Refus de BookOrbit à toute écriture ; `null` : acceptée. */
  let refusal: { status: number; body: object } | null;

  beforeEach(async () => {
    now = Date.UTC(2026, 11, 28, 12);
    statusCode = 200;
    calls = [];
    writes = [];
    refusal = null;
    database = await createTestDatabase();
    agent = new MockAgent();
    agent.disableNetConnect();
    agent
      .get(ORIGIN)
      .intercept({ path: () => true, method: 'GET' })
      .reply((options) => {
        const url = new URL(options.path, ORIGIN);
        const headers = (options.headers ?? {}) as Record<string, string>;
        const key = headers['x-api-key'] ?? headers.authorization?.replace('Bearer ', '');
        calls.push({ path: url.pathname, query: url.search, key });
        const json = (code: number, data: unknown) => ({
          statusCode: code,
          data: JSON.stringify(data),
          responseOptions: { headers: { 'content-type': 'application/json' } },
        });
        const suggestions = [{ workKey: 'k', title: 'Carmilla', authors: [] }];
        switch (url.pathname) {
          case '/api/v1/discover/status':
            return json(statusCode, {
              enabled: true,
              book: true,
              dashboard: true,
              sources: ['audible'],
            });
          case '/api/v1/auth/me':
            return json(200, {
              settings: { discoveryAcknowledged: true },
              permissions: ['book_request_access'],
            });
          case '/api/v1/discover/library':
            return url.searchParams.get('cursor') === STALE
              ? json(409, { message: 'changed' })
              : json(200, { suggestions, outcome: 'ok', partial: false });
          case '/api/v1/discover/saved':
          case '/api/v1/discover/hidden':
            return json(200, { works: suggestions });
          case '/api/v1/discover/mutes':
            return json(200, [{ kind: 'author', name: 'Bram Stoker' }]);
          case '/api/v1/discover/releases':
          case '/api/v1/discover/books/5':
            return json(200, { suggestions, outcome: 'ok', partial: false });
          case '/api/v1/discover/covers/audible/51+abc':
          case '/api/v1/discover/covers/audible/51%2Babc':
            return {
              statusCode: 200,
              data: Buffer.from([0xff, 0xd8, 0xff]),
              responseOptions: { headers: { 'content-type': 'image/jpeg' } },
            };
          default:
            return json(404, { message: 'Not found' });
        }
      })
      .persist();
    const written = (method: string) =>
      agent
        .get(ORIGIN)
        .intercept({ path: () => true, method })
        .reply((options) => {
          const json = (code: number, data: unknown) => ({
            statusCode: code,
            data: data === null ? '' : JSON.stringify(data),
            responseOptions: { headers: { 'content-type': 'application/json' } },
          });
          if (options.path === '/api/v1/reading-progress') return json(400, {});
          const body: unknown = JSON.parse(options.body as string);
          writes.push({ method, path: options.path, body });
          if (refusal !== null) return json(refusal.status, refusal.body);
          if (options.path === '/api/v1/book-requests/availability') {
            const { items } = body as { items: unknown[] };
            return json(
              200,
              items.map(() => ({ existingRequestStatus: 'pending', alreadySubscribed: true })),
            );
          }
          return options.path === '/api/v1/book-requests'
            ? json(201, { request: { id: 9, status: 'pending' }, subscribed: false })
            : json(204, null);
        })
        .persist();
    written('PUT');
    written('POST');
    app = buildApp({
      database,
      dataDir: UNUSED_DATA_DIR,
      dispatcher: agent,
      now: () => now,
      watchSyncIntervalMs: 0,
      ...noDns,
    });
    applyServicePatch(database.db, 'bookorbit', { url: ORIGIN, apiKey: 'bok_shared' });
    userId = await createUser(database, { email: EMAIL, password: PASSWORD, role: 'admin' });
    browser = new TestBrowser(() => app);
    expect((await browser.login({ email: EMAIL, password: PASSWORD })).statusCode).toBe(200);
    savePersonalKey(database.db, 'bookorbit', userId, PERSONAL_KEY);
    calls.length = 0;
  });

  afterEach(async () => {
    await app.close();
    await agent.close();
  });

  const status = async () =>
    bookorbitDiscoverStatusSchema.parse((await browser.get(`${BASE}/decouvrir/etat`)).json());

  it('sans clé personnelle : état expliqué, listes refusées, BookOrbit non appelé', async () => {
    savePersonalKey(database.db, 'bookorbit', userId, null);
    expect((await status()).state).toBe('no_key');
    for (const path of ['decouvrir', '5/decouvrir', 'decouvrir/couvertures/audible/51abc']) {
      const response = await browser.get(`${BASE}/${path}`);
      expect(response.statusCode).toBe(409);
      expect(response.json()).toMatchObject({ code: 'BOOKORBIT_KEY_MISSING' });
    }
    expect(calls).toEqual([]);
  });

  it('état utilisable gardé une minute, avec la clé personnelle', async () => {
    expect(await status()).toEqual({
      state: 'ready',
      sources: ['audible'],
      forYou: true,
      book: true,
      canMark: true,
      canRequest: true,
    });
    expect(calls.map((call) => call.key)).toEqual([PERSONAL_KEY, PERSONAL_KEY]);
    await status();
    expect(calls).toHaveLength(2);
    now += 60_001;
    await status();
    expect(calls).toHaveLength(4);
  });

  it('empêchement relu à chaque essai', async () => {
    statusCode = 403;
    expect((await status()).state).toBe('no_permission');
    statusCode = 200;
    expect((await status()).state).toBe('ready');
  });

  it('listes : réponses gardées sans curseur, recherche avec', async () => {
    const response = await browser.get(`${BASE}/decouvrir`);
    expect(response.statusCode).toBe(200);
    expect(bookorbitDiscoverPageSchema.parse(response.json()).suggestions).toHaveLength(1);
    expect(calls.at(-1)).toEqual({
      path: '/api/v1/discover/library',
      query: '?cached=true',
      key: PERSONAL_KEY,
    });
    await browser.get(`${BASE}/decouvrir?list=releases`);
    expect(calls.at(-1)).toMatchObject({
      path: '/api/v1/discover/releases',
      query: '?cached=true',
    });
    await browser.get(`${BASE}/decouvrir?cursor=${CURSOR}`);
    expect(calls.at(-1)?.query).toBe(`?cursor=${CURSOR}`);
    expect((await browser.get(`${BASE}/decouvrir?cursor=../x`)).statusCode).toBe(400);
    await browser.get(`${BASE}/decouvrir?list=saved&cursor=50`);
    expect(calls.at(-1)).toMatchObject({ path: '/api/v1/discover/saved', query: '?offset=50' });
    expect((await browser.get(`${BASE}/decouvrir?list=saved&cursor=${CURSOR}`)).statusCode).toBe(
      400,
    );
  });

  it('curseur périmé : la liste repart du début', async () => {
    const response = await browser.get(`${BASE}/decouvrir?cursor=${STALE}`);
    expect(response.json()).toMatchObject({ restarted: true, outcome: 'ok' });
    expect(calls.map((call) => call.query)).toEqual([`?cursor=${STALE}`, '']);
  });

  it('suggestions d’un livre, 404 pour un livre inconnu', async () => {
    expect((await browser.get(`${BASE}/5/decouvrir`)).statusCode).toBe(200);
    expect((await browser.get(`${BASE}/6/decouvrir`)).statusCode).toBe(404);
  });

  it('couverture relayée ; site ou nom d’image inattendu refusé', async () => {
    const cover = await browser.get(`${BASE}/decouvrir/couvertures/audible/51%2Babc`);
    expect(cover.statusCode).toBe(200);
    expect(cover.headers['content-type']).toBe('image/jpeg');
    expect(cover.headers['cache-control']).toBe('private, max-age=86400');
    expect((await browser.get(`${BASE}/decouvrir/couvertures/autre/51abc`)).statusCode).toBe(400);
    expect((await browser.get(`${BASE}/decouvrir/couvertures/audible/a%2F..%2Fb`)).statusCode).toBe(
      400,
    );
  });

  it('droit de lecture sur BookOrbit exigé', async () => {
    demoteUser(database, EMAIL, { bookorbit: 'personal' });
    expect((await browser.get(`${BASE}/decouvrir/etat`)).statusCode).toBe(403);
    demoteUser(database, EMAIL, { bookorbit: 'read' });
    expect((await browser.get(`${BASE}/decouvrir/etat`)).statusCode).toBe(200);
  });

  const send = (path: string, payload: object) =>
    browser.post(`${BASE}/decouvrir/${path}`, payload);

  it('enregistrer, masquer et rétablir : corps transmis à BookOrbit', async () => {
    expect((await send('enregistrer', { saved: true, work: WORK })).json()).toEqual({ ok: true });
    await send('masquer', { hidden: true, reason: 'read', work: WORK });
    await send('masquer', { hidden: false, work: WORK });
    await send('ignorer', { kind: 'author', name: 'Bram Stoker', muted: true });
    expect(writes).toMatchObject([
      {
        path: '/api/v1/discover/saved',
        body: { workKey: 'k', saved: true, work: { title: 'Carmilla' } },
      },
      { path: '/api/v1/discover/dismissal', body: { dismissed: true, reason: 'read' } },
      { path: '/api/v1/discover/dismissal', body: { workKey: 'k', dismissed: false } },
      { path: '/api/v1/discover/mute', body: { kind: 'author', name: 'Bram Stoker', muted: true } },
    ]);
    expect(writes.every(({ method }) => method === 'PUT')).toBe(true);
    expect(writes[2]?.body).not.toHaveProperty('work');
    expect(
      (await send('enregistrer', { saved: true, work: { ...WORK, links: [] } })).statusCode,
    ).toBe(400);
  });

  it('livres, auteurs et séries masqués', async () => {
    const response = await browser.get(`${BASE}/decouvrir/masques`);
    expect(bookorbitDiscoverHiddenSchema.parse(response.json())).toMatchObject({
      books: [{ reason: 'hidden', suggestion: { title: 'Carmilla' } }],
      mutes: [{ kind: 'author', name: 'Bram Stoker' }],
    });
    const next = await browser.get(`${BASE}/decouvrir/masques?offset=50`);
    expect(next.json()).toMatchObject({ mutes: [] });
  });

  it('demander un livre, et demandes déjà faites lues par lots', async () => {
    const requested = await send('demander', { work: WORK, kind: 'audiobook' });
    expect(requested.json()).toEqual({ status: 'pending', joined: false });
    expect(writes[0]?.body).toMatchObject({ mediaKind: 'audiobook', providerId: 'B0' });

    const works = Array.from({ length: 30 }, (_, index) => ({ ...WORK, key: String(index) }));
    const { states } = bookorbitDiscoverRequestStatesSchema.parse(
      (await send('demandes/etat', { works })).json(),
    );
    expect(states).toHaveLength(30);
    expect(states[29]).toMatchObject({ key: '29', ebook: { status: 'pending', mine: true } });
    expect(writes).toHaveLength(3);
  });

  it.each([
    [403, { errorCode: 'API_KEY_READ_ONLY' }, 'key_read_only'],
    [403, { message: 'Missing permission: book_request_access' }, 'key_permission'],
    [400, { errorCode: 'SUBMIT_DESTINATION_REQUIRED' }, 'destination_required'],
  ])('refus traduit : %i %o', async (status, body, key) => {
    refusal = { status, body };
    const response = await send('demander', { work: WORK, kind: 'ebook' });
    expect(response.statusCode).toBe(502);
    expect(response.json()).toMatchObject({ message: `books.bookorbit.discover.error.${key}` });
  });

  it('demandes de livres décochées : aucune demande, le reste disponible', async () => {
    applyServicePatch(database.db, 'bookorbit', { requests: false });
    expect(await status()).toMatchObject({ canMark: true, canRequest: false });
    expect((await send('demander', { work: WORK, kind: 'ebook' })).statusCode).toBe(404);
    expect((await send('demandes/etat', { works: [WORK] })).statusCode).toBe(404);
    expect(writes).toEqual([]);
  });

  it('droit d’écriture sur BookOrbit exigé pour agir', async () => {
    demoteUser(database, EMAIL, { bookorbit: 'read' });
    expect((await send('enregistrer', { saved: true, work: WORK })).statusCode).toBe(403);
    expect((await send('demander', { work: WORK, kind: 'ebook' })).statusCode).toBe(403);
    expect((await send('demandes/etat', { works: [WORK] })).statusCode).toBe(200);
  });
});
