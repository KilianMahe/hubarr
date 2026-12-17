// SPDX-License-Identifier: AGPL-3.0-or-later
// Statistiques de lecture BookOrbit du compte (#527), lues avec sa clé
// personnelle : onglet « Mon BookOrbit » de la page Activité et widget de
// l'accueil (le serveur garde la réponse une minute par compte), statistiques
// d'une période (#578), et fonctions pures de mise en forme, testées hors
// composant (grille de la carte de chaleur et du rythme, niveaux, tendance,
// entonnoir des abandons).

import {
  bookorbitPeriodStatsSchema,
  bookorbitReadingStatsSchema,
  type BookorbitPeriodKey,
  type BookorbitPeriodStats,
  type BookorbitReadingDay,
  type BookorbitStopFunnel,
} from '@hubarr/shared';
import { keepPreviousData, useQuery } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { api } from '../../app/api/client';

export const READING_STATS_KEY = ['bookorbit', 'my-stats'] as const;

export function useReadingStats(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: READING_STATS_KEY,
    queryFn: ({ signal }) =>
      api.get('/api/activite/mon-bookorbit', bookorbitReadingStatsSchema, signal),
    staleTime: 60_000,
    retry: false,
    enabled: () => toValue(enabled),
  });
}

/** Statistiques d'une période (#578) ; la période précédente reste affichée pendant la lecture d'une autre. */
export function usePeriodStats(period: MaybeRefOrGetter<BookorbitPeriodKey>) {
  return useQuery({
    queryKey: computed(() => [...READING_STATS_KEY, 'period', toValue(period)] as const),
    queryFn: ({ signal }) =>
      api.get(
        `/api/activite/mon-bookorbit/periode?period=${encodeURIComponent(toValue(period))}`,
        bookorbitPeriodStatsSchema,
        signal,
      ),
    staleTime: 60_000,
    retry: false,
    placeholderData: keepPreviousData,
  });
}

/** Niveaux de la carte de chaleur : 0 = aucune lecture, 4 = les jours les plus lus. */
export const HEATMAP_LEVELS = 4;

/**
 * Niveau d'un jour, par rapport au jour le plus lu de l'année : quarts de
 * cette durée (un jour lu est au moins au niveau 1).
 */
export function heatLevel(seconds: number, max: number): number {
  if (seconds <= 0 || max <= 0) return 0;
  return Math.min(HEATMAP_LEVELS, Math.max(1, Math.ceil((seconds / max) * HEATMAP_LEVELS)));
}

/** Rang du jour dans la semaine, 0 = lundi. */
export function weekdayIndex(day: string): number {
  return (new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7;
}

/**
 * Jours rangés en semaines (colonnes de lundi à dimanche) pour la carte de
 * chaleur ; `null` complète la première et la dernière semaine.
 */
export function heatmapWeeks(
  days: readonly BookorbitReadingDay[],
): (BookorbitReadingDay | null)[][] {
  const first = days[0];
  if (first === undefined) return [];
  const cells: (BookorbitReadingDay | null)[] = [
    ...Array.from({ length: weekdayIndex(first.day) }, () => null),
    ...days,
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7));
}

/**
 * Mois des colonnes : rang de la première semaine de chaque mois (étiquettes
 * au-dessus de la carte), le mois étant celui du premier jour de la semaine.
 */
export function monthStarts(
  weeks: readonly (BookorbitReadingDay | null)[][],
): { week: number; month: number }[] {
  const starts: { week: number; month: number }[] = [];
  weeks.forEach((week, index) => {
    const day = week.find((cell): cell is BookorbitReadingDay => cell !== null);
    if (day === undefined) return;
    const month = Number(day.day.slice(5, 7)) - 1;
    if (starts.at(-1)?.month !== month) starts.push({ week: index, month });
  });
  // Un mois qui n'a qu'une colonne avant le suivant (début de la carte) n'a pas la place de son nom.
  return starts.filter((start, i) => {
    const next = starts[i + 1];
    return next === undefined || next.week - start.week >= 2;
  });
}

/**
 * Évolution d'une durée sur la précédente (en %), `null` sans durée
 * précédente : 7 derniers jours sur les 7 d'avant, période sur la précédente.
 */
export function weekTrend(week: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((week - previous) / previous) * 100);
}

/** Une case du rythme de lecture : durée (lecture + écoute) et sessions. */
export interface RhythmCell {
  weekday: number;
  hour: number;
  seconds: number;
  sessions: number;
}

/** Grille du rythme : sept lignes (lundi d'abord) de 24 heures, cases vides comprises. */
export function rhythmGrid(cells: BookorbitPeriodStats['rhythm']): RhythmCell[][] {
  const grid = Array.from({ length: 7 }, (_, weekday) =>
    Array.from({ length: 24 }, (_, hour) => ({ weekday, hour, seconds: 0, sessions: 0 })),
  );
  for (const cell of cells) {
    const target = grid[cell.weekday]?.[cell.hour];
    if (target === undefined) continue;
    target.seconds += cell.readingSeconds + cell.listeningSeconds;
    target.sessions += cell.sessions;
  }
  return grid;
}

/** Case la plus lue du rythme, `null` sans lecture. */
export function rhythmPeak(grid: readonly RhythmCell[][]): RhythmCell | null {
  let peak: RhythmCell | null = null;
  for (const row of grid) {
    for (const cell of row) if (cell.seconds > (peak?.seconds ?? 0)) peak = cell;
  }
  return peak;
}

/** Étapes de l'entonnoir des abandons. */
export const STOP_STAGES = ['started', 'reached25', 'reached50', 'reached75', 'finished'] as const;
export type StopStage = (typeof STOP_STAGES)[number];

/**
 * Lignes de l'entonnoir : livres arrivés à chaque étape, en % des livres
 * commencés, et nombre de la période précédente.
 */
export function funnelRows(
  current: BookorbitStopFunnel,
  previous: BookorbitStopFunnel,
): { stage: StopStage; count: number; percent: number; previous: number }[] {
  return STOP_STAGES.map((stage) => ({
    stage,
    count: current[stage],
    percent: current.started > 0 ? Math.round((current[stage] / current.started) * 100) : 0,
    previous: previous[stage],
  }));
}

/** Part d'une durée dans un total, en % arrondi (0 sans total). */
export function share(seconds: number, total: number): number {
  return total > 0 ? Math.round((seconds / total) * 100) : 0;
}
