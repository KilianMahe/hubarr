// SPDX-License-Identifier: AGPL-3.0-or-later
// Statistiques des indexeurs (ticket #383) : synthèse des compteurs de Prowlarr
// pour le widget de l'accueil (totaux, taux d'échec, temps de réponse pondéré,
// indexeurs triés par échecs).
import type { ProwlarrIndexerStatistics } from '@hubarr/shared';
import { describe, expect, it } from 'vitest';
import { summarizeIndexerStats } from '../src/features/dashboard/indexer-stats';

const stat = (
  indexerId: number,
  overrides: Partial<ProwlarrIndexerStatistics> = {},
): ProwlarrIndexerStatistics => ({
  indexerId,
  indexerName: `Indexeur ${indexerId}`,
  averageResponseTime: 0,
  averageGrabResponseTime: 0,
  numberOfQueries: 0,
  numberOfGrabs: 0,
  numberOfRssQueries: 0,
  numberOfAuthQueries: 0,
  numberOfFailedQueries: 0,
  numberOfFailedGrabs: 0,
  numberOfFailedRssQueries: 0,
  numberOfFailedAuthQueries: 0,
  ...overrides,
});

describe('summarizeIndexerStats', () => {
  it('totaux, taux d’échec, réponse pondérée et tri par échecs', () => {
    const summary = summarizeIndexerStats({
      indexers: [
        stat(1, { numberOfQueries: 30, numberOfGrabs: 5, averageResponseTime: 100 }),
        stat(2, {
          numberOfQueries: 10,
          numberOfGrabs: 5,
          numberOfFailedQueries: 3,
          numberOfFailedGrabs: 2,
          averageResponseTime: 500,
        }),
        // Sans activité sur la période : omis.
        stat(3),
        stat(4, { indexerName: null, numberOfQueries: 10 }),
      ],
      userAgents: [],
      hosts: [],
    });
    expect(summary).toMatchObject({ queries: 50, grabs: 10, failures: 5 });
    expect(summary.failureRate).toBeCloseTo(5 / 60);
    // (30 × 100 + 10 × 500) / 40 : l'indexeur sans mesure ne compte pas.
    expect(summary.responseMs).toBe(200);
    expect(summary.rows.map((row) => row.name)).toEqual(['Indexeur 2', 'Indexeur 1', '#4']);
    expect(summary.rows[2]?.responseMs).toBeNull();
  });

  it('sans activité : aucun taux ni temps de réponse', () => {
    const summary = summarizeIndexerStats({ indexers: [stat(1)], userAgents: [], hosts: [] });
    expect(summary).toEqual({
      queries: 0,
      grabs: 0,
      failures: 0,
      failureRate: null,
      responseMs: null,
      rows: [],
    });
  });
});
