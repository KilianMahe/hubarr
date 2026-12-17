// SPDX-License-Identifier: AGPL-3.0-or-later
// Statistiques d'une période de « Mon BookOrbit » (#578), d'après les routes
// de l'onglet « My Reading » de BookOrbit 3.13 (types `my-reading-statistics`
// de BookOrbit), toutes avec `period` (année ou `last-12-months`) :
// - `reading-year` → bilan (`totalSeconds`, `finishedCount`, `goalBooks`,
//   séries de jours, `daysRead`, `daysElapsed`, `availableYears`) ;
// - `reading-rhythm` → cases lues jour × heure (`dayOfWeek` 0 = dimanche,
//   ramené ici à 0 = lundi comme le reste de Hubarr) ;
// - `genre-hours` → six premiers genres, leurs cinq premiers auteurs ;
// - `where-you-stop` → entonnoirs (tous, lecture, écoute) de la période et de
//   la précédente ;
// - `session-length` → durée typique, tranches et semaines.
// Lecture tolérante : champ absent = 0 ou `null`, élément illisible écarté ;
// seule une forme vraiment inattendue (pas d'objet, pas de liste) lève
// `invalid_response`.

import {
  BOOKORBIT_SESSION_BUCKETS,
  type BookorbitPeriodKey,
  type BookorbitPeriodStats,
  type BookorbitReadingDay,
  type BookorbitStopFunnel,
} from '@hubarr/shared';
import { invalid, isRecord, num, text } from './normalize';
import { count, DAY } from './stats';

type Stats = BookorbitPeriodStats;

const dayOrNull = (value: unknown): string | null => {
  const day = text(value);
  return day !== null && DAY.test(day) ? day : null;
};

const countOrNull = (value: unknown): number | null => (num(value) === null ? null : count(value));

/** Période de la réponse (`period`), la clé demandée faisant foi. */
export function normalizePeriod(
  raw: unknown,
  key: BookorbitPeriodKey,
  path: string,
): Stats['period'] {
  if (!isRecord(raw) || !isRecord(raw.period)) throw invalid(path);
  const startDay = dayOrNull(raw.period.startDay);
  const endDay = dayOrNull(raw.period.endDay);
  const today = dayOrNull(raw.period.today);
  if (startDay === null || endDay === null || today === null) throw invalid(path);
  return { key, startDay, endDay, today };
}

/** `reading-year` : bilan de la période et années disponibles. */
export function normalizeReadingYear(
  raw: unknown,
  path: string,
): { years: number[]; summary: Stats['summary'] } {
  if (!isRecord(raw)) throw invalid(path);
  const years = Array.isArray(raw.availableYears)
    ? raw.availableYears.filter((year): year is number => Number.isInteger(year))
    : [];
  return {
    years: [...new Set(years)].sort((a, b) => b - a),
    summary: {
      totalSeconds: count(raw.totalSeconds),
      previousTotalSeconds: count(raw.previousTotalSeconds),
      finished: count(raw.finishedCount),
      goalBooks: countOrNull(raw.goalBooks),
      goalReachedOn: dayOrNull(raw.goalReachedOn),
      daysRead: count(raw.daysRead),
      daysElapsed: count(raw.daysElapsed),
      currentStreak: count(raw.currentStreak),
      longestStreak: count(raw.longestStreak),
      longestStreakEnd: dayOrNull(raw.longestStreakEnd),
    },
  };
}

/** `reading-rhythm` : cases lues, triées (lundi d'abord, puis par heure). */
export function normalizeReadingRhythm(raw: unknown, path: string): Stats['rhythm'] {
  if (!isRecord(raw) || !Array.isArray(raw.cells)) throw invalid(path);
  return raw.cells
    .flatMap((cell) => {
      if (!isRecord(cell)) return [];
      const dayOfWeek = num(cell.dayOfWeek);
      const hour = num(cell.hour);
      if (
        dayOfWeek === null ||
        hour === null ||
        !Number.isInteger(dayOfWeek) ||
        !Number.isInteger(hour) ||
        dayOfWeek < 0 ||
        dayOfWeek > 6 ||
        hour < 0 ||
        hour > 23
      )
        return [];
      const readingSeconds = count(cell.readingSeconds);
      const listeningSeconds = count(cell.listeningSeconds);
      if (readingSeconds + listeningSeconds === 0) return [];
      return [
        {
          weekday: (dayOfWeek + 6) % 7,
          hour,
          readingSeconds,
          listeningSeconds,
          sessions: count(cell.sessionsCount),
        },
      ];
    })
    .sort((a, b) => a.weekday - b.weekday || a.hour - b.hour);
}

