// SPDX-License-Identifier: AGPL-3.0-or-later
// Statistiques de lecture de BookOrbit (#527) : jours du calendrier (#574 :
// jours vides complétés jusqu'à aujourd'hui, ou jusqu'au 31 décembre d'une
// année passée, #578 ; lecture et écoute additionnées), séries de jours (en
// cours depuis aujourd'hui ou hier, plus longue sur des jours qui se suivent),
// semaine et forme inattendue.

import { describe, expect, it } from 'vitest';
import {
  normalizeReadingCalendar,
  normalizeReadingStats,
  readingStreaks,
} from '../../../src/integrations/bookorbit/stats';
import { isUpstreamError } from '../../../src/integrations/http';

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
  it('calendrier : jours vides complétés jusqu’à aujourd’hui, lecture + écoute', () => {
    expect(
      normalizeReadingCalendar(
        {
          period: { startDay: '2026-12-10', endDay: '2026-12-31', today: '2026-12-13' },
          days: [
            { day: '2026-12-13', readingSeconds: 600, listeningSeconds: 1200, sessionsCount: 3 },
            { day: '2026-12-11', readingSeconds: 300, listeningSeconds: 0, sessionsCount: 1 },
            { day: 'hier', readingSeconds: 10 },
            null,
          ],
          parts: [],
        },
        '/calendar',
      ),
    ).toEqual([
      { day: '2026-12-10', seconds: 0, sessions: 0 },
      { day: '2026-12-11', seconds: 300, sessions: 1 },
      { day: '2026-12-12', seconds: 0, sessions: 0 },
      { day: '2026-12-13', seconds: 1800, sessions: 3 },
    ]);
    for (const raw of [[], { period: {}, days: [] }, { period: { startDay: '2026-12-10' } }]) {
      let error: unknown;
      try {
        normalizeReadingCalendar(raw, '/calendar');
      } catch (caught) {
        error = caught;
      }
      expect(isUpstreamError(error) && error.kind).toBe('invalid_response');
    }
  });

  it('calendrier d’une année passée : arrêté au 31 décembre', () => {
    const list = normalizeReadingCalendar(
      {
        period: { startDay: '2025-01-01', endDay: '2025-12-31', today: '2026-12-13' },
        days: [{ day: '2025-12-31', readingSeconds: 60, listeningSeconds: 0, sessionsCount: 1 }],
      },
      '/calendar',
    );
    expect(list).toHaveLength(365);
    expect(list.at(-1)).toEqual({ day: '2025-12-31', seconds: 60, sessions: 1 });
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
    const list = days([100, 100, 100, 100, 100, 100, 100, 10, 0, 0, 0, 0, 0, 20]);
    const stats = normalizeReadingStats(
      {
        trackedBooks: 4,
        startedBooks: 3,
        inProgressBooks: 2,
        completedBooks: 1,
        meanProgressPercent: 130,
      },
      list,
      '/summary',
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
    for (const read of [
      () => normalizeReadingStats([], [], '/summary'),
      () => normalizeReadingCalendar({ days: [] }, '/calendar'),
    ]) {
      let error: unknown;
      try {
        read();
      } catch (caught) {
        error = caught;
      }
      expect(isUpstreamError(error) && error.kind).toBe('invalid_response');
    }
  });
});
