// SPDX-License-Identifier: AGPL-3.0-or-later
// Prévision du stockage (lot 38). Appelé à chaque passage du sondeur du
// monitoring, `tick` relève au plus une fois par heure l'occupation des
// volumes (la dernière mesure en base est reprise au démarrage) :
//
// - disques Radarr/Sonarr portant un dossier racine, toutes instances
//   actives, dédoublonnés comme le widget « Espace disque » (`diskUsage`) ;
// - pools TrueNAS (capacité utile du dataset racine).
//
// Mesures gardées 90 jours (`storage_sample`). Après chaque relevé, un volume
// dont la saturation estimée tombe sous `storageAlertDays` jours est notifié
// (`storage_full`, une fois par semaine et par volume au plus, par
// l'anti-répétition des notifications).

import {
  STORAGE_FORECAST_DAYS,
  type StorageForecastResponse,
  type StorageSource,
  type StorageVolume,
} from '@hubarr/shared';
import { gte, lt, max } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { storageSamples } from '../../db/schema';
import { diskUsage, type InstanceDisks } from '../dashboard/stats';
import { listEnabledInstances } from '../instances/instances';
import { readMonitoringSettings } from '../monitoring/settings';
import { radarrClient, sonarrClient } from '../services/clients';
import { dailySeries, forecastOf, linearTrend, type StoragePoint } from './forecast';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Une mesure par heure au plus. */
export const STORAGE_SAMPLE_INTERVAL_MS = HOUR;
/** Mesures gardées 90 jours. */
export const STORAGE_RETENTION_MS = 90 * DAY;
/** Page de Hubarr ouverte au clic sur la notification. */
const STORAGE_PATH = '/monitoring';

/** Volume mesuré lors d'un relevé. */
export interface MeasuredVolume {
  key: string;
  name: string;
  source: StorageSource;
  used: number;
  total: number;
}

export interface StorageForecasterOptions {
  now?: () => number;
}

export class StorageForecaster {
  readonly #app: FastifyInstance;
  readonly #now: () => number;
  /** Dernier relevé (`undefined` : pas encore relu de la base). */
  #lastAt: number | null | undefined;

  constructor(app: FastifyInstance, options: StorageForecasterOptions = {}) {
    this.#app = app;
    this.#now = options.now ?? Date.now;
  }

