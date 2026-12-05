// SPDX-License-Identifier: AGPL-3.0-or-later
// Cadence de rafraîchissement (lot 25) : intervalles par famille et par cadence,
// préférence lue avec sa valeur par défaut.

import { describe, expect, it } from 'vitest';
import {
  DEFAULT_USER_PREFERENCES,
  MIN_REFRESH_MS,
  REFRESH_FAMILIES,
  parseUserPreferences,
  refreshInterval,
} from '../src';

describe('cadence de rafraîchissement', () => {
  it('Normal garde les intervalles du code, Économe les triple', () => {
    for (const family of REFRESH_FAMILIES) {
      expect(refreshInterval(family, 10_000, 'normal')).toBe(10_000);
      expect(refreshInterval(family, 10_000, 'eco')).toBe(30_000);
    }
  });

  it('Rapide : diviseur et plancher de la famille, jamais plus lent que Normal', () => {
    // Vitesses et files : 3 s → 1 s, 2 s → 1 s, 5 s → 2 s, 10 s → 3 s.
    expect(refreshInterval('downloads', 3_000, 'fast')).toBe(1_000);
    expect(refreshInterval('downloads', 2_000, 'fast')).toBe(1_000);
    expect(refreshInterval('downloads', 5_000, 'fast')).toBe(2_000);
    expect(refreshInterval('downloads', 10_000, 'fast')).toBe(3_000);
    // Système (TrueNAS) : 10 s → 2 s.
    expect(refreshInterval('system', 10_000, 'fast')).toBe(2_000);
    // Lectures en cours : 10 s → 5 s, 30 s → 15 s.
    expect(refreshInterval('playback', 10_000, 'fast')).toBe(5_000);
    expect(refreshInterval('playback', 30_000, 'fast')).toBe(15_000);
    // Monitoring : 30 s → 15 s, 60 s → 30 s.
    expect(refreshInterval('monitoring', 30_000, 'fast')).toBe(15_000);
    expect(refreshInterval('monitoring', 60_000, 'fast')).toBe(30_000);
    // Intervalle Normal déjà sous le plancher : inchangé.
    expect(refreshInterval('playback', 3_000, 'fast')).toBe(3_000);
    for (const family of REFRESH_FAMILIES) {
      expect(refreshInterval(family, 1_000, 'fast')).toBeGreaterThanOrEqual(MIN_REFRESH_MS);
    }
  });

  it('préférence du compte : Normal par défaut, valeur inconnue ignorée', () => {
    expect(DEFAULT_USER_PREFERENCES.refreshRate).toBe('normal');
    expect(parseUserPreferences({}).refreshRate).toBe('normal');
    expect(parseUserPreferences({ refreshRate: 'turbo' }).refreshRate).toBe('normal');
    expect(parseUserPreferences({ refreshRate: 'fast' }).refreshRate).toBe('fast');
  });
});
