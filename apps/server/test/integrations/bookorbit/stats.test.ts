// SPDX-License-Identifier: AGPL-3.0-or-later
// Statistiques de lecture de BookOrbit (#527) : jours de la carte de chaleur
// (triés, illisibles écartés), séries de jours (en cours depuis aujourd'hui ou
// hier, plus longue sur des jours qui se suivent), semaine et forme inattendue.

import { describe, expect, it } from 'vitest';
import {
  normalizeReadingDays,
  normalizeReadingStats,
  readingStreaks,
} from '../../../src/integrations/bookorbit/stats';
import { isUpstreamError } from '../../../src/integrations/http';

const PATHS = { summary: '/summary', heatmap: '/heatmap' };

/** Jours consécutifs finissant le 13/12/2026, durées en secondes (0 = sans lecture). */
function days(seconds: number[]) {
  const end = Date.UTC(2026, 11, 13);
  return seconds.map((value, index) => ({
    day: new Date(end - (seconds.length - 1 - index) * 86_400_000).toISOString().slice(0, 10),
    seconds: value,
    sessions: value > 0 ? 1 : 0,
  }));
}

describe('statistiques de lecture BookOrbit', () => {
  it('jours : triés, champs relevés, entrées illisibles écartées', () => {
    expect(
      normalizeReadingDays(
        [
          { day: '2026-12-13', readingSeconds: 2400, eventsCount: 2, progressDelta: -40 },
          { day: '2026-12-12', readingSeconds: -3, eventsCount: null },
          { day: 'demain', readingSeconds: 10 },
          null,
        ],
        '/heatmap',
      ),
    ).toEqual([
      { day: '2026-12-12', seconds: 0, sessions: 0 },
      { day: '2026-12-13', seconds: 2400, sessions: 2 },
    ]);
  });

  it('série en cours : depuis aujourd’hui, ou depuis hier si rien aujourd’hui', () => {
    expect(readingStreaks(days([60, 0, 60, 60, 60]))).toEqual({ current: 3, longest: 3 });
    expect(readingStreaks(days([60, 60, 0]))).toEqual({ current: 2, longest: 2 });
    expect(readingStreaks(days([60, 0, 0]))).toEqual({ current: 0, longest: 1 });
    expect(readingStreaks([])).toEqual({ current: 0, longest: 0 });
  });

  it('séries : un jour manquant dans la liste coupe la série', () => {
    const list = [
      { day: '2026-12-10', seconds: 60, sessions: 1 },
      { day: '2026-12-12', seconds: 60, sessions: 1 },
      { day: '2026-12-13', seconds: 60, sessions: 1 },
    ];
    expect(readingStreaks(list)).toEqual({ current: 2, longest: 2 });
  });

  it('résumé, jour, semaine et semaine précédente', () => {
    const heatmap = days([100, 100, 100, 100, 100, 100, 100, 10, 0, 0, 0, 0, 0, 20]).map((day) => ({
      day: day.day,
      readingSeconds: day.seconds,
      eventsCount: day.sessions,
    }));
    const stats = normalizeReadingStats(
      {
        trackedBooks: 4,
        startedBooks: 3,
        inProgressBooks: 2,
        completedBooks: 1,
        meanProgressPercent: 130,
      },
      heatmap,
      PATHS,
    );
    expect(stats).toMatchObject({
      books: { tracked: 4, started: 3, inProgress: 2, completed: 1 },
      meanProgress: 100,
      todaySeconds: 20,
      weekSeconds: 30,
      previousWeekSeconds: 700,
      currentStreak: 1,
      longestStreak: 8,
      activeDays: 9,
    });
    expect(stats.days).toHaveLength(14);
  });

  it('forme inattendue : `invalid_response`', () => {
    for (const [summary, heatmap] of [
      [[], []],
      [{}, { days: [] }],
    ]) {
      let error: unknown;
      try {
        normalizeReadingStats(summary, heatmap, PATHS);
      } catch (caught) {
        error = caught;
      }
      expect(isUpstreamError(error) && error.kind).toBe('invalid_response');
    }
  });
});
