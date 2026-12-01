// SPDX-License-Identifier: AGPL-3.0-or-later
// Échantillons du monitoring :
// - `service_sample` : une ligne par sonde, gardée 48 h ;
// - au-delà, cumul par heure (`service_sample_hourly` : nombre de sondes,
//   réussites, somme et nombre des latences), gardé 90 jours.
// Les deux tables ne se recouvrent pas (une sonde cumulée est supprimée) :
// disponibilité et historique additionnent simplement les deux.
// Les nombres liés aux requêtes sont des réels pour SQLite : les divisions
// entières passent par `CAST(… AS INTEGER)`.

import {
  MONITORING_RANGE_SPECS,
  type MonitoringBucket,
  type MonitoringRange,
  type Uptime,
} from '@hubarr/shared';
import { desc, eq, sql } from 'drizzle-orm';
import type { Db } from '../../db/client';
import { serviceSamples } from '../../db/schema';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Sondes détaillées gardées 48 h. */
export const RAW_RETENTION_MS = 48 * HOUR;
/** Cumuls horaires gardés 90 jours. */
export const HOURLY_RETENTION_MS = 90 * DAY;

export interface Sample {
  target: string;
  at: number;
  ok: boolean;
  latencyMs: number | null;
}

export function recordSamples(db: Db, samples: Sample[]): void {
  if (samples.length === 0) return;
  db.insert(serviceSamples)
    .values(
      samples.map((sample) => ({
        target: sample.target,
        at: new Date(sample.at),
        ok: sample.ok,
        latencyMs: sample.ok ? sample.latencyMs : null,
      })),
    )
    .run();
}

/**
 * Cumule par heure les sondes de plus de 48 h (heures complètes seulement),
 * les supprime, puis supprime les cumuls de plus de 90 jours.
 */
export function rollupSamples(db: Db, now: number): { rolled: number; purged: number } {
  const cutoff = Math.floor((now - RAW_RETENTION_MS) / HOUR) * HOUR;
  const limit = now - HOURLY_RETENTION_MS;
  return db.transaction((tx) => {
    tx.run(sql`
      INSERT INTO service_sample_hourly (target, hour, samples, ok_count, latency_sum, latency_count)
      SELECT target, CAST(at / ${HOUR} AS INTEGER) * ${HOUR} AS bucket, count(*), sum(ok),
             coalesce(sum(latency_ms), 0), count(latency_ms)
      FROM service_sample WHERE at < ${cutoff}
      GROUP BY target, bucket
      ON CONFLICT (target, hour) DO UPDATE SET
        samples = samples + excluded.samples,
        ok_count = ok_count + excluded.ok_count,
        latency_sum = latency_sum + excluded.latency_sum,
        latency_count = latency_count + excluded.latency_count
    `);
    const rolled = tx.run(sql`DELETE FROM service_sample WHERE at < ${cutoff}`).changes;
    const purged = tx.run(sql`DELETE FROM service_sample_hourly WHERE hour < ${limit}`).changes;
    return { rolled, purged };
  });
}

interface CountRow {
  target: string;
  samples: number;
  ok: number;
}

/** Sondes et réussites de chaque cible depuis `from`. */
function countsSince(db: Db, from: number): Map<string, { samples: number; ok: number }> {
  const rows = [
    ...db.all<CountRow>(sql`
      SELECT target, count(*) AS samples, sum(ok) AS ok
      FROM service_sample WHERE at >= ${from} GROUP BY target`),
    ...db.all<CountRow>(sql`
      SELECT target, sum(samples) AS samples, sum(ok_count) AS ok
      FROM service_sample_hourly WHERE hour >= ${from} GROUP BY target`),
  ];
  const counts = new Map<string, { samples: number; ok: number }>();
  for (const row of rows) {
    const current = counts.get(row.target) ?? { samples: 0, ok: 0 };
    counts.set(row.target, { samples: current.samples + row.samples, ok: current.ok + row.ok });
  }
  return counts;
}

const ratio = (count: { samples: number; ok: number } | undefined): number | null =>
  count === undefined || count.samples === 0 ? null : count.ok / count.samples;

