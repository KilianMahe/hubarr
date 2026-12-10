// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Glances (ticket #398) : routes (admins seulement, service configuré,
// CSRF sur les réglages), aperçu sur un faux Glances v5 (mot de passe en
// Basic, utilisateur `glances` par défaut), motifs d'échec (identifiants,
// Glances 4, injoignable), mesures du monitoring, cumul horaire et
// historique, version pour le monitoring ; processus (tri, recherche) et
// alertes, avec leurs droits.

import {
  glancesAlertsSchema,
  glancesHistorySchema,
  glancesOverviewSchema,
  glancesProcessesSchema,
  glancesSettingsSchema,
} from '@hubarr/shared';
import { sql } from 'drizzle-orm';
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

const ORIGIN = 'http://glances.test:61208';
const GIB = 1024 ** 3;
const MINUTE = 60_000;
const BASIC = `Basic ${Buffer.from('glances:secret').toString('base64')}`;

/** Réponses du faux Glances, par plugin. */
function plugins(): Record<string, unknown> {
  return {
    version: { version: '5.0.0', time_since_update: 2, _levels: {} },
    system: { hostname: '0ebac6e0f494', linux_distro: 'Alpine Linux 3.24.4', os_version: '6.12.8' },
    uptime: { seconds: 90061 },
    core: { phys: 2, log: 4 },
    quicklook: {
      cpu: 20,
      cpu_name: 'Intel(R) Core(TM) i5-8500T CPU @ 2.10GHz',
      percpu: [0, 1, 2, 3].map((cpu_number) => ({ cpu_number, total: 10 * (cpu_number + 1) })),
    },
    cpu: { total: 25.04 },
    load: { min1: 1.5, min5: 1, min15: 0.5 },
    mem: { total: 16 * GIB, available: 8 * GIB, free: 2 * GIB, used: 8 * GIB },
    memswap: { total: 4 * GIB, used: 1 * GIB },
    fs: {
      data: [
        { mnt_point: '/etc/hosts', fs_type: 'ext4', size: 100, used: 10, free: 90 },
        { mnt_point: '/rootfs', fs_type: 'ext4', size: 1000, used: 400, free: 600 },
      ],
    },
    diskio: { data: [{ disk_name: 'sda', read_bytes: 2048, write_bytes: 1024 }] },
    network: {
      data: [
        { interface_name: 'lo', bytes_recv: 9, bytes_sent: 9, is_up: true },
        { interface_name: 'eno1', bytes_recv: 2000, bytes_sent: 1000, is_up: true },
      ],
    },
    sensors: {
      data: [
        {
          label: 'Package id 0',
          unit: 'C',
          value: 55,
          warning: 80,
          critical: 100,
          type: 'temperature_core',
        },
      ],
    },
    gpu: { data: [] },
    processcount: { total: 3, running: 1, sleeping: 2, thread: 40 },
    processlist: {
      data: [
        {
          pid: 10,
          name: 'radarr',
          cmdline: ['/app/Radarr'],
          username: 'abc',
          cpu_percent: 2,
          memory_info: { rss: 400 },
        },
        {
          pid: 20,
          name: 'Plex Transcoder',
          cmdline: ['/usr/lib/plex/Plex Transcoder'],
          username: 'abc',
          cpu_percent: 130,
          memory_info: { rss: 900 },
        },
        {
          pid: 1,
          name: 'systemd',
          cmdline: ['/sbin/init'],
          username: 'root',
          cpu_percent: 0,
          memory_info: { rss: 10 },
        },
      ],
    },
    alert: [
      {
        ts: '2026-12-09T11:00:00+00:00',
        plugin: 'cpu',
        field: 'total',
        key: null,
        level: 'critical',
        previous_level: 'ok',
        value: 98,
      },
      {
        ts: '2026-12-09T11:05:00+00:00',
        plugin: 'cpu',
        field: 'total',
        key: null,
        level: 'ok',
        previous_level: 'critical',
        value: 20,
      },
      {
        ts: '2026-12-09T11:30:00+00:00',
        plugin: 'load',
        field: 'min5',
        key: null,
        level: 'warning',
        previous_level: 'ok',
        value: 9.5,
      },
    ],
    containers: {
      data: [
        {
          name: 'plex',
          id: 'abcdef0123456789',
          image: ['plexinc/pms-docker:latest'],
          status: 'running',
          engine: 'docker',
          cpu_percent: 150,
          memory_usage_no_cache: 2 * GIB,
          memory_limit: 16 * GIB,
          network_rx: 100,
          network_tx: 200,
          io_rx: 0,
          io_wx: 0,
          started_at: 1796789064,
        },
        {
          name: 'radarr',
          id: '0123456789abcdef',
          image: ['lscr.io/linuxserver/radarr:latest'],
          status: 'healthy',
          cpu_percent: 2,
          memory_usage_no_cache: 1 * GIB,
        },
      ],
    },
  };
}

