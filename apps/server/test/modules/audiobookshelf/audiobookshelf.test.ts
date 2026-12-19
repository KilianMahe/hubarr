// SPDX-License-Identifier: AGPL-3.0-or-later
// Audiobookshelf (#616) : couverture proxifiée (droits de lecture du service,
// aucune URL Audiobookshelf dans la réponse, identifiant contrôlé), « Tester
// la connexion » (clé validée par `/api/me` en `Authorization: Bearer`,
// avertissements d'un utilisateur qui peut écrire ou administrateur, ancien
// jeton de session jamais renvoyé) et version pour le monitoring (`/status`).
// Widgets de l'accueil (#617) : livres audio récents (podcasts, ebooks seuls et
// fichiers manquants écartés), écoute en cours avec la progression, chiffres
// des bibliothèques, lectures gardées une minute.

import {
  audiobookshelfListeningSchema,
  audiobookshelfRecentSchema,
  audiobookshelfStatsSchema,
  dashboardPageSchema,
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

const ORIGIN = 'http://audiobookshelf.test:13378';
const READ_KEY = 'abs_read';
const UPLOAD_KEY = 'abs_upload';
const ADMIN_KEY = 'abs_admin';
const ITEM_ID = '4be7eaf8-33e6-43f7-ad49-e97f406f7b5f';
/** Ancien jeton de session que `/api/me` renvoie : jamais transmis au navigateur. */
const LEGACY_TOKEN = 'legacy-session-token';
const MINUTE = 60_000;

/** Livre au format réduit de `/api/libraries/{id}/items` (Audiobookshelf 2.39). */
function item(
  id: string,
  title: string,
  addedAt: number,
  extra: { audio?: number; cover?: boolean; missing?: boolean; listened?: number } = {},
) {
  return {
    id,
    libraryId: 'lib-books',
    path: `/audiobooks/${title}`,
    relPath: title,
    mediaType: 'book',
    addedAt,
    updatedAt: addedAt + 1000,
    isMissing: extra.missing ?? false,
    ...(extra.listened === undefined ? {} : { progressLastUpdate: extra.listened }),
    media: {
      metadata: { title, authorName: 'Andy Weir', narratorName: 'Ray Porter' },
      coverPath: extra.cover === false ? null : `/metadata/items/${id}/cover.jpg`,
      numAudioFiles: extra.audio ?? 1,
      duration: 58000,
    },
  };
}

const LIBRARIES = {
  libraries: [
    { id: 'lib-books', name: 'Audiobooks', mediaType: 'book' },
    { id: 'lib-more', name: 'More audiobooks', mediaType: 'book' },
    { id: 'lib-pods', name: 'Podcasts', mediaType: 'podcast' },
  ],
};
const ITEMS: Record<string, { results: unknown[]; total: number }> = {
  'lib-books': {
    results: [
      item(ITEM_ID, 'Project Hail Mary', 3000),
      item('ebook-only', 'Ebook', 2500, { audio: 0 }),
      item('missing', 'Gone', 2000, { missing: true }),
      item('martian', 'The Martian', 1000, { cover: false }),
    ],
    total: 4,
  },
  'lib-more': { results: [item('artemis', 'Artemis', 2000)], total: 1 },
};
const IN_PROGRESS = {
  libraryItems: [
    item('martian', 'The Martian', 1000, { listened: 5000 }),
    item(ITEM_ID, 'Project Hail Mary', 3000, { listened: 9000 }),
    { id: 'episode', mediaType: 'podcast', media: {}, recentEpisode: {} },
  ],
};
const MEDIA_PROGRESS = [
  { libraryItemId: ITEM_ID, episodeId: null, progress: 0.4237 },
  { libraryItemId: 'martian', episodeId: null, progress: 0.9 },
  { libraryItemId: 'episode', episodeId: 'ep1', progress: 0.5 },
];

interface Call {
  method: string;
  path: string;
  authorization: string | undefined;
  query: string;
}

/** Utilisateur de chaque clé, tel que `/api/me` le décrit (Audiobookshelf 2.39). */
const USERS: Record<string, { type: string; permissions: Record<string, boolean> }> = {
  [READ_KEY]: {
    type: 'user',
    permissions: { download: false, update: false, delete: false, upload: false },
  },
  [UPLOAD_KEY]: {
    type: 'user',
    permissions: { download: true, update: false, delete: false, upload: true },
  },
  [ADMIN_KEY]: {
    type: 'admin',
    permissions: { download: true, update: true, delete: true, upload: true },
  },
};

function fakeAudiobookshelf(agent: MockAgent) {
  const calls: Call[] = [];
  agent
    .get(ORIGIN)
    .intercept({ path: () => true, method: () => true })
    .reply((options) => {
      const headers = (options.headers ?? {}) as Record<string, string>;
      const authorization = Object.entries(headers).find(
        ([name]) => name.toLowerCase() === 'authorization',
      )?.[1];
      const url = new URL(options.path, ORIGIN);
      calls.push({ method: options.method, path: url.pathname, authorization, query: url.search });
      const text = (statusCode: number, body: string) => ({
        statusCode,
        data: body,
        responseOptions: { headers: { 'content-type': 'text/plain' } },
      });
      if (url.pathname === '/status') {
        return {
          statusCode: 200,
          data: JSON.stringify({ app: 'audiobookshelf', serverVersion: '2.39.0', isInit: true }),
          responseOptions: { headers: { 'content-type': 'application/json' } },
        };
      }
      const user = USERS[authorization?.replace(/^Bearer /, '') ?? ''];
      if (user === undefined) return text(401, 'Unauthorized');
      const json = (body: unknown) => ({
        statusCode: 200,
        data: JSON.stringify(body),
        responseOptions: { headers: { 'content-type': 'application/json' } },
      });
      if (url.pathname === '/api/me') {
        return json({
          id: 'u1',
          username: 'hubarr',
          token: LEGACY_TOKEN,
          mediaProgress: MEDIA_PROGRESS,
          ...user,
        });
      }
      if (url.pathname === '/api/libraries') return json(LIBRARIES);
      if (url.pathname === '/api/me/items-in-progress') return json(IN_PROGRESS);
      const library = /^\/api\/libraries\/([^/]+)\/items$/.exec(url.pathname)?.[1];
      const page = library === undefined ? undefined : ITEMS[library];
      if (page !== undefined) return json(page);
      const cover = /^\/api\/items\/([^/]+)\/cover$/.exec(url.pathname)?.[1];
      if (cover === ITEM_ID) {
        return {
          statusCode: 200,
          data: Buffer.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]),
          responseOptions: { headers: { 'content-type': 'image/webp' } },
        };
      }
      return text(404, 'Not Found');
    })
    .persist();
  return calls;
}

