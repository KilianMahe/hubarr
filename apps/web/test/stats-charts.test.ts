// SPDX-License-Identifier: AGPL-3.0-or-later
// Libellés des graphiques des statistiques de la page Activité.

import { describe, expect, it } from 'vitest';
import { categoryLabel, localizeChart } from '../src/features/activity/stats-charts';

describe('libellés des statistiques', () => {
  const labels = {
    locale: 'en',
    weekday: (index: number) => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][index] ?? '',
    series: (name: string) => (name === 'movies' ? 'Movies' : name),
  };

  it('jour, jour de la semaine (1 = lundi), heure ; clé inconnue gardée', () => {
    expect(categoryLabel('daily', '2026-11-21', labels)).toBe('Nov 21');
    expect(categoryLabel('weekdays', '1', labels)).toBe('Mon');
    expect(categoryLabel('weekdays', '7', labels)).toBe('Sun');
    expect(categoryLabel('weekdays', '9', labels)).toBe('9');
    expect(categoryLabel('hours', '7', labels)).toBe('07');
    expect(categoryLabel('byUser', 'carol', labels)).toBe('carol');
  });

  it('séries traduites, données gardées', () => {
    expect(
      localizeChart(
        { categories: ['1'], series: [{ name: 'movies', data: [3] }] },
        'weekdays',
        labels,
      ),
    ).toEqual({ categories: ['Mon'], series: [{ name: 'Movies', data: [3] }] });
  });
});
