// SPDX-License-Identifier: AGPL-3.0-or-later
// Historique des mesures d'une machine (pages Hôte, ticket #397, Glances,
// ticket #398, et Carte graphique, Vikunja #308) : une table des mesures
// détaillées (`at`, une ligne par passage du monitoring) et une table des
// cumuls horaires (`hour`, `samples`), mêmes colonnes. Les mesures de plus de
// 48 h sont cumulées par heure (moyennes pondérées) puis supprimées ; les
// cumuls de plus de 31 jours sont purgés. L'historique d'une période mêle les
// deux tables, pondérées par leur nombre de mesures. Une colonne `key`
// facultative sépare plusieurs éléments mesurés au même passage (une carte
// graphique par ligne).

import { sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** Mesures détaillées gardées 48 h, cumuls horaires 31 jours (période de 30 jours complète). */
export const METRIC_RAW_RETENTION_MS = 48 * HOUR;
export const METRIC_HOURLY_RETENTION_MS = 31 * DAY;

/** Tables d'un historique et ses colonnes (`[clé, nom SQL]`). */
export interface MetricTables<K extends string> {
  raw: string;
  hourly: string;
  columns: readonly (readonly [K, string])[];
  /** Colonne de l'élément mesuré ; clé des cumuls : (`key`, `hour`). */
  key?: string;
}

type Db = FastifyInstance['db'];

/**
 * Cumule par heure (moyennes) les mesures de plus de 48 h (heures complètes
 * seulement), les supprime, puis supprime les cumuls de plus de 31 jours.
 */
export function rollupMetrics<K extends string>(
  db: Db,
  tables: MetricTables<K>,
  now: number,
): { rolled: number; purged: number } {
  const cutoff = Math.floor((now - METRIC_RAW_RETENTION_MS) / HOUR) * HOUR;
  const limit = now - METRIC_HOURLY_RETENTION_MS;
  const names = tables.columns.map(([, column]) => column);
  const key = sql.raw(tables.key === undefined ? '' : `${tables.key}, `);
  const raw = sql.raw(tables.raw);
  const hourly = sql.raw(tables.hourly);
  const list = sql.raw(names.join(', '));
  const averages = sql.raw(names.map((column) => `avg(${column})`).join(', '));
  // Heure déjà cumulée (mesure tardive) : moyenne pondérée par le nombre de mesures.
  const merge = sql.raw(
    names
      .map(
        (column) =>
          `${column} = CASE WHEN excluded.${column} IS NULL THEN ${column} ` +
          `WHEN ${column} IS NULL THEN excluded.${column} ` +
          `ELSE (${column} * samples + excluded.${column} * excluded.samples) / (samples + excluded.samples) END`,
      )
      .join(', '),
  );
  return db.transaction((tx) => {
    tx.run(sql`
      INSERT INTO ${hourly} (${key}hour, samples, ${list})
      SELECT ${key}CAST(at / ${HOUR} AS INTEGER) * ${HOUR} AS bucket, count(*), ${averages}
      FROM ${raw} WHERE at < ${cutoff}
      GROUP BY ${key}bucket
      ON CONFLICT (${key}hour) DO UPDATE SET samples = samples + excluded.samples, ${merge}
    `);
    const rolled = tx.run(sql`DELETE FROM ${raw} WHERE at < ${cutoff}`).changes;
    const purged = tx.run(sql`DELETE FROM ${hourly} WHERE hour < ${limit}`).changes;
    return { rolled, purged };
  });
}

/**
 * Moyennes par tranche de `bucketMinutes` sur `buckets` tranches finissant
 * avec la tranche en cours : mesures détaillées et cumuls horaires, pondérés
 * par leur nombre. Valeurs brutes (non arrondies), `null` sans mesure.
 * `item` : élément voulu quand les tables ont une colonne `key`.
 */
export function metricHistory<K extends string>(
  db: Db,
  tables: MetricTables<K>,
  now: number,
  spec: { buckets: number; bucketMinutes: number },
  item?: string,
): { start: number; series: Record<K, (number | null)[]> } {
  const { buckets, bucketMinutes } = spec;
  const size = bucketMinutes * MINUTE;
  const start = (Math.floor(now / size) + 1) * size - buckets * size;
  const names = tables.columns.map(([, column]) => column);
  const list = sql.raw(names.join(', '));
  const only =
    tables.key === undefined || item === undefined
      ? sql``
      : sql`AND ${sql.raw(tables.key)} = ${item}`;
  const weighted = sql.raw(
    tables.columns
      .map(
        ([key, column]) =>
          `sum(${column} * w) / sum(CASE WHEN ${column} IS NULL THEN 0 ELSE w END) AS "${key}"`,
      )
      .join(', '),
  );
  const rows = db.all<{ bucket: number } & Record<K, number | null>>(sql`
    SELECT CAST((t - ${start}) / ${size} AS INTEGER) AS bucket, ${weighted}
    FROM (
      SELECT at AS t, 1 AS w, ${list} FROM ${sql.raw(tables.raw)} WHERE at >= ${start} ${only}
      UNION ALL
      SELECT hour AS t, samples AS w, ${list} FROM ${sql.raw(tables.hourly)} WHERE hour >= ${start} ${only}
    )
    GROUP BY bucket`);
  const series = Object.fromEntries(
    tables.columns.map(([key]) => [
      key,
      Array.from({ length: buckets }, (): number | null => null),
    ]),
  ) as Record<K, (number | null)[]>;
  for (const row of rows) {
    if (row.bucket < 0 || row.bucket >= buckets) continue;
    for (const [key] of tables.columns) series[key][row.bucket] = row[key];
  }
  return { start, series };
}
