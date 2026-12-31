// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Carte graphique (Vikunja #308) : routes (admins seulement, service
// configuré, CSRF sur les réglages), aperçu sur un faux gpu-dashboard (clé en
// `X-Api-Key`), motifs d'échec, relevé figé, mesures du monitoring par carte,
// cumul horaire et historique, alerte de température, version.

import { gpuHistorySchema, gpuOverviewSchema, gpuSettingsSchema } from '@hubarr/shared';
import { sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { MockAgent } from 'undici';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

const ORIGIN = 'http://gpu.test:8080';
const KEY = 'cle-de-test';
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const NVIDIA = '0000:09:00.0';
const INTEL = '0000:00:02.0';

interface FakeState {
  status: number;
  /** Horodatage figé du relevé (secondes) ; `null` : l'heure courante. */
  timestamp: number | null;
  temperature: number;
  utilization: number;
}

/** Faux gpu-dashboard : une carte NVIDIA et une carte Intel (moteur vidéo unique). */
function fakeGpuDashboard(agent: MockAgent, now: () => number): FakeState {
  const state: FakeState = { status: 200, timestamp: null, temperature: 60, utilization: 40 };
  agent
    .get(ORIGIN)
    .intercept({ path: () => true, method: 'GET' })
    .reply((options) => {
      const headers = (options.headers ?? {}) as Record<string, string>;
      const key = Object.entries(headers).find(([name]) => name.toLowerCase() === 'x-api-key')?.[1];
      const json = (statusCode: number, body: unknown) => ({
        statusCode,
        data: JSON.stringify(body),
        responseOptions: { headers: { 'content-type': 'application/json' } },
      });
      if (key !== KEY) return json(401, { detail: 'API key required' });
      if (state.status !== 200) return json(state.status, {});
      if (options.path === '/api/v1/version') return json(200, { version: '0.2.1' });
      if (options.path !== '/api/v1/gpus') return json(404, {});
      return json(200, {
        timestamp: state.timestamp ?? now() / 1000,
        gpus: [
          {
            id: NVIDIA,
            vendor: 'nvidia',
            name: 'GTX 1050 Ti',
            utilization: state.utilization,
            encoder: 20,
            decoder: 10,
            memory_used: 1000,
            memory_total: 4000,
            temperature: state.temperature,
            power: null,
          },
          { id: INTEL, vendor: 'intel', name: 'UHD 630', utilization: 5, video: 30 },
        ],
        warnings: [],
      });
    })
    .persist();
  return state;
}

describe('page Carte graphique', () => {
  let database: AppDatabase;
  let agent: MockAgent;
  let app: FastifyInstance;
  let browser: TestBrowser;
  let gpu: FakeState;
  let now = 0;

  beforeEach(async () => {
    now = Date.UTC(2026, 11, 31, 12, 0, 0);
    database = await createTestDatabase();
    agent = new MockAgent();
    agent.disableNetConnect();
    gpu = fakeGpuDashboard(agent, () => now);
    app = buildApp({
      database,
      dataDir: UNUSED_DATA_DIR,
      dispatcher: agent,
      now: () => now,
      watchSyncIntervalMs: 0,
      ...noDns,
    });
    applyServicePatch(database.db, 'gpu', { url: ORIGIN, apiKey: KEY });
    await createUser(database, { email: EMAIL, password: PASSWORD, role: 'admin' });
    browser = new TestBrowser(() => app);
    expect((await browser.login({ email: EMAIL, password: PASSWORD })).statusCode).toBe(200);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await app.close();
    await agent.close();
  });

  const measured = (values: (number | null)[]) => values.filter((value) => value !== null);
  const history = async (id: string, range: string) =>
    gpuHistorySchema.parse(
      (await browser.get(`/api/gpu/history?gpu=${encodeURIComponent(id)}&range=${range}`)).json(),
    );
  const count = () =>
    database.db.get<{ count: number }>(sql`SELECT count(*) AS count FROM gpu_metric`).count;

  it('aperçu : mesures de chaque carte, réglages par défaut', async () => {
    const response = await browser.get('/api/gpu');
    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(gpuOverviewSchema.parse(response.json())).toMatchObject({
      error: null,
      gpus: [
        { id: NVIDIA, utilization: 40, encoder: 20, memoryUsed: 1000, power: null },
        { id: INTEL, utilization: 5, encoder: null, video: 30, temperature: null },
      ],
      settings: { temperature: 85, minutes: 10 },
    });
  });

  it('motifs : clé refusée, réponse en erreur, injoignable', async () => {
    gpu.status = 503;
    expect((await app.gpu.overview()).error).toBe('protocol');
    gpu.status = 200;
    applyServicePatch(database.db, 'gpu', { apiKey: 'fausse' });
    expect(await app.gpu.overview()).toMatchObject({ error: 'auth', gpus: [] });
    applyServicePatch(database.db, 'gpu', { url: 'http://ailleurs.test:8080' });
    app.upstream.health.clearAll();
    expect((await app.gpu.overview()).error).toBe('network');
  });

  it('relevé figé : signalé après 3 minutes, sans mesure ; repris au relevé suivant', async () => {
    // Horloge de gpu-dashboard décalée d'un jour : sans effet.
    gpu.timestamp = (now - DAY) / 1000;
    expect((await app.gpu.overview()).error).toBeNull();
    now += 2 * MINUTE;
    expect((await app.gpu.overview()).error).toBeNull();
    now += MINUTE;
    expect(await app.gpu.overview()).toMatchObject({ error: 'stale', gpus: [] });
    await app.gpu.tick();
    expect(count()).toBe(0);
    gpu.timestamp += 180;
    expect((await app.gpu.overview()).error).toBeNull();
  });

  it('accès : anonyme 401, simple utilisateur 403, service non configuré 409', async () => {
    const anonymous = new TestBrowser(() => app);
    expect((await anonymous.get('/api/gpu')).statusCode).toBe(401);
    applyServicePatch(database.db, 'gpu', { remove: true });
    expect((await browser.get('/api/gpu')).statusCode).toBe(409);
    expect((await browser.get(`/api/gpu/history?gpu=${INTEL}`)).statusCode).toBe(409);
    demoteUser(database, EMAIL, {});
    expect((await browser.get('/api/gpu')).statusCode).toBe(403);
    expect((await browser.get(`/api/gpu/history?gpu=${INTEL}`)).statusCode).toBe(403);
    expect((await browser.post('/api/gpu/settings', { minutes: 5 })).statusCode).toBe(403);
  });

  it('réglages : enregistrés en partie, bornés, CSRF exigé, repris par l’aperçu', async () => {
    await browser.get('/api/gpu');
    expect(
      (await browser.post('/api/gpu/settings', { minutes: 5 }, { 'x-csrf-token': 'faux' }))
        .statusCode,
    ).toBe(403);
    expect((await browser.post('/api/gpu/settings', { temperature: 20 })).statusCode).toBe(400);
    const saved = await browser.post('/api/gpu/settings', { temperature: 70 });
    expect(saved.statusCode).toBe(200);
    expect(gpuSettingsSchema.parse(saved.json())).toEqual({ temperature: 70, minutes: 10 });
    const data = gpuOverviewSchema.parse((await browser.get('/api/gpu')).json());
    expect(data.settings.temperature).toBe(70);
  });

  it('mesures : une par carte, cumul horaire par carte au-delà de 48 h, purge après 31 jours', async () => {
    await app.gpu.tick();
    now += MINUTE;
    gpu.utilization = 60;
    await app.gpu.tick();
    expect(count()).toBe(4);
    const day = await history(NVIDIA, '24h');
    expect(day.bucketMinutes).toBe(15);
    expect(measured(day.utilization)).toEqual([50]);
    expect(measured(day.memoryUsed)).toEqual([1000]);
    expect(measured(day.power)).toEqual([]);
    const intel = await history(INTEL, '24h');
    expect(measured(intel.utilization)).toEqual([5]);
    expect(measured(intel.video)).toEqual([30]);
    expect(measured(intel.temperature)).toEqual([]);

    now += 3 * DAY;
    expect(app.gpu.rollup(now)).toEqual({ rolled: 4, purged: 0 });
    expect(count()).toBe(0);
    for (const range of ['7d', '30d']) {
      expect(measured((await history(NVIDIA, range)).utilization)).toEqual([50]);
      expect(measured((await history(INTEL, range)).utilization)).toEqual([5]);
    }
    now += 30 * DAY;
    expect(app.gpu.rollup(now).purged).toBe(2);
  });

  it('alerte : une seule fois par dépassement, après la durée choisie', async () => {
    const sent: string[] = [];
    vi.spyOn(app.notifications, 'emit').mockImplementation((event, payload) => {
      if (event === 'gpu_alert') sent.push(JSON.stringify(payload));
      return Promise.resolve('sent');
    });
    const tick = async (minutes: number) => {
      now += minutes * MINUTE;
      await app.gpu.tick();
    };
    gpu.temperature = 90;
    await tick(0);
    await tick(9);
    expect(sent).toHaveLength(0);
    // Lecture en échec pendant le dépassement : la durée court toujours.
    gpu.status = 500;
    await tick(0.5);
    gpu.status = 200;
    await tick(0.5);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain('GTX 1050 Ti');
    await tick(20);
    expect(sent).toHaveLength(1);
    // Retour sous le seuil, puis nouveau dépassement.
    gpu.temperature = 60;
    await tick(1);
    gpu.temperature = 90;
    await tick(1);
    await tick(10);
    expect(sent).toHaveLength(2);
  });

  it('monitoring : version lue, aucune mesure sans configuration', async () => {
    const target = { key: 'gpu', service: 'gpu' as const, instance: null, name: 'gpu-dashboard' };
    expect(await readVersion(app, target)).toBe('0.2.1');
    applyServicePatch(database.db, 'gpu', { remove: true });
    await app.gpu.tick();
    expect(count()).toBe(0);
  });
});
