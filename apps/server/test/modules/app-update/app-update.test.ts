// SPDX-License-Identifier: AGPL-3.0-or-later
// Avis de nouvelle version de Hubarr (lot 27) : dernière release du dépôt
// public lue avec les mises à jour du monitoring, notes comprises ;
// préversions ignorées ; ni vérification ni appel à GitHub si l'option est
// désactivée ou pour une version de développement ; notification une fois par
// version ; route réservée aux admins.

import { appUpdateResponseSchema, type AppUpdateResponse } from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { MockAgent } from 'undici';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../../../src/app';
import type { AppDatabase } from '../../../src/db/client';
import { TestBrowser, UNUSED_DATA_DIR, createTestDatabase, createUser } from '../../helpers';
import { noDns } from '../movies/radarr-env';

const GITHUB = 'https://api.github.com';
const RELEASE_PATH = '/repos/KilianMahe/hubarr/releases/latest';
const ADMIN = { email: 'admin@example.com', password: 'motdepasse-solide' };
const USER = { email: 'user@example.com', password: 'motdepasse-solide' };

let database: AppDatabase;
let agent: MockAgent;
let app: FastifyInstance;
let browser: TestBrowser;
let emitted: { event: string; key: string; values: unknown }[];

async function start(version?: string): Promise<void> {
  app = buildApp({
    database,
    dataDir: UNUSED_DATA_DIR,
    dispatcher: agent,
    watchSyncIntervalMs: 0,
    ...(version === undefined ? {} : { version }),
    ...noDns,
  });
  vi.spyOn(app.notifications, 'emit').mockImplementation((event, payload) => {
    emitted.push({ event, key: payload.key, values: payload.values });
    return Promise.resolve('sent');
  });
  browser = new TestBrowser(() => app);
  expect((await browser.login(ADMIN)).statusCode).toBe(200);
}

function releaseReply(release: Record<string, unknown>, status = 200) {
  agent.get(GITHUB).intercept({ path: RELEASE_PATH, method: 'GET' }).reply(status, release);
}

const RELEASE = {
  tag_name: 'v1.6.0',
  html_url: 'https://github.com/KilianMahe/hubarr/releases/tag/v1.6.0',
  draft: false,
  prerelease: false,
  published_at: '2026-12-02T09:00:00Z',
  body: '### Added\n\n- **New version notice**.',
};

async function state(): Promise<AppUpdateResponse> {
  const response = await browser.get('/api/a-propos/update');
  expect(response.statusCode).toBe(200);
  return appUpdateResponseSchema.parse(response.json());
}

beforeEach(async () => {
  emitted = [];
  agent = new MockAgent();
  agent.disableNetConnect();
  database = await createTestDatabase();
  await createUser(database, { ...ADMIN, role: 'admin' });
  await createUser(database, { ...USER, role: 'user' });
});

afterEach(async () => {
  vi.restoreAllMocks();
  await app.close();
  await agent.close();
});

describe('vérification', () => {
  it('en attente avant le premier passage, puis nouvelle version avec ses notes', async () => {
    await start('1.5.0');
    expect(await state()).toEqual({
      status: 'pending',
      current: '1.5.0',
      latest: null,
      checkedAt: null,
    });
    releaseReply(RELEASE);
    await app.monitoring.tick();
    const data = await state();
    expect(data).toMatchObject({
      status: 'available',
      current: '1.5.0',
      latest: {
        version: '1.6.0',
        url: 'https://github.com/KilianMahe/hubarr/releases/tag/v1.6.0',
        notes: '### Added\n\n- **New version notice**.',
        publishedAt: '2026-12-02T09:00:00.000Z',
      },
    });
    expect(data.checkedAt).not.toBeNull();
    expect(emitted).toEqual([
      {
        event: 'hubarr_update',
        key: 'hubarr:1.6.0',
        values: { version: '1.6.0', current: '1.5.0' },
      },
    ]);
  });

  it('notifiée une seule fois par version', async () => {
    await start('1.5.0');
    releaseReply(RELEASE);
    await app.monitoring.tick();
    releaseReply(RELEASE);
    await app.monitoring.refresh();
    expect(agent.pendingInterceptors()).toHaveLength(0);
    expect(emitted.filter((entry) => entry.event === 'hubarr_update')).toHaveLength(1);
  });

  it('à jour : même version, ou préversion publiée', async () => {
    await start('1.6.0');
    releaseReply(RELEASE);
    await app.monitoring.tick();
    expect(await state()).toMatchObject({ status: 'up_to_date', latest: null });

    releaseReply({ ...RELEASE, tag_name: 'v1.7.0-rc.1' });
    await app.monitoring.refresh();
    expect(await state()).toMatchObject({ status: 'up_to_date', latest: null });

    releaseReply({ ...RELEASE, tag_name: 'v1.7.0', prerelease: true });
    await app.monitoring.refresh();
    expect(await state()).toMatchObject({ status: 'up_to_date', latest: null });
    expect(emitted).toEqual([]);
  });

  it('préversion installée : la stable du même numéro est proposée', async () => {
    await start('1.6.0-rc.2');
    releaseReply(RELEASE);
    await app.monitoring.tick();
    expect(await state()).toMatchObject({ status: 'available', latest: { version: '1.6.0' } });
  });

  it('dépôt sans release (404) : à jour', async () => {
    await start('1.5.0');
    releaseReply({ message: 'Not Found' }, 404);
    await app.monitoring.tick();
    expect(await state()).toMatchObject({ status: 'up_to_date' });
  });

  it('échec : le résultat précédent est gardé', async () => {
    await start('1.5.0');
    releaseReply(RELEASE);
    await app.monitoring.tick();
    releaseReply({}, 502);
    await app.monitoring.refresh();
    expect(await state()).toMatchObject({ status: 'available', latest: { version: '1.6.0' } });
  });
});

describe('sans vérification', () => {
  it('option GitHub désactivée : aucun appel, état « désactivé »', async () => {
    await start('1.5.0');
    releaseReply(RELEASE);
    await app.monitoring.tick();
    expect((await state()).status).toBe('available');

    releaseReply(RELEASE);
    const response = await browser.post('/api/monitoring/settings', { githubUpdates: false });
    expect(response.statusCode).toBe(200);
    await app.monitoring.tick();
    expect(agent.pendingInterceptors()).toHaveLength(1);
    expect(await state()).toEqual({
      status: 'disabled',
      current: '1.5.0',
      latest: null,
      checkedAt: null,
    });
  });

  it.each([undefined, '0.0.0-local+abc1234', 'dev'])(
    'version %s : jamais vérifiée, GitHub non contacté',
    async (version) => {
      await start(version);
      releaseReply(RELEASE);
      await app.monitoring.tick();
      expect(agent.pendingInterceptors()).toHaveLength(1);
      expect(await state()).toMatchObject({ status: 'unsupported', latest: null });
      expect(emitted).toEqual([]);
    },
  );
});

describe('accès', () => {
  it('réservé aux admins', async () => {
    await start('1.5.0');
    const user = new TestBrowser(() => app);
    expect((await user.login(USER)).statusCode).toBe(200);
    expect((await user.get('/api/a-propos/update')).statusCode).toBe(403);
    expect((await new TestBrowser(() => app).get('/api/a-propos/update')).statusCode).toBe(401);
  });
});