/** Disponibilité de chaque cible sur 24 h, 7 j et 30 j. */
export function uptimes(db: Db, now: number): Map<string, Uptime> {
  const day = countsSince(db, now - DAY);
  const week = countsSince(db, now - 7 * DAY);
  const month = countsSince(db, now - 30 * DAY);
  const result = new Map<string, Uptime>();
  for (const target of month.keys()) {
    result.set(target, {
      day: ratio(day.get(target)),
      week: ratio(week.get(target)),
      month: ratio(month.get(target)),
    });
  }
  return result;
}

interface BucketRow {
  target: string;
  bucket: number;
  samples: number;
  ok: number;
  latencySum: number | null;
  latencyCount: number;
}

/** Début de la première tranche d'une période (tranches alignées, la dernière contient `now`). */
export function rangeStart(range: MonitoringRange, now: number): number {
  const { buckets, bucketMinutes } = MONITORING_RANGE_SPECS[range];
  const size = bucketMinutes * MINUTE;
  return (Math.floor(now / size) + 1) * size - buckets * size;
}

/** Historique de chaque cible : une tranche par intervalle, de la plus ancienne à la plus récente. */
export function history(
  db: Db,
  range: MonitoringRange,
  now: number,
): { start: number; series: Map<string, MonitoringBucket[]> } {
  const { buckets, bucketMinutes } = MONITORING_RANGE_SPECS[range];
  const size = bucketMinutes * MINUTE;
  const start = rangeStart(range, now);
  const rows = [
    ...db.all<BucketRow>(sql`
      SELECT target, CAST((at - ${start}) / ${size} AS INTEGER) AS bucket, count(*) AS samples, sum(ok) AS ok,
             sum(latency_ms) AS latencySum, count(latency_ms) AS latencyCount
      FROM service_sample WHERE at >= ${start} GROUP BY target, bucket`),
    ...db.all<BucketRow>(sql`
      SELECT target, CAST((hour - ${start}) / ${size} AS INTEGER) AS bucket, sum(samples) AS samples,
             sum(ok_count) AS ok, sum(latency_sum) AS latencySum,
             sum(latency_count) AS latencyCount
      FROM service_sample_hourly WHERE hour >= ${start} GROUP BY target, bucket`),
  ];
  const totals = new Map<string, { samples: number; ok: number; sum: number; count: number }[]>();
  for (const row of rows) {
    if (row.bucket < 0 || row.bucket >= buckets) continue;
    let list = totals.get(row.target);
    if (list === undefined) {
      list = Array.from({ length: buckets }, () => ({ samples: 0, ok: 0, sum: 0, count: 0 }));
      totals.set(row.target, list);
    }
    const cell = list[row.bucket];
    if (cell === undefined) continue;
    cell.samples += row.samples;
    cell.ok += row.ok;
    cell.sum += row.latencySum ?? 0;
    cell.count += row.latencyCount;
  }
  const series = new Map<string, MonitoringBucket[]>();
  for (const [target, list] of totals) {
    series.set(
      target,
      list.map((cell) => ({
        uptime: cell.samples === 0 ? null : cell.ok / cell.samples,
        latencyMs: cell.count === 0 ? null : Math.round(cell.sum / cell.count),
      })),
    );
  }
  return { start, series };
}

/** Dernière sonde d'une cible et début de l'indisponibilité en cours (reprise au démarrage). */
export function lastState(
  db: Db,
  target: string,
): { at: number; ok: boolean; latencyMs: number | null; downSince: number | null } | null {
  const last = db
    .select()
    .from(serviceSamples)
    .where(eq(serviceSamples.target, target))
    .orderBy(desc(serviceSamples.at))
    .get();
  if (last === undefined) return null;
  let downSince: number | null = null;
  if (!last.ok) {
    const row = db.get<{ since: number | null } | undefined>(sql`
      SELECT min(at) AS since FROM service_sample
      WHERE target = ${target} AND at > coalesce(
        (SELECT max(at) FROM service_sample WHERE target = ${target} AND ok = 1), -1)`);
    downSince = row?.since ?? last.at.getTime();
  }
  return { at: last.at.getTime(), ok: last.ok, latencyMs: last.latencyMs, downSince };
}