/** `genre-hours` : genres et auteurs dans l'ordre de BookOrbit (du plus lu au moins lu). */
export function normalizeGenreHours(raw: unknown, path: string): Stats['genres'] {
  if (!isRecord(raw) || !Array.isArray(raw.genres)) throw invalid(path);
  return {
    totalSeconds: count(raw.totalSeconds),
    items: raw.genres.flatMap((genre) => {
      if (!isRecord(genre)) return [];
      return [
        {
          name: text(genre.name),
          seconds: count(genre.seconds),
          authors: Array.isArray(genre.authors)
            ? genre.authors.flatMap((author) =>
                isRecord(author)
                  ? [{ name: text(author.name), seconds: count(author.seconds) }]
                  : [],
              )
            : [],
          moreAuthors: count(genre.moreAuthorsCount),
        },
      ];
    }),
    moreGenres: count(raw.moreGenresCount),
    moreGenresSeconds: count(raw.moreGenresSeconds),
  };
}

function funnel(raw: unknown): BookorbitStopFunnel {
  const f = isRecord(raw) ? raw : {};
  return {
    started: count(f.started),
    reached25: count(f.reached25),
    reached50: count(f.reached50),
    reached75: count(f.reached75),
    finished: count(f.finished),
  };
}

function funnels(raw: unknown) {
  const f = isRecord(raw) ? raw : {};
  return { all: funnel(f.all), reading: funnel(f.reading), listening: funnel(f.listening) };
}

/** `where-you-stop` : entonnoirs de la période et de la précédente. */
export function normalizeWhereYouStop(raw: unknown, path: string): Stats['stops'] {
  if (!isRecord(raw) || !isRecord(raw.current)) throw invalid(path);
  return { current: funnels(raw.current), previous: funnels(raw.previous) };
}

/** `session-length` : durée typique, les quatre tranches (toujours présentes) et les semaines. */
export function normalizeSessionLength(raw: unknown, path: string): Stats['sessions'] {
  if (!isRecord(raw) || !Array.isArray(raw.buckets) || !Array.isArray(raw.weeks)) {
    throw invalid(path);
  }
  const buckets = new Map(
    raw.buckets.filter(isRecord).map((bucket) => [text(bucket.bucket), bucket] as const),
  );
  return {
    typicalSeconds: countOrNull(raw.typicalSeconds),
    buckets: BOOKORBIT_SESSION_BUCKETS.map((bucket) => {
      const found = buckets.get(bucket);
      return {
        bucket,
        sessions: count(found?.sessionsCount),
        seconds: count(found?.totalSeconds),
      };
    }),
    weeks: raw.weeks
      .flatMap((week) => {
        if (!isRecord(week)) return [];
        const weekStart = dayOrNull(week.weekStart);
        if (weekStart === null) return [];
        return [
          {
            weekStart,
            sessions: count(week.sessionsCount),
            seconds: count(week.totalSeconds),
            typicalSeconds: countOrNull(week.typicalSeconds),
          },
        ];
      })
      .sort((a, b) => a.weekStart.localeCompare(b.weekStart)),
  };
}

/** Réponses brutes des six routes d'une période. */
export interface RawPeriodStats {
  year: unknown;
  calendar: unknown;
  rhythm: unknown;
  genres: unknown;
  stops: unknown;
  sessions: unknown;
}

/** Statistiques d'une période, assemblées ; `days` vient de `normalizeReadingCalendar`. */
export function normalizePeriodStats(
  raw: RawPeriodStats,
  key: BookorbitPeriodKey,
  days: BookorbitReadingDay[],
  paths: Record<keyof RawPeriodStats, string>,
): BookorbitPeriodStats {
  const { years, summary } = normalizeReadingYear(raw.year, paths.year);
  return {
    period: normalizePeriod(raw.year, key, paths.year),
    years,
    summary,
    days,
    rhythm: normalizeReadingRhythm(raw.rhythm, paths.rhythm),
    genres: normalizeGenreHours(raw.genres, paths.genres),
    stops: normalizeWhereYouStop(raw.stops, paths.stops),
    sessions: normalizeSessionLength(raw.sessions, paths.sessions),
  };
}
