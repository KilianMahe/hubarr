// SPDX-License-Identifier: AGPL-3.0-or-later
// Statistiques des indexeurs (ticket #383) : synthèse des compteurs de
// Prowlarr (`/api/prowlarr/indexer/stats?period=24h`) pour le widget de
// l'accueil. Les échecs additionnent requêtes et grabs en échec, comme la
// liste des indexeurs ; le taux d'échec les rapporte aux requêtes et grabs
// (Prowlarr compte les échecs dans ses totaux).

import type { ProwlarrIndexerStatistics, ProwlarrIndexerStats } from '@hubarr/shared';

export interface IndexerStatsRow {
  id: number;
  name: string;
  queries: number;
  grabs: number;
  failures: number;
  /** Temps de réponse moyen (ms), `null` si Prowlarr n'en donne pas. */
  responseMs: number | null;
}

export interface IndexerStatsSummary {
  queries: number;
  grabs: number;
  failures: number;
  /** Part des requêtes et grabs en échec (0 à 1), `null` sans activité. */
  failureRate: number | null;
  /** Temps de réponse moyen pondéré par les requêtes (ms), `null` sans mesure. */
  responseMs: number | null;
  /** Indexeurs actifs sur la période, les plus en échec d'abord. */
  rows: IndexerStatsRow[];
}

function row(item: ProwlarrIndexerStatistics): IndexerStatsRow {
  return {
    id: item.indexerId,
    name: item.indexerName ?? `#${item.indexerId}`,
    queries: item.numberOfQueries,
    grabs: item.numberOfGrabs,
    failures: item.numberOfFailedQueries + item.numberOfFailedGrabs,
    responseMs: item.averageResponseTime > 0 ? item.averageResponseTime : null,
  };
}

export function summarizeIndexerStats(stats: ProwlarrIndexerStats): IndexerStatsSummary {
  const rows = stats.indexers
    .map(row)
    .filter((item) => item.queries + item.grabs + item.failures > 0)
    .sort(
      (a, b) => b.failures - a.failures || b.queries - a.queries || a.name.localeCompare(b.name),
    );
  const sum = (pick: (item: IndexerStatsRow) => number) =>
    rows.reduce((total, item) => total + pick(item), 0);
  const queries = sum((item) => item.queries);
  const grabs = sum((item) => item.grabs);
  const failures = sum((item) => item.failures);
  const timed = rows.filter((item) => item.responseMs !== null && item.queries > 0);
  const weight = timed.reduce((total, item) => total + item.queries, 0);
  return {
    queries,
    grabs,
    failures,
    failureRate: queries + grabs > 0 ? Math.min(1, failures / (queries + grabs)) : null,
    responseMs:
      weight > 0
        ? Math.round(
            timed.reduce((total, item) => total + (item.responseMs ?? 0) * item.queries, 0) /
              weight,
          )
        : null,
    rows,
  };
}
