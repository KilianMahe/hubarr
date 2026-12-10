// SPDX-License-Identifier: AGPL-3.0-or-later
// Monitoring des services (lot 3) : échantillons et disponibilité, seuil de la
// notification « injoignable » puis « rétabli » (reprise après redémarrage),
// cumul horaire et purge, versions et mises à jour (API du service, GitHub,
// option désactivée), routes. Le refus des non-admins est couvert par
// `plugins/route-policies.test.ts`.

import {
  SERVICE_RELEASE_SOURCES,
  monitoringHistoryResponseSchema,
  monitoringResponseSchema,
  type MonitoringResponse,
  type ServiceId,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { MockAgent } from 'undici';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../../../src/app';
import type { AppDatabase } from '../../../src/db/client';
import { serviceSamples, serviceSamplesHourly } from '../../../src/db/schema';
import { latestRelease } from '../../../src/integrations/github/releases';
import type { StatusResult } from '../../../src/modules/health/service-health';
import { createInstance } from '../../../src/modules/instances/instances';
import { ServiceMonitor } from '../../../src/modules/monitoring/monitor';
import { history, rollupSamples, uptimes } from '../../../src/modules/monitoring/samples';
import { saveMonitoringSettings } from '../../../src/modules/monitoring/settings';
import { applyServicePatch } from '../../../src/modules/services/config';
import { TestBrowser, UNUSED_DATA_DIR, createTestDatabase, createUser } from '../../helpers';
import { EMAIL, PASSWORD, fakeRadarr, noDns, type FakeRadarr } from '../movies/radarr-env';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const RADARR = 'http://radarr.test';
const SAB = 'http://sab.test';
const GITHUB = 'https://api.github.com';

let app: FastifyInstance;
let database: AppDatabase;
let agent: MockAgent;
let browser: TestBrowser;
let now: number;
let radarr: FakeRadarr;
/** Statut renvoyé par la santé, par cible (`up` 12 ms sinon). */
let statuses: Map<string, StatusResult>;
let emitted: { event: string; key: string; values: unknown }[];

function build(): FastifyInstance {
  const instance = buildApp({
    database,
    dataDir: UNUSED_DATA_DIR,
    dispatcher: agent,
    now: () => now,
    watchSyncIntervalMs: 0,
    ...noDns,
  });
  vi.spyOn(instance.serviceHealth, 'statusFor').mockImplementation(
    (service: ServiceId, slug?: string) =>
      Promise.resolve(
        statuses.get(slug === undefined ? service : `${service}:${slug}`) ?? {
          status: 'up',
          latencyMs: 12,
        },
      ),
  );
  vi.spyOn(instance.notifications, 'emit').mockImplementation((event, payload) => {
    emitted.push({ event, key: payload.key, values: payload.values });
    return Promise.resolve('sent');
  });
  return instance;
}

beforeEach(async () => {
  now = Date.UTC(2026, 10, 29, 12);
  statuses = new Map();
  emitted = [];
  agent = new MockAgent();
  agent.disableNetConnect();
  database = await createTestDatabase();
  await createInstance(database.db, 'radarr', { name: 'Films', url: RADARR, apiKey: 'k' }, noDns);
  radarr = fakeRadarr(agent, RADARR);
  radarr.on('GET', '/api/v3/system/status', { version: '5.14.0.9383' });
  radarr.on('GET', '/api/v3/update', [
    { version: '5.15.0.9412', installed: false, latest: true },
    { version: '5.14.0.9383', installed: true, latest: false },
  ]);
  app = build();
  await createUser(database, { email: EMAIL, password: PASSWORD, role: 'admin' });
  browser = new TestBrowser(() => app);
  expect((await browser.login({ email: EMAIL, password: PASSWORD })).statusCode).toBe(200);
});

afterEach(async () => {
  vi.restoreAllMocks();
  await app.close();
  await agent.close();
});

async function snapshot(): Promise<MonitoringResponse> {
  const response = await browser.get('/api/monitoring');
  expect(response.statusCode).toBe(200);
  return monitoringResponseSchema.parse(response.json());
}

/** Passages successifs, `minutes` minutes d'écart. */
async function ticks(count: number, minutes = 1): Promise<void> {
  for (let i = 0; i < count; i++) {
    await app.monitoring.tick();
    now += minutes * MINUTE;
  }
}

describe('échantillons et disponibilité', () => {
  it('une sonde par cible configurée ; disponibilité sur 24 h', async () => {
    await ticks(3);
    statuses.set('radarr:films', { status: 'down', latencyMs: null });
    await ticks(1);
    const rows = database.db.select().from(serviceSamples).all();
    expect(rows).toHaveLength(4);
    expect(rows.at(-1)).toMatchObject({ target: 'radarr:films', ok: false, latencyMs: null });

    const data = await snapshot();
    expect(data.services).toHaveLength(1);
    expect(data.services[0]).toMatchObject({
      key: 'radarr:films',
      service: 'radarr',
      instance: 'films',
      name: 'Films',
      status: 'down',
      latencyMs: null,
      version: '5.14.0.9383',
      update: { version: '5.15.0.9412', source: 'service', url: null },
      uptime: { day: 0.75, week: 0.75, month: 0.75 },
    });
    expect(data.services[0]?.downSince).toBe(new Date(now - MINUTE).toISOString());
  });

  it('ni service non configuré, ni TMDB', async () => {
    applyServicePatch(database.db, 'tmdb', { apiKey: 'k' });
    await ticks(1);
    expect((await snapshot()).services.map((row) => row.key)).toEqual(['radarr:films']);
  });

  it('Glances configuré : suivi après TrueNAS', async () => {
    applyServicePatch(database.db, 'truenas', { url: 'https://nas', apiKey: '1-k' });
    applyServicePatch(database.db, 'glances', { url: 'http://glances:61208' });
    await ticks(1);
    expect((await snapshot()).services.map((row) => row.key)).toEqual([
      'radarr:films',
      'truenas',
      'glances',
    ]);
  });
});

describe('notifications', () => {
  it('« injoignable » après le seuil continu, une seule fois, puis « rétabli »', async () => {
    statuses.set('radarr:films', { status: 'down', latencyMs: null });
    await ticks(5);
    expect(emitted.filter((e) => e.event === 'service_down')).toEqual([]);
    await ticks(3);
    const down = emitted.filter((e) => e.event === 'service_down');
    expect(down).toHaveLength(1);
    expect(down[0]?.values).toEqual({ service: 'Films', minutes: 5 });

    statuses.delete('radarr:films');
    await ticks(1);
    const up = emitted.filter((e) => e.event === 'service_up');
    expect(up).toHaveLength(1);
    expect(up[0]?.key).toBe(down[0]?.key);
  });

  it('pas de « rétabli » pour une coupure plus courte que le seuil', async () => {
    saveMonitoringSettings(database.db, { downAfterMinutes: 10 });
    statuses.set('radarr:films', { status: 'degraded', latencyMs: null });
    await ticks(4);
    statuses.delete('radarr:films');
    await ticks(1);
    expect(emitted.filter((e) => e.event.startsWith('service_'))).toEqual([]);
  });

  it('reprend l’incident en cours après un redémarrage', async () => {
    statuses.set('radarr:films', { status: 'down', latencyMs: null });
    await ticks(7);
    expect(emitted.filter((e) => e.event === 'service_down')).toHaveLength(1);

    // Nouveau sondeur sur la même base : incident déjà notifié, pas de doublon.
    const restarted = new ServiceMonitor(app, { now: () => now });
    await restarted.tick();
    expect(emitted.filter((e) => e.event === 'service_down')).toHaveLength(1);
    statuses.delete('radarr:films');
    await restarted.tick();
    expect(emitted.filter((e) => e.event === 'service_up')).toHaveLength(1);
  });

  it('notifie une mise à jour disponible', async () => {
    await ticks(1);
    expect(emitted.filter((e) => e.event === 'update_available')).toEqual([
      {
        event: 'update_available',
        key: 'radarr:films:5.15.0.9412',
        values: { service: 'Films', version: '5.15.0.9412', current: '5.14.0.9383' },
      },
    ]);
  });
});

describe('étapes isolées (#356)', () => {
  it('une étape en échec n’empêche ni TrueNAS ni le stockage', async () => {
    vi.spyOn(app.serviceHealth, 'statusFor').mockRejectedValue(new Error('base'));
    const truenas = vi.spyOn(app.truenas, 'tick').mockRejectedValue(new Error('truenas'));
    const storage = vi.spyOn(app.storage, 'tick').mockResolvedValue();
    await expect(app.monitoring.tick()).resolves.toBeUndefined();
    expect(truenas).toHaveBeenCalledOnce();
    expect(storage).toHaveBeenCalledOnce();
  });
});

describe('cumul et historique', () => {
  it('cumule par heure au-delà de 48 h, purge au-delà de 90 jours', () => {
    const db = database.db;
    const old = now - 50 * HOUR;
    db.insert(serviceSamples)
      .values([
        { target: 'x', at: new Date(old), ok: true, latencyMs: 100 },
        { target: 'x', at: new Date(old + MINUTE), ok: true, latencyMs: 300 },
        { target: 'x', at: new Date(old + 2 * MINUTE), ok: false, latencyMs: null },
        { target: 'x', at: new Date(now - HOUR), ok: true, latencyMs: 50 },
      ])
      .run();
    db.insert(serviceSamplesHourly)
      .values({
        target: 'x',
        hour: new Date(now - 91 * 24 * HOUR),
        samples: 60,
        okCount: 60,
        latencySum: 600,
        latencyCount: 60,
      })
      .run();
    expect(rollupSamples(db, now)).toEqual({ rolled: 3, purged: 1 });
    expect(db.select().from(serviceSamples).all()).toHaveLength(1);
    expect(db.select().from(serviceSamplesHourly).all()).toEqual([
      {
        target: 'x',
        hour: new Date(Math.floor(old / HOUR) * HOUR),
        samples: 3,
        okCount: 2,
        latencySum: 400,
        latencyCount: 2,
      },
    ]);
    // Cumul + détail : 3 sondes de plus de 48 h et 1 récente.
    expect(uptimes(db, now).get('x')).toEqual({ day: 1, week: 0.75, month: 0.75 });
    const week = history(db, '7d', now).series.get('x') ?? [];
    expect(week).toHaveLength(56);
    expect(week.filter((cell) => cell.uptime !== null)).toEqual([
      { uptime: 2 / 3, latencyMs: 200 },
      { uptime: 1, latencyMs: 50 },
    ]);
  });

  it('route d’historique : tranches de la période choisie', async () => {
    await ticks(3, 30);
    const response = await browser.get('/api/monitoring/history?range=24h');
    expect(response.statusCode).toBe(200);
    const data = monitoringHistoryResponseSchema.parse(response.json());
    expect(data).toMatchObject({ range: '24h', bucketMinutes: 30 });
    const cells = data.series['radarr:films'] ?? [];
    expect(cells).toHaveLength(48);
    expect(cells.filter((cell) => cell.uptime === 1)).toHaveLength(3);
    expect(cells.at(-1)?.uptime).toBeNull();
  });
});

describe('versions et mises à jour GitHub', () => {
  beforeEach(() => {
    applyServicePatch(database.db, 'sabnzbd', { url: SAB, apiKey: 'k' });
    agent
      .get(SAB)
      .intercept({ path: (path) => path.includes('mode=version'), method: 'GET' })
      .reply(200, { version: '4.3.2' })
      .persist();
  });

  const releaseReply = () =>
    agent
      .get(GITHUB)
      .intercept({ path: '/repos/sabnzbd/sabnzbd/releases/latest', method: 'GET' })
      .reply(200, {
        tag_name: '4.3.3',
        html_url: 'https://github.com/sabnzbd/sabnzbd/releases/tag/4.3.3',
      });

  it('compare la version installée à la dernière release', async () => {
    releaseReply();
    await ticks(1);
    const sab = (await snapshot()).services.find((row) => row.key === 'sabnzbd');
    expect(sab).toMatchObject({
      version: '4.3.2',
      update: {
        version: '4.3.3',
        source: 'github',
        url: 'https://github.com/sabnzbd/sabnzbd/releases/tag/4.3.3',
      },
    });
  });

  it('option désactivée : GitHub n’est pas consulté', async () => {
    releaseReply();
    const response = await browser.post('/api/monitoring/settings', { githubUpdates: false });
    expect(response.statusCode).toBe(200);
    await ticks(1);
    const sab = (await snapshot()).services.find((row) => row.key === 'sabnzbd');
    expect(sab).toMatchObject({ version: '4.3.2', update: null });
  });

  it('Tracearr : version de `public/health`, comparée à sa dernière release', async () => {
    applyServicePatch(database.db, 'tracearr', {
      url: 'http://tracearr.test',
      apiKey: 'trr_pub_x',
    });
    agent
      .get('http://tracearr.test')
      .intercept({ path: '/api/v1/public/health', method: 'GET' })
      .reply(200, {
        status: 'ok',
        version: '3.2.1',
        timestamp: '2026-11-29T12:00:00Z',
        servers: [],
      })
      .persist();
    releaseReply();
    agent
      .get(GITHUB)
      .intercept({ path: '/repos/connorgallopo/Tracearr/releases/latest', method: 'GET' })
      .reply(200, {
        tag_name: 'v3.3.0',
        html_url: 'https://github.com/connorgallopo/Tracearr/releases/tag/v3.3.0',
      });
    await ticks(1);
    expect((await snapshot()).services.find((row) => row.key === 'tracearr')).toMatchObject({
      version: '3.2.1',
      update: { version: '3.3.0', source: 'github' },
    });
  });

  it('Plex : version de la racine, mise à jour de `updater/status`', async () => {
    applyServicePatch(database.db, 'plex', { url: 'http://plex.test', apiKey: 'p-token' });
    const plex = agent.get('http://plex.test');
    plex
      .intercept({ path: '/', method: 'GET', headers: { 'x-plex-token': 'p-token' } })
      .reply(200, { MediaContainer: { version: '1.41.3.9314-a0bfb8370' } })
      .persist();
    plex
      .intercept({ path: '/updater/status', method: 'GET' })
      .reply(200, { MediaContainer: { Release: [{ version: '1.42.0.9500-b1c2d3e4f' }] } })
      .persist();
    await ticks(1);
    expect((await snapshot()).services.find((row) => row.key === 'plex')).toMatchObject({
      version: '1.41.3.9314-a0bfb8370',
      update: { version: '1.42.0.9500-b1c2d3e4f', source: 'service' },
    });
  });

  it('tags seulement : plus grande version stable', async () => {
    agent
      .get(GITHUB)
      .intercept({ path: '/repos/qbittorrent/qBittorrent/tags?per_page=100', method: 'GET' })
      .reply(200, [
        { name: 'release-5.1.0beta1' },
        { name: 'release-5.0.2' },
        { name: 'release-4.6.7' },
        { name: 'release-5.0.10' },
      ]);
    const source = SERVICE_RELEASE_SOURCES.qbittorrent;
    if (source === undefined) throw new Error('source qBittorrent manquante');
    expect(await latestRelease(source, { dispatcher: agent })).toEqual({
      version: '5.0.10',
      url: 'https://github.com/qbittorrent/qBittorrent/releases/tag/release-5.0.10',
    });
  });
});

describe('réglages', () => {
  it('valeurs par défaut, enregistrement partiel, bornes', async () => {
    expect((await snapshot()).settings).toEqual({
      intervalSeconds: 60,
      downAfterMinutes: 5,
      githubUpdates: true,
      storageAlertDays: 30,
    });
    const saved = await browser.post('/api/monitoring/settings', { intervalSeconds: 120 });
    expect(monitoringResponseSchema.parse(saved.json()).settings).toEqual({
      intervalSeconds: 120,
      downAfterMinutes: 5,
      githubUpdates: true,
      storageAlertDays: 30,
    });
    expect(
      (await browser.post('/api/monitoring/settings', { intervalSeconds: 5 })).statusCode,
    ).toBe(400);
    expect(
      (await browser.post('/api/monitoring/settings', { storageAlertDays: 0 })).statusCode,
    ).toBe(400);
  });

  it('« Actualiser » lance un passage', async () => {
    const response = await browser.post('/api/monitoring/refresh', {});
    expect(response.statusCode).toBe(200);
    expect(monitoringResponseSchema.parse(response.json()).services[0]?.status).toBe('up');
  });
});
