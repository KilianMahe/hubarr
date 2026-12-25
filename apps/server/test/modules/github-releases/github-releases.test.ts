// SPDX-License-Identifier: AGPL-3.0-or-later
// Veille des releases GitHub (Vikunja #287) : ajout avec relevé de référence
// (sans notification), nouvelle release notifiée une fois, release plus
// ancienne ignorée, erreurs gardées par dépôt, jeton transmis à GitHub et
// jamais renvoyé, activation, retrait, tâche planifiée, routes réservées aux admins.

import {
  githubReleaseTestResponseSchema,
  githubReleasesResponseSchema,
  type GithubReleasesResponse,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { MockAgent } from 'undici';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../../../src/app';
import type { AppDatabase } from '../../../src/db/client';
import { TestBrowser, UNUSED_DATA_DIR, createTestDatabase, createUser } from '../../helpers';
import { noDns } from '../movies/radarr-env';

const GITHUB = 'https://api.github.com';
const BASE = '/api/admin/settings/github-releases';
const ADMIN = { email: 'admin@example.com', password: 'motdepasse-solide' };
const USER = { email: 'user@example.com', password: 'motdepasse-solide' };

let database: AppDatabase;
let agent: MockAgent;
let app: FastifyInstance;
let browser: TestBrowser;
let emitted: { event: string; key: string; values: unknown; click: unknown }[];

function release(tag: string, publishedAt: string, name = '') {
  return {
    tag_name: tag,
    name,
    html_url: `https://github.com/Sonarr/Sonarr/releases/tag/${tag}`,
    published_at: publishedAt,
    prerelease: false,
    draft: false,
  };
}

function reply(path: string, status: number, body: unknown = {}, headers = {}) {
  agent
    .get(GITHUB)
    .intercept({ path, method: 'GET' })
    .reply(status, body as object, { headers });
}

const LATEST = '/repos/Sonarr/Sonarr/releases/latest';

async function state(): Promise<GithubReleasesResponse> {
  const response = await browser.get(BASE);
  expect(response.statusCode).toBe(200);
  return githubReleasesResponseSchema.parse(response.json());
}

beforeEach(async () => {
  emitted = [];
  agent = new MockAgent();
  agent.disableNetConnect();
  database = await createTestDatabase();
  await createUser(database, { ...ADMIN, role: 'admin' });
  await createUser(database, { ...USER, role: 'user' });
  app = buildApp({
    database,
    dataDir: UNUSED_DATA_DIR,
    dispatcher: agent,
    watchSyncIntervalMs: 0,
    ...noDns,
  });
  vi.spyOn(app.notifications, 'emit').mockImplementation((event, payload) => {
    emitted.push({ event, key: payload.key, values: payload.values, click: payload.click });
    return Promise.resolve('sent');
  });
  browser = new TestBrowser(() => app);
  expect((await browser.login(ADMIN)).statusCode).toBe(200);
});

afterEach(async () => {
  vi.restoreAllMocks();
  await app.close();
  await agent.close();
});

describe('dépôts suivis', () => {
  it('vide au départ, tâche quotidienne active, sans jeton', async () => {
    expect(await state()).toMatchObject({
      repos: [],
      tokenSet: false,
      notified: false,
      taskEnabled: true,
    });
  });

  it('ajout depuis une adresse GitHub : relevé de référence sans notification', async () => {
    reply(LATEST, 200, release('v4.0.10', '2026-12-01T10:00:00Z', 'Sonarr 4.0.10'));
    const response = await browser.post(`${BASE}/repos/add`, {
      repo: 'https://github.com/Sonarr/Sonarr/releases',
    });
    expect(response.statusCode).toBe(200);
    const { repos } = githubReleasesResponseSchema.parse(response.json());
    expect(repos).toEqual([
      expect.objectContaining({
        repo: 'Sonarr/Sonarr',
        enabled: true,
        error: null,
        release: {
          tag: 'v4.0.10',
          name: 'Sonarr 4.0.10',
          url: 'https://github.com/Sonarr/Sonarr/releases/tag/v4.0.10',
          publishedAt: '2026-12-01T10:00:00.000Z',
        },
      }),
    ]);
    expect(emitted).toEqual([]);
  });

  it('refuse un dépôt invalide, inconnu ou déjà suivi', async () => {
    const invalid = await browser.post(`${BASE}/repos/add`, { repo: 'pas un dépôt' });
    expect(invalid.statusCode).toBe(400);
    expect(invalid.body).toContain('admin.github_releases.error.invalid');

    reply('/repos/acme/missing/releases/latest', 404);
    reply('/repos/acme/missing', 404);
    const missing = await browser.post(`${BASE}/repos/add`, { repo: 'acme/missing' });
    expect(missing.statusCode).toBe(400);
    expect(missing.body).toContain('admin.github_releases.error.not_found');

    reply(LATEST, 200, release('v4.0.10', '2026-12-01T10:00:00Z'));
    expect((await browser.post(`${BASE}/repos/add`, { repo: 'Sonarr/Sonarr' })).statusCode).toBe(
      200,
    );
    const duplicate = await browser.post(`${BASE}/repos/add`, { repo: 'sonarr/sonarr' });
    expect(duplicate.statusCode).toBe(400);
    expect(duplicate.body).toContain('admin.github_releases.error.duplicate');
  });

  it('dépôt sans release : suivi, sans release ni erreur', async () => {
    reply('/repos/acme/tool/releases/latest', 404);
    reply('/repos/acme/tool', 200, { full_name: 'acme/tool' });
    await browser.post(`${BASE}/repos/add`, { repo: 'acme/tool' });
    expect((await state()).repos).toEqual([
      expect.objectContaining({ repo: 'acme/tool', release: null, error: null }),
    ]);
  });
});

describe('relevé', () => {
  beforeEach(async () => {
    reply(LATEST, 200, release('v4.0.10', '2026-12-01T10:00:00Z'));
    await browser.post(`${BASE}/repos/add`, { repo: 'Sonarr/Sonarr' });
  });

  it('nouvelle release : notifiée une fois, lien vers la release', async () => {
    reply(LATEST, 200, release('v4.0.11', '2026-12-10T10:00:00Z', 'Sonarr 4.0.11'));
    const response = await browser.post(`${BASE}/check`);
    expect(response.statusCode).toBe(200);
    expect(githubReleasesResponseSchema.parse(response.json()).repos[0]?.release?.tag).toBe(
      'v4.0.11',
    );
    expect(emitted).toEqual([
      {
        event: 'github_release',
        key: 'sonarr/sonarr:v4.0.11',
        values: { repo: 'Sonarr/Sonarr', tag: 'v4.0.11', name: 'Sonarr 4.0.11' },
        click: 'https://github.com/Sonarr/Sonarr/releases/tag/v4.0.11',
      },
    ]);
    expect(app.tasks.lastRun('github_releases')).toMatchObject({ processed: 1, failed: [] });

    // Même release au passage suivant : rien de plus.
    reply(LATEST, 200, release('v4.0.11', '2026-12-10T10:00:00Z', 'Sonarr 4.0.11'));
    await browser.post(`${BASE}/check`);
    expect(emitted).toHaveLength(1);
  });

  it('release plus ancienne redevenue la dernière (suppression) : pas de notification', async () => {
    reply(LATEST, 200, release('v4.0.9', '2026-11-01T10:00:00Z'));
    await browser.post(`${BASE}/check`);
    expect(emitted).toEqual([]);
    expect((await state()).repos[0]?.release?.tag).toBe('v4.0.9');
  });

  it('échec : release gardée, erreur affichée, puis effacée au relevé suivant', async () => {
    reply(LATEST, 403, { message: 'rate limit' }, { 'x-ratelimit-remaining': '0' });
    await browser.post(`${BASE}/check`);
    let repo = (await state()).repos[0];
    expect(repo).toMatchObject({ error: 'rate_limited', release: { tag: 'v4.0.10' } });
    expect(app.tasks.lastRun('github_releases')).toMatchObject({
      processed: 0,
      failed: ['Sonarr/Sonarr'],
    });

    reply(LATEST, 500);
    await browser.post(`${BASE}/check`);
    expect((await state()).repos[0]?.error).toBe('unreachable');

    reply(LATEST, 200, release('v4.0.10', '2026-12-01T10:00:00Z'));
    await browser.post(`${BASE}/check`);
    repo = (await state()).repos[0];
    expect(repo?.error).toBeNull();
    expect(emitted).toEqual([]);
  });

  it('dépôt en pause : pas relu ; retrait', async () => {
    const paused = await browser.post(`${BASE}/repos/Sonarr/Sonarr/edit`, { enabled: false });
    expect(paused.statusCode).toBe(200);
    expect(githubReleasesResponseSchema.parse(paused.json()).repos[0]?.enabled).toBe(false);
    // Aucun intercepteur : un appel à GitHub ferait échouer le relevé.
    await browser.post(`${BASE}/check`);
    expect((await state()).repos[0]?.error).toBeNull();

    const removed = await browser.post(`${BASE}/repos/Sonarr/Sonarr/delete`);
    expect(githubReleasesResponseSchema.parse(removed.json()).repos).toEqual([]);
    expect((await browser.post(`${BASE}/repos/Sonarr/Sonarr/delete`)).statusCode).toBe(404);
  });
});

describe('jeton GitHub', () => {
  it('envoyé à GitHub, jamais renvoyé, effaçable', async () => {
    const saved = await browser.post(`${BASE}/token`, { token: ' ghp_secret ' });
    expect(saved.statusCode).toBe(200);
    expect(saved.body).not.toContain('ghp_secret');
    expect(githubReleasesResponseSchema.parse(saved.json()).tokenSet).toBe(true);

    agent
      .get(GITHUB)
      .intercept({
        path: LATEST,
        method: 'GET',
        headers: { authorization: 'Bearer ghp_secret' },
      })
      .reply(200, release('v4.0.10', '2026-12-01T10:00:00Z'));
    expect((await browser.post(`${BASE}/repos/add`, { repo: 'Sonarr/Sonarr' })).statusCode).toBe(
      200,
    );
    expect((await browser.get(BASE)).body).not.toContain('ghp_secret');

    const cleared = await browser.post(`${BASE}/token`, { token: '' });
    expect(githubReleasesResponseSchema.parse(cleared.json()).tokenSet).toBe(false);
  });

  it('jeton refusé : erreur unauthorized', async () => {
    reply(LATEST, 200, release('v4.0.10', '2026-12-01T10:00:00Z'));
    await browser.post(`${BASE}/repos/add`, { repo: 'Sonarr/Sonarr' });
    await browser.post(`${BASE}/token`, { token: 'invalide' });
    reply(LATEST, 401);
    await browser.post(`${BASE}/check`);
    expect((await state()).repos[0]?.error).toBe('unauthorized');
  });
});

describe('test et accès', () => {
  it('« Envoyer un test » émet un exemple de github_release', async () => {
    const response = await browser.post(`${BASE}/test`);
    expect(githubReleaseTestResponseSchema.parse(response.json())).toEqual({ outcome: 'sent' });
    expect(emitted).toEqual([
      expect.objectContaining({
        event: 'github_release',
        values: { repo: 'KilianMahe/hubarr', tag: 'v1.0.0', name: 'v1.0.0' },
      }),
    ]);
  });

  it('réservé aux admins', async () => {
    const user = new TestBrowser(() => app);
    expect((await user.login(USER)).statusCode).toBe(200);
    expect((await user.get(BASE)).statusCode).toBe(403);
    expect((await user.post(`${BASE}/repos/add`, { repo: 'Sonarr/Sonarr' })).statusCode).toBe(403);
    expect((await user.post(`${BASE}/token`, { token: 'x' })).statusCode).toBe(403);
  });
});
