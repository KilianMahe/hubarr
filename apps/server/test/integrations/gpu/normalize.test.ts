// SPDX-License-Identifier: AGPL-3.0-or-later
// Réponse de gpu-dashboard (Vikunja #308) ramenée au contrat : une mesure
// absente ou illisible vaut `null`, jamais zéro.

import { describe, expect, it } from 'vitest';
import { normalizeSnapshot } from '../../../src/integrations/gpu/normalize';

describe('normalizeSnapshot', () => {
  it('reprend les mesures, garde null et zéro distincts', () => {
    const snapshot = normalizeSnapshot({
      timestamp: 1798700000.5,
      gpus: [
        {
          id: '0000:09:00.0',
          vendor: 'nvidia',
          name: 'NVIDIA GeForce GTX 1050 Ti',
          driver: '550.127.05',
          utilization: 0,
          encoder: 12,
          memory_used: 1024,
          memory_total: 4096,
          temperature: '47',
          power: null,
          power_limit: 75,
          fan_percent: 41,
          clock_core: 139,
        },
      ],
    });
    expect(snapshot).toEqual({
      timestamp: 1798700000.5,
      gpus: [
        {
          id: '0000:09:00.0',
          vendor: 'nvidia',
          name: 'NVIDIA GeForce GTX 1050 Ti',
          driver: '550.127.05',
          utilization: 0,
          encoder: 12,
          decoder: null,
          video: null,
          memoryUsed: 1024,
          memoryTotal: 4096,
          temperature: null,
          power: null,
          powerLimit: 75,
          fanPercent: 41,
          fanRpm: null,
          clockCore: 139,
          clockMemory: null,
        },
      ],
    });
  });

  it('écarte une carte sans identifiant, nomme une carte sans nom par son identifiant', () => {
    const snapshot = normalizeSnapshot({
      timestamp: 1,
      gpus: [{ name: 'sans id' }, 'x', { id: 'card0', name: ' ' }],
    });
    expect(snapshot?.gpus.map((gpu) => gpu.name)).toEqual(['card0']);
  });

  it('refuse une réponse qui n’est pas celle de gpu-dashboard', () => {
    for (const raw of [
      null,
      [],
      'x',
      {},
      { timestamp: 1 },
      { gpus: [] },
      { timestamp: 'x', gpus: [] },
    ])
      expect(normalizeSnapshot(raw)).toBeNull();
  });
});
