// SPDX-License-Identifier: AGPL-3.0-or-later
// Statistiques de lecture de BookOrbit (#527), relevées sur BookOrbit 3.12
// avec une clé en lecture seule :
// - `GET user-statistics/summary` → `{ trackedBooks, startedBooks,
//   inProgressBooks, completedBooks, meanProgressPercent }`, d'après le statut
//   de lecture des livres (statut posé à la main compris) ;
// - `GET user-statistics/reading-heatmap?days=N` → un élément par jour, du
//   plus ancien à aujourd'hui, jours vides compris : `{ day, readingSeconds,
//   progressDelta, eventsCount, bySource }` (`eventsCount` = sessions ;
//   `progressDelta` peut être négatif après une relecture, il n'est pas repris).
// `daily-reading` donne les mêmes jours sans les jours vides : il n'est pas
// appelé. La semaine et la série de jours se calculent ici, les routes de
// BookOrbit qui les donnent (`activity-overview`, widgets) refusant les clés.

import type { BookorbitReadingDay, BookorbitReadingStats } from '@hubarr/shared';
import { invalid, isRecord, num, text } from './normalize';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

const count = (value: unknown): number => {
  const n = num(value);
  return n === null || n < 0 ? 0 : Math.round(n);
};

/** Jours de la carte de chaleur, triés ; jours illisibles écartés. */
export function normalizeReadingDays(raw: unknown, path: string): BookorbitReadingDay[] {
  if (!Array.isArray(raw)) throw invalid(path);
  return raw
    .flatMap((item) => {
      if (!isRecord(item)) return [];
      const day = text(item.day);
      if (day === null || !DAY.test(day)) return [];
      return [{ day, seconds: count(item.readingSeconds), sessions: count(item.eventsCount) }];
    })
    .sort((a, b) => a.day.localeCompare(b.day));
}

/** Jour `AAAA-MM-JJ` qui suit (calendrier UTC, sans heure). */
function nextDay(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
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

/** Statistiques de « Mon BookOrbit » (Activité) : résumé BookOrbit + jours de la carte de chaleur. */
export function normalizeReadingStats(
  summary: unknown,
  heatmap: unknown,
  paths: { summary: string; heatmap: string },
): BookorbitReadingStats {
  if (!isRecord(summary)) throw invalid(paths.summary);
  const days = normalizeReadingDays(heatmap, paths.heatmap);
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
