// SPDX-License-Identifier: AGPL-3.0-or-later
// Lignes de santé (`app/health.ts`) : même périmètre que la page Monitoring
// (ticket #309), donc sans TMDB, pour que le compteur de la barre latérale et
// la tuile « En ligne » donnent le même total.
import type { ServicesHealthResponse } from '@hubarr/shared';
import { describe, expect, it } from 'vitest';
import { healthRows } from '../src/app/health';

const response = (
  services: Record<string, boolean | null>,
  instances: Partial<ServicesHealthResponse['instances']> = {},
): ServicesHealthResponse => ({
  services,
  instances: { radarr: [], sonarr: [], lidarr: [], ...instances },
  ok: 0,
  total: 0,
  timestamp: '2026-12-08T00:00:00.000Z',
});

describe('lignes de santé', () => {
  it('TMDB n’est pas compté, même configuré', () => {
    const rows = healthRows(
      response(
        { tmdb: true, radarr: true, prowlarr: true, qbittorrent: false },
        { radarr: [{ slug: 'films', name: 'Films', state: true }] },
      ),
    );
    expect(rows.map((row) => [row.key, row.state])).toEqual([
      ['radarr:films', true],
      ['prowlarr', true],
      ['qbittorrent', false],
    ]);
  });

  it('TMDB injoignable ne compte pas comme incident', () => {
    expect(healthRows(response({ tmdb: false, prowlarr: true }))).toEqual([
      { key: 'prowlarr', name: 'Prowlarr', state: true },
    ]);
  });

  it('services non configurés et Gluetun absents', () => {
    expect(healthRows(response({ prowlarr: null, gluetun: true }))).toEqual([]);
  });
});
