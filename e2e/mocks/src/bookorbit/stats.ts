// SPDX-License-Identifier: AGPL-3.0-or-later
// Statistiques de lecture du faux BookOrbit (#527), formes relevées sur
// BookOrbit 3.12.0 : `user-statistics/summary` et `reading-heatmap` (un jour
// par élément, du plus ancien à aujourd'hui en UTC, jours vides compris).
// Les jours suivent un motif fixe à partir d'aujourd'hui : six derniers jours
// lus (série en cours de 6), un trou, puis une lecture un jour sur trois.

export const READING_SUMMARY = {
  trackedBooks: 6,
  startedBooks: 4,
  inProgressBooks: 2,
  completedBooks: 2,
  meanProgressPercent: 57.25,
};

/** Minutes lues `index` jours avant aujourd'hui (0 = aujourd'hui). */
function minutesAgo(index: number): number {
  if (index < 6) return [25, 40, 15, 55, 30, 45][index] ?? 0;
  if (index === 6) return 0;
  return index % 3 === 0 ? 20 + ((index * 7) % 50) : 0;
}

const SOURCES = ['bookorbit', 'ios', 'watchos', 'android', 'koreader', 'kobo'] as const;

/** `GET /user-statistics/reading-heatmap?days=N` (1 à 3650, 365 par défaut). */
export function readingHeatmap(days: number, now = new Date()) {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Array.from({ length: days }, (_, position) => {
    const index = days - 1 - position;
    const seconds = minutesAgo(index) * 60;
    const bySource = Object.fromEntries(SOURCES.map((source) => [source, 0]));
    bySource[index % 4 === 0 ? 'koreader' : 'bookorbit'] = seconds;
    return {
      day: new Date(today - index * 86_400_000).toISOString().slice(0, 10),
      readingSeconds: seconds,
      progressDelta: seconds === 0 ? 0 : Math.round(seconds / 300),
      eventsCount: seconds === 0 ? 0 : 1 + (index % 2),
      bySource,
    };
  });
}