/** Faux Glances : `status` force la réponse de la version (401, 404…). */
function fakeGlances(agent: MockAgent) {
  const state = { status: 200, calls: [] as { path: string; authorization: string | undefined }[] };
  agent
    .get(ORIGIN)
    .intercept({ path: () => true, method: 'GET' })
    .reply((options) => {
      const headers = (options.headers ?? {}) as Record<string, string>;
      const authorization = Object.entries(headers).find(
        ([key]) => key.toLowerCase() === 'authorization',
      )?.[1];
      state.calls.push({ path: options.path, authorization });
      const json = (statusCode: number, body: unknown) => ({
        statusCode,
        data: JSON.stringify(body),
        responseOptions: { headers: { 'content-type': 'application/json' } },
      });
      if (authorization !== BASIC) return json(401, { detail: 'Unauthorized' });
      const match = /^\/api\/5\/([a-z]+)$/.exec(options.path);
      if (match?.[1] === 'version' && state.status !== 200) return json(state.status, {});
      const body = match ? plugins()[match[1] ?? ''] : undefined;
      return body === undefined ? json(404, { detail: 'Not Found' }) : json(200, body);
    })
    .persist();
  return state;
}

describe('page Glances', () => {
  let database: AppDatabase;
  let agent: MockAgent;
  let app: FastifyInstance;
  let browser: TestBrowser;
  let glances: ReturnType<typeof fakeGlances>;
  let now = Date.UTC(2026, 11, 9, 12, 0, 0);

  beforeEach(async () => {
    now = Date.UTC(2026, 11, 9, 12, 0, 0);
    database = await createTestDatabase();
    agent = new MockAgent();
    agent.disableNetConnect();
    glances = fakeGlances(agent);
    app = buildApp({
      database,
      dataDir: UNUSED_DATA_DIR,
      dispatcher: agent,
      now: () => now,
      watchSyncIntervalMs: 0,
      ...noDns,
    });
    // Mot de passe seul : utilisateur `glances` par défaut.
    applyServicePatch(database.db, 'glances', { url: ORIGIN, password: 'secret' });
    await createUser(database, { email: EMAIL, password: PASSWORD, role: 'admin' });
    browser = new TestBrowser(() => app);
    expect((await browser.login({ email: EMAIL, password: PASSWORD })).statusCode).toBe(200);
  });

  afterEach(async () => {
    await app.close();
    await agent.close();
  });

  it('aperçu : système, processeur, mémoire, volumes, disques, réseau, conteneurs', async () => {
    const response = await browser.get('/api/glances');
    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toBe('no-store');
    const data = glancesOverviewSchema.parse(response.json());
    expect(data).toMatchObject({
      error: null,
      version: '5.0.0',
      system: {
        name: '0ebac6e0f494',
        os: 'Alpine Linux 3.24.4',
        kernel: '6.12.8',
        uptimeSeconds: 90061,
        cores: 4,
        physicalCores: 2,
      },
      cpu: { usage: 25, temperature: 55, threads: [10, 20, 30, 40], load: { one: 1.5 } },
      memory: { total: 16 * GIB, used: 8 * GIB, cache: 6 * GIB, free: 2 * GIB, swapUsed: GIB },
      filesystems: [{ mount: '/rootfs', total: 1000 }],
      disks: [{ name: 'sda', readRate: 2048, writeRate: 1024 }],
      interfaces: [{ name: 'eno1', hidden: false, inRate: 2000, outRate: 1000 }],
      gpus: [],
      containers: [
        { name: 'plex', id: 'abcdef012345', cpu: 150, memory: 2 * GIB },
        { name: 'radarr', status: 'healthy' },
      ],
      settings: { name: '', hiddenInterfaces: [] },
    });
    // Système et cœurs gardés 10 min : relus une seule fois.
    await browser.get('/api/glances');
    now += 2000;
    await app.glances.overview();
    expect(glances.calls.filter((call) => call.path === '/api/5/system')).toHaveLength(1);
    expect(glances.calls.some((call) => call.path === '/api/5/all')).toBe(false);
  });

  it('motifs : identifiants refusés, Glances 4, injoignable', async () => {
    for (const [status, reason] of [
      [401, 'auth'],
      [404, 'version'],
      [500, 'protocol'],
    ] as const) {
      glances.status = status;
      const data = glancesOverviewSchema.parse(await app.glances.overview());
      expect(data.error).toBe(reason);
      expect(data.containers).toEqual([]);
    }
    glances.status = 200;
    applyServicePatch(database.db, 'glances', { url: 'http://ailleurs.test:61208' });
    app.upstream.health.clearAll();
    expect((await app.glances.overview()).error).toBe('network');
  });

  it('processus : compteurs, tri et recherche sur toute la liste', async () => {
    const response = await browser.get('/api/glances/processes');
    expect(response.statusCode).toBe(200);
    const data = glancesProcessesSchema.parse(response.json());
    expect(data.error).toBeNull();
    expect(data.summary).toEqual({ total: 3, running: 1, sleeping: 2, threads: 40 });
    expect(data.processes.map((process) => process.pid)).toEqual([20, 10, 1]);
    const sorted = glancesProcessesSchema.parse(
      (await browser.get('/api/glances/processes?sort=name&dir=asc&q=abc')).json(),
    );
    expect(sorted.matched).toBe(2);
    expect(sorted.processes.map((process) => process.name)).toEqual(['Plex Transcoder', 'radarr']);
    // Paramètres inconnus : tri par processeur décroissant.
    const fallback = glancesProcessesSchema.parse(
      (await browser.get('/api/glances/processes?sort=x&dir=y')).json(),
    );
    expect(fallback.processes[0]?.pid).toBe(20);
  });

  it('alertes : en cours et historique ; motif si Glances est illisible', async () => {
    const response = await browser.get('/api/glances/alerts');
    expect(response.statusCode).toBe(200);
    const data = glancesAlertsSchema.parse(response.json());
    expect(data.error).toBeNull();
    expect(data.active.map((alert) => `${alert.plugin}.${alert.field}`)).toEqual(['load.min5']);
    expect(data.events).toHaveLength(3);

    applyServicePatch(database.db, 'glances', { password: 'faux' });
    now += MINUTE;
    const denied = glancesAlertsSchema.parse((await browser.get('/api/glances/alerts')).json());
    expect(denied).toEqual({ error: 'auth', active: [], events: [] });
    const processes = glancesProcessesSchema.parse(
      (await browser.get('/api/glances/processes')).json(),
    );
    expect(processes).toMatchObject({ error: 'auth', summary: null, matched: 0, processes: [] });
  });

  it('accès : anonyme 401, simple utilisateur 403, service non configuré 409', async () => {
    const anonymous = new TestBrowser(() => app);
    expect((await anonymous.get('/api/glances')).statusCode).toBe(401);
    applyServicePatch(database.db, 'glances', { remove: true });
    expect((await browser.get('/api/glances')).statusCode).toBe(409);
    expect((await browser.get('/api/glances/history')).statusCode).toBe(409);
    expect((await browser.get('/api/glances/processes')).statusCode).toBe(409);
    expect((await browser.get('/api/glances/alerts')).statusCode).toBe(409);
    demoteUser(database, EMAIL, {});
    expect((await browser.get('/api/glances')).statusCode).toBe(403);
    expect((await browser.get('/api/glances/processes')).statusCode).toBe(403);
    expect((await browser.get('/api/glances/alerts')).statusCode).toBe(403);
    expect((await browser.post('/api/glances/settings', { name: 'NAS' })).statusCode).toBe(403);
  });

  it('réglages : nom affiché et interface masquée (CSRF exigé), exclue du cumul réseau', async () => {
    const noCsrf = await browser.post(
      '/api/glances/settings',
      { name: 'NAS' },
      { 'x-csrf-token': 'faux' },
    );
    expect(noCsrf.statusCode).toBe(403);
    const saved = await browser.post('/api/glances/settings', {
      name: 'NAS',
      hiddenInterfaces: ['eno1'],
    });
    expect(saved.statusCode).toBe(200);
    expect(glancesSettingsSchema.parse(saved.json())).toEqual({
      name: 'NAS',
      hiddenInterfaces: ['eno1'],
    });
    expect((await browser.post('/api/glances/settings', { name: 'x'.repeat(65) })).statusCode).toBe(
      400,
    );
    const data = glancesOverviewSchema.parse((await browser.get('/api/glances')).json());
    expect(data.system?.name).toBe('NAS');
    expect(data.interfaces[0]?.hidden).toBe(true);
    await app.glances.tick();
    const history = glancesHistorySchema.parse((await browser.get('/api/glances/history')).json());
    expect(history.netIn.every((value) => value === null)).toBe(true);
    expect(history.cpu.filter((value) => value !== null)).toEqual([25]);
  });

  it('mesures : historique, cumul horaire au-delà de 48 h, purge après 31 jours', async () => {
    await app.glances.tick();
    const day = glancesHistorySchema.parse(
      (await browser.get('/api/glances/history?range=24h')).json(),
    );
    expect(day.bucketMinutes).toBe(15);
    expect(day.cpu.filter((value) => value !== null)).toEqual([25]);
    expect(day.load.filter((value) => value !== null)).toEqual([1.5]);
    expect(day.memoryUsed.filter((value) => value !== null)).toEqual([8 * GIB]);
    expect(day.temperature.filter((value) => value !== null)).toEqual([55]);
    expect(day.netIn.filter((value) => value !== null)).toEqual([2000]);
    expect(day.containersCpu.filter((value) => value !== null)).toEqual([152]);
    expect(day.containersMemory.filter((value) => value !== null)).toEqual([3 * GIB]);

    // Glances illisible : aucune mesure enregistrée.
    glances.status = 401;
    now += MINUTE;
    await app.glances.tick();
    const count = () =>
      database.db.get<{ count: number }>(sql`SELECT count(*) AS count FROM glances_metric`).count;
    expect(count()).toBe(1);

    now += 3 * 24 * 60 * MINUTE;
    expect(app.glances.rollup(now)).toEqual({ rolled: 1, purged: 0 });
    expect(count()).toBe(0);
    for (const range of ['7d', '30d'] as const) {
      const history = glancesHistorySchema.parse(
        (await browser.get(`/api/glances/history?range=${range}`)).json(),
      );
      expect(history.cpu.filter((value) => value !== null)).toEqual([25]);
    }
    now += 30 * 24 * 60 * MINUTE;
    expect(app.glances.rollup(now).purged).toBe(1);
  });

  it('monitoring : version lue, aucune mesure sans configuration', async () => {
    const target = { key: 'glances', service: 'glances' as const, instance: null, name: 'Glances' };
    expect(await readVersion(app, target)).toBe('5.0.0');
    applyServicePatch(database.db, 'glances', { remove: true });
    await app.glances.tick();
    const raw = database.db.get<{ count: number }>(
      sql`SELECT count(*) AS count FROM glances_metric`,
    );
    expect(raw.count).toBe(0);
  });
});
