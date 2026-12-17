// SPDX-License-Identifier: AGPL-3.0-or-later
// Statistiques de lecture de BookOrbit (#527, #578), relevées sur BookOrbit
// 3.13 avec une clé en lecture seule :
// - `GET user-statistics/summary` → `{ trackedBooks, startedBooks,
//   inProgressBooks, completedBooks, meanProgressPercent }`, d'après le statut
//   de lecture des livres (statut posé à la main compris) ;
// - `GET user-statistics/reading-calendar?period=…` → `{ period, days, parts }`,
//   jours lus seulement (`readingSeconds`, `listeningSeconds`,
//   `sessionsCount`) : les jours vides sont complétés ici. La semaine et les
//   séries de jours de « Mon BookOrbit » (et du widget de l'accueil) se
//   calculent sur les 12 derniers mois.
// Les autres routes de l'onglet « My Reading » de BookOrbit (bilan, rythme,
// genres, abandons, sessions) sont normalisées dans `period.ts`.

import type { BookorbitReadingDay, BookorbitReadingStats } from '@hubarr/shared';
import { invalid, isRecord, num, text } from './normalize';

export const DAY = /^\d{4}-\d{2}-\d{2}$/;

export const count = (value: unknown): number => {
  const n = num(value);
  return n === null || n < 0 ? 0 : Math.round(n);
};

/** Jour `AAAA-MM-JJ` qui suit (calendrier UTC, sans heure). */
export function nextDay(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

/** Garde-fou de la période complétée (dix ans). */
const MAX_CALENDAR_DAYS = 3650;

/**
 * Jours de `reading-calendar` : un jour par élément, de `period.startDay` à
 * `period.today` (ou `period.endDay` pour une année passée), jours vides
 * compris ; lecture et écoute additionnées.
 */
export function normalizeReadingCalendar(raw: unknown, path: string): BookorbitReadingDay[] {
  if (!isRecord(raw) || !isRecord(raw.period) || !Array.isArray(raw.days)) throw invalid(path);
  const start = text(raw.period.startDay);
  const today = text(raw.period.today);
  const endDay = text(raw.period.endDay);
  const end = today === null || (endDay !== null && endDay < today) ? endDay : today;
  if (start === null || end === null || !DAY.test(start) || !DAY.test(end)) throw invalid(path);
  const read = new Map<string, BookorbitReadingDay>();
  for (const item of raw.days) {
    if (!isRecord(item)) continue;
    const day = text(item.day);
    if (day === null || !DAY.test(day)) continue;
    read.set(day, {
      day,
      seconds: count(item.readingSeconds) + count(item.listeningSeconds),
      sessions: count(item.sessionsCount),
    });
  }
  const days: BookorbitReadingDay[] = [];
  for (let day = start; day <= end && days.length < MAX_CALENDAR_DAYS; day = nextDay(day)) {
    days.push(read.get(day) ?? { day, seconds: 0, sessions: 0 });
  }
  return days;
}

/**
 * Séries de jours de lecture, comme BookOrbit : la série en cours part
 * d'aujourd'hui (dernier jour de la liste), ou d'hier si rien n'est encore lu
 * aujourd'hui ; la plus longue ne compte que des jours qui se suivent.
 */
export function readingStreaks(days: readonly BookorbitReadingDay[]): {
  current: number;
  longest: number;
} {
  let longest = 0;
  let running = 0;
  let previous: string | null = null;
  for (const { day, seconds } of days) {
    if (seconds <= 0) {
      running = 0;
      previous = day;
      continue;
    }
    running = previous !== null && nextDay(previous) === day ? running + 1 : 1;
    longest = Math.max(longest, running);
    previous = day;
  }
  let current = 0;
  let index = days.length - 1;
  if (index >= 0 && (days[index]?.seconds ?? 0) <= 0) index -= 1;
  for (; index >= 0; index -= 1) {
    const day = days[index];
    if (day === undefined || day.seconds <= 0) break;
    const next = days[index + 1];
    if (current > 0 && next !== undefined && nextDay(day.day) !== next.day) break;
    current += 1;
  }
  return { current, longest };
}

const sum = (days: readonly BookorbitReadingDay[]) =>
  days.reduce((total, day) => total + day.seconds, 0);

/**
 * Statistiques de « Mon BookOrbit » (Activité) : résumé BookOrbit + jours
 * des 12 derniers mois (`normalizeReadingCalendar`), le dernier étant
 * aujourd'hui.
 */
export function normalizeReadingStats(
  summary: unknown,
  days: BookorbitReadingDay[],
  summaryPath: string,
): BookorbitReadingStats {
  if (!isRecord(summary)) throw invalid(summaryPath);
  const streaks = readingStreaks(days);
  const mean = num(summary.meanProgressPercent) ?? 0;
  return {
    books: {
      tracked: count(summary.trackedBooks),
      started: count(summary.startedBooks),
      inProgress: count(summary.inProgressBooks),
      completed: count(summary.completedBooks),
    },
    meanProgress: Math.min(100, Math.max(0, Math.round(mean * 10) / 10)),
    todaySeconds: days.at(-1)?.seconds ?? 0,
    weekSeconds: sum(days.slice(-7)),
    previousWeekSeconds: sum(days.slice(-14, -7)),
    currentStreak: streaks.current,
    longestStreak: streaks.longest,
    activeDays: days.filter((day) => day.seconds > 0).length,
    days,
  };
}