  /** Passage du monitoring : relevé horaire, purge et notifications. Ne lève jamais. */
  async tick(): Promise<void> {
    const now = this.#now();
    if (this.#lastAt === undefined) {
      const row = this.#app.db
        .select({ at: max(storageSamples.at) })
        .from(storageSamples)
        .get();
      this.#lastAt = row?.at?.getTime() ?? null;
    }
    if (this.#lastAt !== null && now - this.#lastAt < STORAGE_SAMPLE_INTERVAL_MS) return;
    let volumes: MeasuredVolume[];
    try {
      volumes = await this.measure();
    } catch (error) {
      this.#app.log.warn({ err: error }, 'stockage : relevé en échec');
      return;
    }
    // Rien de mesuré (aucune source configurée ou joignable) : nouvel essai au passage suivant.
    if (volumes.length === 0) return;
    this.#lastAt = now;
    this.record(volumes, now);
    this.notify(now);
  }

  /** Occupation actuelle des volumes ; une source injoignable est ignorée. */
  async measure(): Promise<MeasuredVolume[]> {
    const app = this.#app;
    const instances = [
      ...listEnabledInstances(app.db, 'radarr').map((row) => ({
        service: 'radarr' as const,
        row,
        client: radarrClient(app, row),
      })),
      ...listEnabledInstances(app.db, 'sonarr').map((row) => ({
        service: 'sonarr' as const,
        row,
        client: sonarrClient(app, row),
      })),
    ];
    const [sources, pools] = await Promise.all([
      Promise.all(
        instances.map(async ({ service, row, client }): Promise<InstanceDisks | null> => {
          try {
            const [disks, roots] = await Promise.all([client.diskSpace(), client.rootFolders()]);
            return {
              service,
              instance: row.name,
              disks,
              roots: roots.map((root) => root.path ?? '').filter((path) => path !== ''),
            };
          } catch (error) {
            app.log.info({ err: error, instance: row.slug }, 'stockage : disques illisibles');
            return null;
          }
        }),
      ),
      app.truenas.configured()
        ? app.truenas.pools().catch((error: unknown) => {
            app.log.info({ err: error }, 'stockage : pools TrueNAS illisibles');
            return [];
          })
        : Promise.resolve([]),
    ]);
    const volumes: MeasuredVolume[] = diskUsage(sources.filter((s) => s !== null)).map((disk) => ({
      key: `arr:${disk.path}`,
      name: disk.path,
      source: 'arr',
      used: disk.totalSpace - disk.freeSpace,
      total: disk.totalSpace,
    }));
    for (const pool of pools) {
      if (pool.size === null || pool.allocated === null || pool.size <= 0) continue;
      volumes.push({
        key: `truenas:${pool.name}`,
        name: pool.name,
        source: 'truenas',
        used: pool.allocated,
        total: pool.size,
      });
    }
    return volumes;
  }

  /** Enregistre un relevé et purge les mesures de plus de 90 jours. */
  record(volumes: readonly MeasuredVolume[], now: number): void {
    const db = this.#app.db;
    db.transaction((tx) => {
      if (volumes.length > 0) {
        tx.insert(storageSamples)
          .values(
            volumes.map((volume) => ({
              at: new Date(now),
              volume: volume.key,
              name: volume.name,
              source: volume.source,
              used: Math.round(volume.used),
              total: Math.round(volume.total),
            })),
          )
          .run();
      }
      tx.delete(storageSamples)
        .where(lt(storageSamples.at, new Date(now - STORAGE_RETENTION_MS)))
        .run();
    });
  }

  /**
   * Volumes mesurés ces 30 derniers jours : dernière mesure, prévision et
   * courbe par jour (jours alignés sur minuit UTC, le dernier contient
   * maintenant). Les plus proches de la saturation d'abord, puis les plus
   * remplis.
   */
  snapshot(now = this.#now()): StorageForecastResponse {
    const days = STORAGE_FORECAST_DAYS;
    const start = (Math.floor(now / DAY) + 1) * DAY - days * DAY;
    const from = Math.min(start, now - days * DAY);
    const rows = this.#app.db
      .select()
      .from(storageSamples)
      .where(gte(storageSamples.at, new Date(from)))
      .orderBy(storageSamples.at)
      .all();
    const byVolume = new Map<string, typeof rows>();
    for (const row of rows) {
      const list = byVolume.get(row.volume);
      if (list === undefined) byVolume.set(row.volume, [row]);
      else list.push(row);
    }
    const volumes: StorageVolume[] = [];
    for (const [key, list] of byVolume) {
      const latestRow = list.at(-1);
      if (latestRow === undefined) continue;
      const points: StoragePoint[] = list.map((row) => ({
        at: row.at.getTime(),
        used: row.used,
        total: row.total,
      }));
      const window = points.filter((point) => point.at >= now - days * DAY);
      const latest: StoragePoint = {
        at: latestRow.at.getTime(),
        used: latestRow.used,
        total: latestRow.total,
      };
      const trend = linearTrend(window);
      const series = dailySeries(points, trend, start, days);
      volumes.push({
        key,
        name: latestRow.name,
        source: latestRow.source,
        used: latest.used,
        total: latest.total,
        usedPercent:
          latest.total > 0
            ? Math.min(100, Math.round((latest.used / latest.total) * 1000) / 10)
            : 0,
        measuredAt: new Date(latest.at).toISOString(),
        forecast: forecastOf(trend, latest, now),
        history: series.history,
        trend: series.trend,
      });
    }
    volumes.sort((a, b) => {
      const left = a.forecast.daysLeft ?? Infinity;
      const right = b.forecast.daysLeft ?? Infinity;
      return left === right ? b.usedPercent - a.usedPercent : left - right;
    });
    return {
      start: new Date(start).toISOString(),
      days,
      alertDays: readMonitoringSettings(this.#app.db).storageAlertDays,
      volumes,
    };
  }

  /** Notifie les volumes dont la saturation estimée tombe sous le seuil. */
  notify(now: number): void {
    const { alertDays, volumes } = this.snapshot(now);
    for (const volume of volumes) {
      const { daysLeft } = volume.forecast;
      if (volume.forecast.status !== 'filling' || daysLeft === null || daysLeft > alertDays)
        continue;
      void this.#app.notifications.emit('storage_full', {
        key: volume.key,
        values: { volume: volume.name, days: daysLeft, percent: Math.round(volume.usedPercent) },
        path: STORAGE_PATH,
      });
    }
  }
}
