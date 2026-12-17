// SPDX-License-Identifier: AGPL-3.0-or-later
// Demandes de BookOrbit (#509), routes `/api/demandes/bookorbit` :
// file des approbateurs (paramètres envoyés à BookOrbit, compteurs, demandes
// normalisées sans `coverUrl`), clé en écriture (`canDecide`, gardée une
// minute, revérifiée pour une nouvelle clé), décisions (corps envoyé, journal
// d'activité), refus de BookOrbit traduits (permission, lecture seule, demande
// déjà décidée, bibliothèque manquante, 404), droits (lecture pour la liste,
// écriture pour décider), CSRF et demandes désactivées (#576, 404).

import {
  bookorbitRequestSchema,
  bookorbitRequestsPageSchema,
  type ApiErrorBody,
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
const KEY = 'bok_requests';

const request = (id: number, overrides: Record<string, unknown> = {}) => ({
  id,
  userId: 2,
  requesterUsername: 'alice',
  requesterName: 'Alice Martin',
  mediaKind: 'ebook',
  status: 'pending',
  title: `Request ${String(id)}`,
  subtitle: null,
  authors: ['Frank Herbert'],
  seriesName: null,
  seriesIndex: null,
  isbn10: null,
  isbn13: null,
  publishedYear: 1965,
  language: 'en',
  coverUrl: 'https://covers.openlibrary.org/b/id/12345-L.jpg',
  note: null,
  targetLibraryId: 1,
  targetLibraryName: 'Ebooks',
  decidedByName: null,
  decidedByUsername: null,
  decidedAt: null,
  decisionNote: null,
  matchedBookId: null,
  selfServe: false,
  statusReason: null,
  failureCode: null,
  download: null,
  createdAt: '2026-12-13T09:00:00.000Z',
  updatedAt: '2026-12-13T09:00:00.000Z',
  ...overrides,
});

interface Call {
  method: string;
  path: string;
  query: URLSearchParams;
  body: unknown;
}

interface Fake {
  calls: Call[];
  /** Réponse de `PUT /reading-progress` : 400 pour une clé en écriture, 403 en lecture. */
  write: 400 | 403;
  /** Refus de la file : clé sans la permission des demandes. */
  forbidden: boolean;
  /** Réponse forcée des décisions. */
  decision: { status: number; body: unknown } | null;
}

function fakeBookorbit(agent: MockAgent): Fake {
  const fake: Fake = { calls: [], write: 400, forbidden: false, decision: null };
  agent
    .get(ORIGIN)
    .intercept({ path: () => true, method: () => true })
    .reply((options) => {
      const url = new URL(options.path, ORIGIN);
      const body = typeof options.body === 'string' ? (JSON.parse(options.body) as unknown) : null;
      fake.calls.push({
        method: options.method,
        path: url.pathname,
        query: url.searchParams,
        body,
      });
      const json = (statusCode: number, data: unknown) => ({
        statusCode,
        data: JSON.stringify(data),
        responseOptions: { headers: { 'content-type': 'application/json' } },
      });
      const route = `${options.method} ${url.pathname}`;
      if (route === 'PUT /api/v1/reading-progress') {
        return fake.write === 400
          ? json(400, { statusCode: 400, message: ['writes must be an array'] })
          : json(403, {
              statusCode: 403,
              message: 'This API key is read-only',
              errorCode: 'API_KEY_READ_ONLY',
            });
      }
      if (url.pathname.startsWith('/api/v1/admin/book-requests') && fake.forbidden) {
        return json(403, {
          statusCode: 403,
          message: 'Missing permission: manage_book_requests',
          path: url.pathname,
        });
      }
      const decided = /^\/api\/v1\/admin\/book-requests\/(\d+)\/(approve|reject)$/.exec(
        url.pathname,
      );
      if (options.method === 'POST' && decided !== null) {
        if (fake.decision !== null) return json(fake.decision.status, fake.decision.body);
        return json(
          200,
          request(Number(decided[1]), {
            status: decided[2] === 'approve' ? 'approved' : 'rejected',
            decidedByName: 'Reader',
            decidedAt: '2026-12-13T12:00:00.000Z',
          }),
        );
      }
      switch (route) {
        case 'GET /api/v1/admin/book-requests':
          return json(200, {
            items: [
              request(1, { note: 'Version française si possible', targetLibraryId: null }),
              request(2, {
                mediaKind: 'audiobook',
                status: 'downloading',
                matchedBookId: null,
                download: {
                  releaseTitle: 'Andy Weir - Project Hail Mary [M4B]',
                  status: 'downloading',
                  progressPercent: 42,
                  downloadClientName: 'qBittorrent',
                  errorMessage: null,
                },
              }),
              request(3, { status: 'available', matchedBookId: 5 }),
              { id: 4, status: 'unknown-state' },
              { title: 'sans identifiant' },
            ],
            total: 23,
          });
        case 'GET /api/v1/admin/book-requests/view-counts':
          return json(200, {
            active: 9,
            needs_action: 5,
            in_progress: 2,
            finished: 1,
            closed: 1,
            hidden: 0,
            awaitingManualPick: 0,
          });
        default:
          return json(404, { statusCode: 404, message: 'Not found' });
      }
    })
    .persist();
  return fake;
}

describe('BookOrbit : demandes de livres', () => {
  let database: AppDatabase;
  let agent: MockAgent;
  let app: FastifyInstance;
  let browser: TestBrowser;
  let fake: Fake;
  let now = Date.UTC(2026, 11, 13, 12, 0, 0);

  beforeEach(async () => {
    now = Date.UTC(2026, 11, 13, 12, 0, 0);
    database = await createTestDatabase();
    agent = new MockAgent();
    agent.disableNetConnect();
    fake = fakeBookorbit(agent);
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

  it('demandes désactivées (#576) : 404 sans appel à BookOrbit', async () => {
    applyServicePatch(database.db, 'bookorbit', { requests: false });
    const list = await browser.get('/api/demandes/bookorbit');
    expect(list.statusCode).toBe(404);
    expect(list.json<ApiErrorBody>().code).toBe('NOT_FOUND');
    const decision = await browser.post('/api/demandes/bookorbit/1/approuver', {});
    expect(decision.statusCode).toBe(404);
    expect(fake.calls).toEqual([]);
  });

  it('file : paramètres envoyés, demandes normalisées, compteurs, clé en écriture', async () => {
    const response = await browser.get('/api/demandes/bookorbit?q=dune&kind=audiobook&page=2');
    expect(response.statusCode).toBe(200);
    const page = bookorbitRequestsPageSchema.parse(response.json());
    expect(page).toMatchObject({
      total: 23,
      page: 2,
      perPage: 20,
      canDecide: true,
      counts: { needs_action: 5, in_progress: 2, finished: 1, closed: 1 },
    });
    // Demandes inutilisables (état inconnu, sans identifiant) écartées.
    expect(page.items.map((item) => item.id)).toEqual([1, 2, 3]);
    expect(page.items[0]).toMatchObject({
      title: 'Request 1',
      kind: 'ebook',
      requester: 'Alice Martin',
      note: 'Version française si possible',
      libraryId: null,
      bookId: null,
    });
    expect(page.items[1]?.download).toEqual({
      release: 'Andy Weir - Project Hail Mary [M4B]',
      status: 'downloading',
      progress: 42,
      client: 'qBittorrent',
      error: null,
    });
    expect(page.items[2]?.bookId).toBe(5);
    // Aucune adresse de couverture externe relayée.
    expect(response.body).not.toContain('openlibrary');

    const list = fake.calls.find((call) => call.path === '/api/v1/admin/book-requests');
    expect(Object.fromEntries(list?.query ?? [])).toEqual({
      view: 'needs_action',
      page: '2',
      limit: '20',
      sortBy: 'createdAt',
      sortDir: 'asc',
      q: 'dune',
      mediaKind: 'audiobook',
    });
    const counts = fake.calls.find(
      (call) => call.path === '/api/v1/admin/book-requests/view-counts',
    );
    expect(Object.fromEntries(counts?.query ?? [])).toEqual({ q: 'dune', mediaKind: 'audiobook' });

    // Sections suivantes : la plus récente d'abord.
    const before = fake.calls.length;
    await browser.get('/api/demandes/bookorbit?view=closed');
    const closed = fake.calls
      .slice(before)
      .find((call) => call.path === '/api/v1/admin/book-requests');
    expect(closed?.query.get('view')).toBe('closed');
    expect(closed?.query.get('sortDir')).toBe('desc');
    expect((await browser.get('/api/demandes/bookorbit?view=hidden')).statusCode).toBe(400);
  });

  it('clé en lecture seule : canDecide faux, vérifié une fois par minute et par clé', async () => {
    fake.write = 403;
    const first = bookorbitRequestsPageSchema.parse(
      (await browser.get('/api/demandes/bookorbit')).json(),
    );
    expect(first.canDecide).toBe(false);
    fake.write = 400;
    await browser.get('/api/demandes/bookorbit');
    const probes = () =>
      fake.calls.filter((call) => call.path === '/api/v1/reading-progress').length;
    expect(probes()).toBe(1);
    now += 61_000;
    const later = bookorbitRequestsPageSchema.parse(
      (await browser.get('/api/demandes/bookorbit')).json(),
    );
    expect(later.canDecide).toBe(true);
    expect(probes()).toBe(2);

    // Nouvelle clé : vérifiée aussitôt, sans attendre la minute.
    fake.write = 403;
    applyServicePatch(database.db, 'bookorbit', { url: ORIGIN, apiKey: 'bok_other' });
    const renewed = bookorbitRequestsPageSchema.parse(
      (await browser.get('/api/demandes/bookorbit')).json(),
    );
    expect(renewed.canDecide).toBe(false);
    expect(probes()).toBe(3);
  });

  it('clé sans la permission des demandes : erreur traduite', async () => {
    fake.forbidden = true;
    const response = await browser.get('/api/demandes/bookorbit');
    expect(response.statusCode).toBe(502);
    expect(response.json<ApiErrorBody>()).toMatchObject({
      code: 'UPSTREAM_ERROR',
      service: 'bookorbit',
      message: 'requests.bookorbit.error.key_permission',
    });
  });

  it('décisions : corps envoyé, demande renvoyée, journal d’activité', async () => {
    const approved = await browser.post('/api/demandes/bookorbit/1/approuver', {
      note: '  OK  ',
      library: 2,
    });
    expect(approved.statusCode).toBe(200);
    expect(bookorbitRequestSchema.parse(approved.json())).toMatchObject({
      id: 1,
      status: 'approved',
      decidedBy: 'Reader',
    });
    expect(fake.calls.at(-1)).toMatchObject({
      method: 'POST',
      path: '/api/v1/admin/book-requests/1/approve',
      body: { decisionNote: 'OK', targetLibraryId: 2 },
    });

    const rejected = await browser.post('/api/demandes/bookorbit/3/refuser', {
      library: 2,
    });
    expect(rejected.statusCode).toBe(200);
    // Refus : la bibliothèque n'est pas transmise, la note vide non plus.
    expect(fake.calls.at(-1)).toMatchObject({
      path: '/api/v1/admin/book-requests/3/reject',
      body: {},
    });

    const audit = database.sqlite
      .prepare('select action, target_label from audit_log order by id')
      .all() as { action: string; target_label: string | null }[];
    expect(audit.filter((row) => row.action.startsWith('bookorbit.'))).toEqual([
      { action: 'bookorbit.request_approve', target_label: 'Request 1' },
      { action: 'bookorbit.request_reject', target_label: 'Request 3' },
    ]);
  });

  it('refus de BookOrbit traduits', async () => {
    const cases: [number, unknown, number, string][] = [
      [
        403,
        { statusCode: 403, message: 'This API key is read-only', errorCode: 'API_KEY_READ_ONLY' },
        502,
        'key_read_only',
      ],
      [
        400,
        {
          statusCode: 400,
          message: 'Only a pending request can be approved; this one is approved',
          errorCode: 'BOOK_REQUEST_NOT_PENDING',
          errorMeta: { action: 'approve', status: 'approved' },
        },
        409,
        'not_pending',
      ],
      [
        400,
        {
          statusCode: 400,
          message: 'Pick a destination library before approving this request',
          errorCode: 'BOOK_REQUEST_DESTINATION_REQUIRED',
        },
        400,
        'destination_required',
      ],
      [404, { statusCode: 404, message: 'Book request not found' }, 404, 'not_found'],
    ];
    for (const [status, body, expected, key] of cases) {
      fake.decision = { status, body };
      const response = await browser.post('/api/demandes/bookorbit/1/approuver', {});
      expect(response.statusCode).toBe(expected);
      expect(response.json<ApiErrorBody>().message).toBe(`requests.bookorbit.error.${key}`);
    }
    // Refus non reconnu : message de BookOrbit relayé.
    fake.decision = {
      status: 400,
      body: { statusCode: 400, message: ['decisionNote must be a string'] },
    };
    const other = await browser.post('/api/demandes/bookorbit/1/approuver', {});
    expect(other.statusCode).toBe(502);
    expect(other.json<ApiErrorBody>()).toMatchObject({
      code: 'UPSTREAM_ERROR',
      message: 'decisionNote must be a string',
    });
    // Corps invalide refusé par Hubarr, sans appel à BookOrbit.
    const before = fake.calls.length;
    const invalid = await browser.post('/api/demandes/bookorbit/1/approuver', {
      note: 'x'.repeat(2001),
    });
    expect(invalid.statusCode).toBe(400);
    expect(fake.calls).toHaveLength(before);
  });

  it('droits : lecture pour la file, écriture pour décider, CSRF', async () => {
    const anonymous = new TestBrowser(() => app);
    expect((await anonymous.get('/api/demandes/bookorbit')).statusCode).toBe(401);
    demoteUser(database, EMAIL, { chaptarr: 'write' });
    expect((await browser.get('/api/demandes/bookorbit')).statusCode).toBe(403);
    demoteUser(database, EMAIL, { bookorbit: 'read' });
    expect((await browser.get('/api/demandes/bookorbit')).statusCode).toBe(200);
    expect((await browser.post('/api/demandes/bookorbit/1/approuver', {})).statusCode).toBe(403);
    demoteUser(database, EMAIL, { bookorbit: 'write' });
    expect((await browser.post('/api/demandes/bookorbit/1/refuser', {})).statusCode).toBe(200);
    const withoutCsrf = await browser.post(
      '/api/demandes/bookorbit/1/refuser',
      {},
      { 'x-csrf-token': 'nope' },
    );
    expect(withoutCsrf.statusCode).toBe(403);
  });
});
