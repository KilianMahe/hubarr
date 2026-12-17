// SPDX-License-Identifier: AGPL-3.0-or-later
// Statistiques d'une période de BookOrbit 3.13 (#578) : bilan et années
// (`reading-year`), rythme ramené au lundi, genres, entonnoirs des abandons,
// tranches et semaines des sessions ; lecture tolérante et formes inattendues.

import { describe, expect, it } from 'vitest';
import {
  normalizeGenreHours,
  normalizePeriod,
  normalizeReadingRhythm,
  normalizeReadingYear,
  normalizeSessionLength,
  normalizeWhereYouStop,
} from '../../../src/integrations/bookorbit/period';
import { isUpstreamError } from '../../../src/integrations/http';

const PERIOD = {
  key: '2026',
  startDay: '2026-01-01',
  endDay: '2026-12-31',
  today: '2026-12-17',
  previousStartDay: '2025-01-01',
  previousEndDay: '2025-12-31',
  timezone: 'Europe/Paris',
};

function invalidResponse(read: () => unknown): boolean {
  try {
    read();
  } catch (error) {
    return isUpstreamError(error) && error.kind === 'invalid_response';
  }
  return false;
}

describe('statistiques d’une période BookOrbit', () => {
  it('période : la clé demandée fait foi, jours obligatoires', () => {
    expect(normalizePeriod({ period: PERIOD }, '2026', '/year')).toEqual({
      key: '2026',
      startDay: '2026-01-01',
      endDay: '2026-12-31',
      today: '2026-12-17',
    });
    expect(invalidResponse(() => normalizePeriod({ period: {} }, '2026', '/year'))).toBe(true);
    expect(invalidResponse(() => normalizePeriod([], '2026', '/year'))).toBe(true);
  });

  it('bilan : champs relevés, années triées sans doublon, objectif facultatif', () => {
    expect(
      normalizeReadingYear(
        {
          period: PERIOD,
          availableYears: [2024, 2026, 2025, 2026, 'x'],
          totalSeconds: 360_000,
          previousTotalSeconds: 180_000,
          finishedCount: 14,
          goalBooks: 20,
          goalReachedOn: null,
          currentStreak: 6,
          longestStreak: 21,
          longestStreakEnd: '2026-08-02',
          daysRead: 160,
          daysElapsed: 351,
        },
        '/year',
      ),
    ).toEqual({
      years: [2026, 2025, 2024],
      summary: {
        totalSeconds: 360_000,
        previousTotalSeconds: 180_000,
        finished: 14,
        goalBooks: 20,
        goalReachedOn: null,
        daysRead: 160,
        daysElapsed: 351,
        currentStreak: 6,
        longestStreak: 21,
        longestStreakEnd: '2026-08-02',
      },
    });
    expect(normalizeReadingYear({}, '/year').summary).toMatchObject({
      totalSeconds: 0,
      goalBooks: null,
      longestStreakEnd: null,
    });
  });

  it('rythme : dimanche ramené en fin de semaine, cases vides ou illisibles écartées', () => {
    expect(
      normalizeReadingRhythm(
        {
          period: PERIOD,
          cells: [
            { dayOfWeek: 0, hour: 22, readingSeconds: 600, listeningSeconds: 0, sessionsCount: 1 },
            { dayOfWeek: 1, hour: 8, readingSeconds: 0, listeningSeconds: 900, sessionsCount: 2 },
            { dayOfWeek: 1, hour: 7, readingSeconds: 0, listeningSeconds: 0, sessionsCount: 0 },
            { dayOfWeek: 7, hour: 8, readingSeconds: 60 },
            { dayOfWeek: 2, hour: 24, readingSeconds: 60 },
            null,
          ],
        },
        '/rhythm',
      ),
    ).toEqual([
      { weekday: 0, hour: 8, readingSeconds: 0, listeningSeconds: 900, sessions: 2 },
      { weekday: 6, hour: 22, readingSeconds: 600, listeningSeconds: 0, sessions: 1 },
    ]);
    expect(invalidResponse(() => normalizeReadingRhythm({ period: PERIOD }, '/rhythm'))).toBe(true);
  });

  it('genres : sans genre ni auteur gardés (nom nul), reste compté', () => {
    expect(
      normalizeGenreHours(
        {
          period: PERIOD,
          totalSeconds: 7200,
          genres: [
            {
              name: 'Fantasy',
              seconds: 5400,
              authors: [
                { name: 'Robin Hobb', seconds: 3600, books: [] },
                { name: null, seconds: 1800, books: [] },
              ],
              moreAuthorsCount: 2,
              moreAuthorsSeconds: 300,
            },
            { name: null, seconds: 1800, authors: [], moreAuthorsCount: 0 },
          ],
          moreGenresCount: 1,
          moreGenresSeconds: 60,
        },
        '/genres',
      ),
    ).toEqual({
      totalSeconds: 7200,
      items: [
        {
          name: 'Fantasy',
          seconds: 5400,
          authors: [
            { name: 'Robin Hobb', seconds: 3600 },
            { name: null, seconds: 1800 },
          ],
          moreAuthors: 2,
        },
        { name: null, seconds: 1800, authors: [], moreAuthors: 0 },
      ],
      moreGenres: 1,
      moreGenresSeconds: 60,
    });
    expect(invalidResponse(() => normalizeGenreHours({}, '/genres'))).toBe(true);
  });

  it('abandons : entonnoirs complets, période précédente absente = zéros', () => {
    const funnel = { started: 10, reached25: 8, reached50: 6, reached75: 5, finished: 4 };
    const zero = { started: 0, reached25: 0, reached50: 0, reached75: 0, finished: 0 };
    expect(
      normalizeWhereYouStop(
        { period: PERIOD, current: { all: funnel, reading: funnel, listening: {} } },
        '/stops',
      ),
    ).toEqual({
      current: { all: funnel, reading: funnel, listening: zero },
      previous: { all: zero, reading: zero, listening: zero },
    });
    expect(invalidResponse(() => normalizeWhereYouStop({ period: PERIOD }, '/stops'))).toBe(true);
  });

  it('sessions : quatre tranches toujours, semaines triées', () => {
    expect(
      normalizeSessionLength(
        {
          period: PERIOD,
          typicalSeconds: 1500,
          buckets: [
            { bucket: 'long', sessionsCount: 3, totalSeconds: 8000 },
            { bucket: 'short', sessionsCount: 5, totalSeconds: 2000 },
          ],
          weeks: [
            {
              weekStart: '2026-12-14',
              sessionsCount: 2,
              totalSeconds: 3000,
              typicalSeconds: null,
            },
            { weekStart: '2026-12-07', sessionsCount: 1, totalSeconds: 900, typicalSeconds: 900 },
            { weekStart: 'lundi' },
          ],
        },
        '/sessions',
      ),
    ).toEqual({
      typicalSeconds: 1500,
      buckets: [
        { bucket: 'short', sessions: 5, seconds: 2000 },
        { bucket: 'medium', sessions: 0, seconds: 0 },
        { bucket: 'long', sessions: 3, seconds: 8000 },
        { bucket: 'extended', sessions: 0, seconds: 0 },
      ],
      weeks: [
        { weekStart: '2026-12-07', sessions: 1, seconds: 900, typicalSeconds: 900 },
        { weekStart: '2026-12-14', sessions: 2, seconds: 3000, typicalSeconds: null },
      ],
    });
    expect(invalidResponse(() => normalizeSessionLength({ buckets: [] }, '/sessions'))).toBe(true);
  });
});