describe('Audiobookshelf', () => {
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
    applyServicePatch(database.db, 'audiobookshelf', { url: ORIGIN, apiKey: READ_KEY });
    await createUser(database, { email: EMAIL, password: PASSWORD, role: 'admin' });
    browser = new TestBrowser(() => app);
    expect((await browser.login({ email: EMAIL, password: PASSWORD })).statusCode).toBe(200);
  });

  afterEach(async () => {
    await app.close();
    await agent.close();
  });

  it('couverture proxifiée, réduite, cache immuable avec la version ; 404 sans couverture', async () => {
    const image = await browser.get(`/api/audiobookshelf/items/${ITEM_ID}/cover?t=1797634911181`);
    expect(image.statusCode).toBe(200);
    expect(image.headers['content-type']).toBe('image/webp');
    expect(image.headers['cache-control']).toBe('private, max-age=31536000, immutable');
    const call = calls.at(-1);
    expect(call?.path).toBe(`/api/items/${ITEM_ID}/cover`);
    expect(call?.authorization).toBe(`Bearer ${READ_KEY}`);
    expect(new URLSearchParams(call?.query).get('width')).toBe('400');
    expect(new URLSearchParams(call?.query).get('ts')).toBe('1797634911181');
    const plain = await browser.get(`/api/audiobookshelf/items/${ITEM_ID}/cover`);
    expect(plain.headers['cache-control']).toBe('private, max-age=86400');
    expect((await browser.get('/api/audiobookshelf/items/missing/cover')).statusCode).toBe(404);
  });

  it('livres audio récents : bibliothèques réunies, podcasts, ebooks seuls et livres manquants écartés', async () => {
    const response = await browser.get('/api/audiobookshelf/recent');
    expect(response.statusCode).toBe(200);
    const data = audiobookshelfRecentSchema.parse(response.json());
    expect(data.books.map((book) => book.id)).toEqual([ITEM_ID, 'artemis', 'martian']);
    expect(data.books[0]).toMatchObject({
      title: 'Project Hail Mary',
      author: 'Andy Weir',
      hasCover: true,
      coverVersion: '4000',
      progress: null,
      addedAt: new Date(3000).toISOString(),
    });
    expect(data.books[2]).toMatchObject({ hasCover: false });
    const listed = calls.filter((call) => /\/api\/libraries\/[^/]+\/items$/.test(call.path));
    expect(listed.map((call) => call.path)).toEqual([
      '/api/libraries/lib-books/items',
      '/api/libraries/lib-more/items',
    ]);
    expect(new URLSearchParams(listed[0]?.query).get('sort')).toBe('addedAt');
    expect(new URLSearchParams(listed[0]?.query).get('desc')).toBe('1');
    // Ni URL, ni clé, ni chemin du serveur Audiobookshelf dans la réponse.
    expect(response.body).not.toContain('audiobookshelf.test');
    expect(response.body).not.toContain(READ_KEY);
    expect(response.body).not.toContain('/audiobooks/');
    expect(response.body).not.toContain('/metadata/');
  });

  it('écoute en cours : progression du compte de la clé, la plus récente d’abord', async () => {
    const response = await browser.get('/api/audiobookshelf/listening');
    const data = audiobookshelfListeningSchema.parse(response.json());
    expect(data.books).toMatchObject([
      { id: ITEM_ID, progress: 42.4, listenedAt: new Date(9000).toISOString() },
      { id: 'martian', progress: 90 },
    ]);
    expect(response.body).not.toContain(LEGACY_TOKEN);
  });

  it('chiffres : bibliothèques de livres et nombre de livres', async () => {
    const data = audiobookshelfStatsSchema.parse(
      (await browser.get('/api/audiobookshelf/stats')).json(),
    );
    expect(data).toEqual({ libraries: 2, audiobooks: 5 });
  });

  it('lectures gardées une minute', async () => {
    const count = () => calls.filter((call) => call.path === '/api/me/items-in-progress').length;
    await browser.get('/api/audiobookshelf/listening');
    await browser.get('/api/audiobookshelf/listening');
    expect(count()).toBe(1);
    now += MINUTE + 1;
    await browser.get('/api/audiobookshelf/listening');
    expect(count()).toBe(2);
  });

  it('widgets proposés selon le droit de lecture', async () => {
    const configured = async () =>
      dashboardPageSchema.parse((await browser.get('/api/tableau-de-bord')).json()).configured
        .audiobookshelf;
    expect(await configured()).toBe(true);
    demoteUser(database, EMAIL, {});
    expect(await configured()).toBe(false);
    expect((await browser.get('/api/audiobookshelf/recent')).statusCode).toBe(403);
    demoteUser(database, EMAIL, { audiobookshelf: 'read' });
    expect((await browser.get('/api/audiobookshelf/stats')).statusCode).toBe(200);
  });

  it('identifiant et version contrôlés avant tout appel', async () => {
    const before = calls.length;
    expect((await browser.get('/api/audiobookshelf/items/..%2Fme/cover')).statusCode).toBe(400);
    expect((await browser.get(`/api/audiobookshelf/items/${ITEM_ID}/cover?t=abc`)).statusCode).toBe(
      400,
    );
    expect(calls).toHaveLength(before);
  });

  it('droits : anonyme 401, sans droit 403, lecture suffisante', async () => {
    const path = `/api/audiobookshelf/items/${ITEM_ID}/cover`;
    const anonymous = new TestBrowser(() => app);
    expect((await anonymous.get(path)).statusCode).toBe(401);
    demoteUser(database, EMAIL, {});
    expect((await browser.get(path)).statusCode).toBe(403);
    demoteUser(database, EMAIL, { audiobookshelf: 'read' });
    expect((await browser.get(path)).statusCode).toBe(200);
  });

  it('non configuré : refusé sans appel à Audiobookshelf', async () => {
    applyServicePatch(database.db, 'audiobookshelf', { remove: true });
    const response = await browser.get(`/api/audiobookshelf/items/${ITEM_ID}/cover`);
    expect(response.statusCode).toBeGreaterThanOrEqual(400);
    expect(calls).toHaveLength(0);
  });

  describe('Tester la connexion', () => {
    const test = async (apiKey: string) => {
      const response = await browser.post('/api/admin/settings/test/audiobookshelf', { apiKey });
      expect(response.body).not.toContain(LEGACY_TOKEN);
      return serviceTestResponseSchema.parse(response.json());
    };

    it('clé d’un simple utilisateur : connecté, sans avertissement', async () => {
      const result = await test(READ_KEY);
      expect(result).toMatchObject({ ok: true, category: 'ok', service: 'Audiobookshelf' });
      expect(result.warnings).toBeUndefined();
      const probes = calls.filter((call) => call.path === '/api/me');
      expect(probes.length).toBeGreaterThan(0);
      expect(probes.every((call) => call.authorization === `Bearer ${READ_KEY}`)).toBe(true);
      expect(calls.every((call) => call.method === 'GET')).toBe(true);
    });

    it('utilisateur qui peut écrire, administrateur : avertissements', async () => {
      expect((await test(UPLOAD_KEY)).warnings).toEqual(['audiobookshelf_write']);
      expect((await test(ADMIN_KEY)).warnings).toEqual(['audiobookshelf_admin']);
    });

    it('clé inconnue : authentification refusée', async () => {
      expect(await test('abs_nope')).toMatchObject({ ok: false, category: 'auth', http: 401 });
    });
  });

  it('version pour le monitoring (`/status`)', async () => {
    expect(
      await readVersion(app, {
        key: 'audiobookshelf',
        service: 'audiobookshelf',
        instance: null,
        name: '',
      }),
    ).toBe('2.39.0');
  });
});
