// SPDX-License-Identifier: AGPL-3.0-or-later
// Comparaison des versions des services (monitoring, lot 3) : formats propres
// à chaque projet et motifs des tags stables.

import { describe, expect, it } from 'vitest';
import {
  SERVICE_RELEASE_SOURCES,
  compareVersions,
  isNewerVersion,
  parseVersion,
} from '../src/constants/service-releases';

describe('parseVersion', () => {
  it.each([
    ['5.14.0.9383', [5, 14, 0, 9383]],
    ['v5.0.2', [5, 0, 2]],
    ['release-5.0.2', [5, 0, 2]],
    ['deluge-2.1.1', [2, 1, 1]],
    ['4.0.6 (38c164933e)', [4, 0, 6]],
    ['4.4.0Beta1', [4, 4, 0]],
    ['24.3', [24, 3]],
  ])('%s', (raw, expected) => {
    expect(parseVersion(raw)).toEqual(expected);
  });

  it('sans numéro', () => {
    expect(parseVersion('develop')).toBeNull();
    expect(parseVersion(null)).toBeNull();
  });
});

describe('compareVersions / isNewerVersion', () => {
  it('compare nombre à nombre, parties manquantes à zéro', () => {
    expect(compareVersions('5.0.10', '5.0.9')).toBeGreaterThan(0);
    expect(compareVersions('4.8.10.0', '4.8.10')).toBe(0);
    expect(compareVersions('v2.14.6', '2.15.0')).toBeLessThan(0);
  });

  it('nouvelle version seulement si strictement plus récente et lisible', () => {
    expect(isNewerVersion('4.3.3', '4.3.2')).toBe(true);
    expect(isNewerVersion('5.0.2', 'v5.0.2')).toBe(false);
    expect(isNewerVersion('4.4.0', '4.4.0Beta1')).toBe(false);
    expect(isNewerVersion('1.0', 'inconnue')).toBe(false);
  });

  it('motifs des tags : versions stables seulement', () => {
    const qbit = SERVICE_RELEASE_SOURCES.qbittorrent?.tagPattern;
    expect(qbit?.test('release-5.0.2')).toBe(true);
    expect(qbit?.test('release-5.1.0beta1')).toBe(false);
    expect(SERVICE_RELEASE_SOURCES.deluge?.tagPattern?.test('deluge-2.1.1')).toBe(true);
  });
});
