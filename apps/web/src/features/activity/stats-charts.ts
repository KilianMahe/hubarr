// SPDX-License-Identifier: AGPL-3.0-or-later
// Graphiques des statistiques de l'activité fusionnée (lot 9 Activité) : le
// serveur envoie des clés (jour `AAAA-MM-JJ`, jour de la semaine `1` = lundi
// à `7`, heure `0` à `23`, séries `movies`, `episodes`, `other`, `plays`,
// `peak`) que l'interface traduit.

import type { Chart } from '@hubarr/shared';

export type StatsChartKind = 'daily' | 'weekdays' | 'hours' | 'concurrent' | 'platforms' | 'byUser';

/** Date locale d'une clé `AAAA-MM-JJ` (sans décalage de fuseau). */
export function dayOf(key: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (match === null) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

/** Ce qu'il faut pour traduire les catégories. */
export interface ChartLabels {
  locale: string;
  /** Nom court d'un jour de la semaine, 0 = lundi (catalogue `calendar.weekdays.short`). */
  weekday: (index: number) => string;
  /** Nom traduit d'une série. */
  series: (name: string) => string;
}

/** Libellé d'une catégorie selon le graphique. */
export function categoryLabel(kind: StatsChartKind, key: string, labels: ChartLabels): string {
  if (kind === 'daily' || kind === 'concurrent') {
    const date = dayOf(key);
    return date === null
      ? key
      : new Intl.DateTimeFormat(labels.locale, { day: 'numeric', month: 'short' }).format(date);
  }
  if (kind === 'weekdays') {
    const day = Number(key);
    return Number.isInteger(day) && day >= 1 && day <= 7 ? labels.weekday(day - 1) : key;
  }
  if (kind === 'hours') return key.padStart(2, '0');
  return key;
}

/** Graphique aux catégories et séries traduites. */
export function localizeChart(chart: Chart, kind: StatsChartKind, labels: ChartLabels): Chart {
  return {
    categories: chart.categories.map((key) => categoryLabel(kind, key, labels)),
    series: chart.series.map((serie) => ({ ...serie, name: labels.series(serie.name) })),
  };
}
