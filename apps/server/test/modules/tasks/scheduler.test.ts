// SPDX-License-Identifier: AGPL-3.0-or-later
// Prochain passage d'une tâche quotidienne (`nextDailyRun`), en heure locale :
// fuseau fixé à Europe/Paris pour couvrir les changements d'heure.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { nextDailyRun } from '../../../src/modules/tasks/scheduler';

const previousTz = process.env.TZ;
beforeAll(() => {
  process.env.TZ = 'Europe/Paris';
});
afterAll(() => {
  if (previousTz === undefined) delete process.env.TZ;
  else process.env.TZ = previousTz;
});

/** Instant d'une heure UTC donnée. */
const utc = (iso: string) => Date.parse(iso);
const next = (after: string, time: string) =>
  new Date(nextDailyRun(utc(after), time)).toISOString();

describe('nextDailyRun', () => {
  it('prend l’heure du jour si elle est encore à venir, sinon celle du lendemain', () => {
    // 10:00 à Paris (UTC+1 en décembre).
    expect(next('2026-12-04T09:00:00Z', '12:30')).toBe('2026-12-04T11:30:00.000Z');
    expect(next('2026-12-04T09:00:00Z', '08:00')).toBe('2026-12-05T07:00:00.000Z');
  });

  it('passe minuit : 00:00 vise le jour suivant, jamais l’instant même', () => {
    expect(next('2026-12-04T22:30:00Z', '00:00')).toBe('2026-12-04T23:00:00.000Z');
    expect(next('2026-12-04T23:00:00Z', '00:00')).toBe('2026-12-05T23:00:00.000Z');
  });

  it('suit le passage à l’heure d’été (29/03/2026) et à l’heure d’hiver (25/10/2026)', () => {
    // Veille du passage à l'heure d'été : minuit reste minuit locale (UTC+2 ensuite).
    expect(next('2026-03-29T12:00:00Z', '00:00')).toBe('2026-03-29T22:00:00.000Z');
    // 02:30 n'existe pas le 29/03 : décalé à 03:30 (UTC+2).
    expect(next('2026-03-28T23:30:00Z', '02:30')).toBe('2026-03-29T01:30:00.000Z');
    // Passage à l'heure d'hiver : minuit du 26/10 en UTC+1.
    expect(next('2026-10-25T12:00:00Z', '00:00')).toBe('2026-10-25T23:00:00.000Z');
    // 02:30 doublé le 25/10 : la première occurrence (UTC+2) seulement.
    expect(next('2026-10-24T23:00:00Z', '02:30')).toBe('2026-10-25T00:30:00.000Z');
  });
});
