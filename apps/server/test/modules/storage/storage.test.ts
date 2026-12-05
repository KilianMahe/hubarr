// SPDX-License-Identifier: AGPL-3.0-or-later
// Prévision du stockage (lot 38) : tendance et saturation (données
// insuffisantes, volume stable, volume qui se remplit), courbe par jour,
// relevé horaire au passage du monitoring (disques Radarr, pools TrueNAS),
// reprise après redémarrage, purge à 90 jours, route et notification sous le
// seuil. Le refus des non-admins est couvert par `plugins/route-policies.test.ts`.

import {
  storageForecastResponseSchema,
  type StorageForecastResponse,
  type TrueNasPool,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { MockAgent } from 'undici';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../../../src/app';
import type { AppDatabase } from '../../../src/db/client';
import { storageSamples } from '../../../src/db/schema';
import { createInstance } from '../../../src/modules/instances/instances';
import { saveMonitoringSettings } from '../../../src/modules/monitoring/settings';
import { StorageForecaster } from '../../../src/modules/storage/service';
import {
  dailySeries,
  forecastOf,
  linearTrend,
  type StoragePoint,
} from '../../../src/modules/storage/forecast';
import { TestBrowser, UNUSED_DATA_DIR, createTestDatabase, createUser } from '../../helpers';
import { EMAIL, PASSWORD, fakeRadarr, noDns, type FakeRadarr } from '../movies/radarr-env';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const GB = 1_000_000_000;
const RADARR = 'http://radarr.test';

/** Dernière mesure d'une série non vide. */
function last(points: readonly StoragePoint[]): StoragePoint {
  const point = points.at(-1);
  if (point === undefined) throw new Error('série vide');
  return point;
}

describe('tendance et saturation', () => {
  const start = Date.UTC(2026, 10, 1);
  /** Une mesure par jour : `used` Go le premier jour, `perDay` Go de plus chaque jour. */
  const series = (days: number, used: number, perDay: number, total = 1000): StoragePoint[] =>
    Array.from({ length: days }, (_v, i) => ({
      at: start + i * DAY,
      used: (used + perDay * i) * GB,
      total: total * GB,
    }));

  it('moins de 24 h de recul : données insuffisantes', () => {
    const points = [
      { at: start, used: 100 * GB, total: 1000 * GB },
      { at: start + 23 * HOUR, used: 110 * GB, total: 1000 * GB },
    ];
    expect(linearTrend(points)).toBeNull();
    expect(forecastOf(null, points[1] as StoragePoint, start + DAY)).toEqual({
      status: 'insufficient',
      growthPerDay: null,
      fullAt: null,
      daysLeft: null,
    });
  });

  it('croissance régulière : date et jours restants', () => {
    const points = series(10, 500, 10);
    const trend = linearTrend(points);
    expect(trend).not.toBeNull();
    const latest = last(points);
    // 590 Go utilisés, 410 Go libres, 10 Go par jour : 41 jours.
    const result = forecastOf(trend, latest, latest.at);
    expect(result.status).toBe('filling');
    expect(result.growthPerDay).toBe(10 * GB);
    expect(result.daysLeft).toBe(41);
    expect(result.fullAt).toBe(new Date(latest.at + 41 * DAY).toISOString());
    // Deux jours plus tard, sans nouvelle mesure : deux jours de moins.
    expect(forecastOf(trend, latest, latest.at + 2 * DAY).daysLeft).toBe(39);
  });

  it('volume en baisse ou saturation lointaine : stable', () => {
    const down = series(10, 500, -5);
    expect(forecastOf(linearTrend(down), last(down), start).status).toBe('stable');
    // 1 Mo par jour sur 500 Go libres : bien plus de 5 ans.
    const slow = series(10, 500, 0.001);
    const result = forecastOf(linearTrend(slow), last(slow), start);
    expect(result).toMatchObject({ status: 'stable', fullAt: null, daysLeft: null });
    expect(result.growthPerDay).toBe(1_000_000);
  });

  it('saturation dépassée : zéro jour restant', () => {
    const points = series(5, 990, 10);
    const latest = { ...last(points), used: 1000 * GB };
    expect(forecastOf(linearTrend(points), latest, latest.at).daysLeft).toBe(0);
  });

  it('courbe : moyenne par jour et tendance à partir de la première mesure', () => {
    const points = [
      { at: start + 2 * DAY + HOUR, used: 100 * GB, total: 1000 * GB },
      { at: start + 2 * DAY + 3 * HOUR, used: 120 * GB, total: 1000 * GB },
      { at: start + 4 * DAY, used: 150 * GB, total: 1000 * GB },
    ];
    const result = dailySeries(points, linearTrend(points), start, 6);
    expect(result.history).toEqual([null, null, 11, null, 15, null]);
    expect(result.trend.slice(0, 2)).toEqual([null, null]);
    expect(result.trend.slice(2).every((value) => value !== null)).toBe(true);
    expect(dailySeries(points, null, start, 6).trend).toEqual(Array(6).fill(null));
  });
});

describe('relevé et route', () => {
  let app: FastifyInstance;
  let database: AppDatabase;
  let agent: MockAgent;
  let browser: TestBrowser;
  let now: number;
  let radarr: FakeRadarr;
  let free: number;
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
    vi.spyOn(instance.serviceHealth, 'statusFor').mockResolvedValue({
      status: 'up',
      latencyMs: 12,
    });
    vi.spyOn(instance.notifications, 'emit').mockImplementation((event, payload) => {
      emitted.push({ event, key: payload.key, values: payload.values });
      return Promise.resolve('sent');
    });
    return instance;
  }

  beforeEach(async () => {
    now = Date.UTC(2026, 10, 1, 12);
    free = 600 * GB;
    emitted = [];
    agent = new MockAgent();
    agent.disableNetConnect();
    database = await createTestDatabase();
    await createInstance(database.db, 'radarr', { name: 'Films', url: RADARR, apiKey: 'k' }, noDns);
    radarr = fakeRadarr(agent, RADARR);
    radarr.on('GET', '/api/v3/system/status', { version: '5.14.0.9383' });
    radarr.on('GET', '/api/v3/update', []);
    radarr.on('GET', '/api/v3/rootfolder', [{ id: 1, path: '/data/films' }]);
    radarr.onCall('GET', '/api/v3/diskspace', () => ({
      status: 200,
      body: [
        { path: '/', label: 'root', freeSpace: 10 * GB, totalSpace: 50 * GB },
        { path: '/data', label: 'data', freeSpace: free, totalSpace: 1000 * GB },
      ],
    }));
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

  async function forecast(): Promise<StorageForecastResponse> {
    const response = await browser.get('/api/monitoring/storage');
    expect(response.statusCode).toBe(200);
    return storageForecastResponseSchema.parse(response.json());
  }

  it('une mesure par heure au plus, au passage du monitoring', async () => {
    await app.monitoring.tick();
    now += 10 * 60_000;
    await app.monitoring.tick();
    expect(database.db.select().from(storageSamples).all()).toHaveLength(1);
    now += HOUR;
    await app.monitoring.tick();
    const rows = database.db.select().from(storageSamples).all();
    expect(rows).toHaveLength(2);
    // Seul le disque du dossier racine est suivi.
    expect(rows[0]).toMatchObject({
      volume: 'arr:/data',
      name: '/data',
      source: 'arr',
      used: 400 * GB,
      total: 1000 * GB,
    });
  });

  it('relevé vide : nouvel essai au passage suivant', async () => {
    radarr.on('GET', '/api/v3/rootfolder', []);
    await app.storage.tick();
    expect(database.db.select().from(storageSamples).all()).toHaveLength(0);
    radarr.on('GET', '/api/v3/rootfolder', [{ id: 1, path: '/data/films' }]);
    now += 60_000;
    await app.storage.tick();
    expect(database.db.select().from(storageSamples).all()).toHaveLength(1);
  });

  it('reprend la dernière mesure en base après un redémarrage', async () => {
    await app.storage.tick();
    now += 20 * 60_000;
    // Nouveau service : rien en mémoire, la dernière mesure est relue de la base.
    await new StorageForecaster(app, { now: () => now }).tick();
    expect(database.db.select().from(storageSamples).all()).toHaveLength(1);
    now += HOUR;
    await new StorageForecaster(app, { now: () => now }).tick();
    expect(database.db.select().from(storageSamples).all()).toHaveLength(2);
  });

  it('pools TrueNAS ; source injoignable ignorée', async () => {
    vi.spyOn(app.truenas, 'configured').mockReturnValue(true);
    vi.spyOn(app.truenas, 'pools').mockResolvedValue([
      {
        name: 'tank',
        status: 'ONLINE',
        healthy: true,
        size: 8000 * GB,
        allocated: 2000 * GB,
        free: 6000 * GB,
        scan: null,
        // Champs inutiles au relevé omis.
      } as TrueNasPool,
    ]);
    radarr.on('GET', '/api/v3/rootfolder', { message: 'boom' }, 500);
    await app.storage.tick();
    const rows = database.db.select().from(storageSamples).all();
    expect(rows.map((row) => row.volume)).toEqual(['truenas:tank']);
    expect(rows[0]).toMatchObject({ used: 2000 * GB, total: 8000 * GB });
  });

  it('route : prévision et courbe ; notification sous le seuil ; purge à 90 jours', async () => {
    database.db
      .insert(storageSamples)
      .values({
        at: new Date(now - 91 * DAY),
        volume: 'arr:/old',
        name: '/old',
        source: 'arr',
        used: 1,
        total: 2,
      })
      .run();
    // 10 Go de plus par jour pendant 10 jours.
    for (let day = 0; day < 10; day++) {
      await app.storage.tick();
      now += DAY;
      free -= 10 * GB;
    }
    expect(emitted).toEqual([]);
    // Session expirée par les jours écoulés.
    expect((await browser.login({ email: EMAIL, password: PASSWORD })).statusCode).toBe(200);
    const body = await forecast();
    expect(body.days).toBe(30);
    expect(body.alertDays).toBe(30);
    expect(body.volumes).toHaveLength(1);
    const volume = body.volumes[0];
    expect(volume).toMatchObject({
      key: 'arr:/data',
      name: '/data',
      source: 'arr',
      used: 490 * GB,
      usedPercent: 49,
    });
    expect(volume?.forecast.status).toBe('filling');
    expect(volume?.forecast.growthPerDay).toBe(10 * GB);
    expect(volume?.forecast.daysLeft).toBe(50);
    expect(volume?.history).toHaveLength(30);
    expect(volume?.history.at(-1)).toBeNull();
    expect(volume?.history.at(-2)).toBe(49);
    expect(volume?.trend.at(-1)).not.toBeNull();
    // La mesure de plus de 90 jours est purgée.
    expect(
      database.db
        .select()
        .from(storageSamples)
        .all()
        .some((row) => row.volume === 'arr:/old'),
    ).toBe(false);

    // Seuil relevé à 60 jours : notification au relevé suivant.
    saveMonitoringSettings(database.db, { storageAlertDays: 60 });
    await app.storage.tick();
    expect(emitted).toEqual([
      {
        event: 'storage_full',
        key: 'arr:/data',
        values: { volume: '/data', days: 50, percent: 50 },
      },
    ]);
  });
});
