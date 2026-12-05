// SPDX-License-Identifier: AGPL-3.0-or-later
// Avis de nouvelle version de Hubarr : versions comparables, stables et
// comparaison (préversions, numéros égaux, builds locaux).

import { describe, expect, it } from 'vitest';
import { isComparableVersion, isHubarrUpdate, isStableVersion } from '../src';

describe('versions', () => {
  it('stable : x.y.z, préfixe v toléré', () => {
    expect(isStableVersion('1.5.0')).toBe(true);
    expect(isStableVersion('v1.5.0')).toBe(true);
    expect(isStableVersion('1.6.0-rc.1')).toBe(false);
    expect(isStableVersion('0.0.0-local+abc')).toBe(false);
    expect(isStableVersion('1.5')).toBe(false);
  });

  it('comparable : version publiée, hors 0.0.0 et builds locaux', () => {
    expect(isComparableVersion('1.5.0')).toBe(true);
    expect(isComparableVersion('1.6.0-rc.1')).toBe(true);
    expect(isComparableVersion('0.0.0-dev')).toBe(false);
    expect(isComparableVersion('0.0.0-local+abc1234')).toBe(false);
    expect(isComparableVersion('dev')).toBe(false);
  });

  it('mise à jour : stable plus récente seulement', () => {
    expect(isHubarrUpdate('1.6.0', '1.5.0')).toBe(true);
    expect(isHubarrUpdate('1.10.0', '1.9.3')).toBe(true);
    expect(isHubarrUpdate('1.5.0', '1.5.0')).toBe(false);
    expect(isHubarrUpdate('1.4.0', '1.5.0')).toBe(false);
    expect(isHubarrUpdate('1.7.0-rc.1', '1.5.0')).toBe(false);
    expect(isHubarrUpdate('1.6.0', '1.6.0-rc.2')).toBe(true);
    expect(isHubarrUpdate('1.6.0', '0.0.0-dev')).toBe(false);
  });
});
