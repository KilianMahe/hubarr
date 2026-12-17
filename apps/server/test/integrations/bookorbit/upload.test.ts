// SPDX-License-Identifier: AGPL-3.0-or-later
// Numéro de série envoyé à BookOrbit (#511) : tiré de celui d'Audible, au
// format que BookOrbit accepte (`^\d+(?:\.\d+)?$`, en texte).

import { describe, expect, it } from 'vitest';
import { seriesIndexOf } from '../../../src/integrations/bookorbit/upload';

describe('seriesIndexOf', () => {
  it.each([
    ['1', '1'],
    ['01', '1'],
    ['2.5', '2.5'],
    ['Book 3', '3'],
    ['0', '0'],
  ])('« %s » → « %s »', (sequence, index) => {
    expect(seriesIndexOf(sequence)).toBe(index);
  });

  it.each([null, '', 'Prequel'])('sans numéro (%o) : null', (sequence) => {
    expect(seriesIndexOf(sequence)).toBeNull();
  });
});
