// SPDX-License-Identifier: AGPL-3.0-or-later
// Statut d'un tome Audible (#533) : présence, téléchargement, suivi, sortie ;
// corps des routes de suivi par tome.

import { describe, expect, it } from 'vitest';
import { audibleBookStatus, audibleBooksMonitorSchema, audibleFollowMonitorSchema } from '../src';

describe('statut d’un tome', () => {
  const base = { state: 'released', monitored: true, present: false, download: null } as const;

  it('présent d’abord : trouvé dans BookOrbit ou importé, même non suivi', () => {
    expect(audibleBookStatus({ ...base, present: true, monitored: false })).toBe('present');
    expect(audibleBookStatus({ ...base, download: 'imported' })).toBe('present');
  });

  it('en téléchargement : téléchargement en cours, fini ou en import', () => {
    for (const download of ['downloading', 'completed', 'importing']) {
      expect(audibleBookStatus({ ...base, download })).toBe('downloading');
    }
  });

  it('non suivi avant le téléchargement : en cours ou en échec, le tome reste non suivi', () => {
    for (const download of ['downloading', 'completed', 'importing', 'failed']) {
      expect(audibleBookStatus({ ...base, download, monitored: false })).toBe('unmonitored');
    }
  });

  it('puis non suivi, manquant (sorti) ou à venir ; un échec ne compte pas', () => {
    expect(audibleBookStatus({ ...base, monitored: false })).toBe('unmonitored');
    expect(audibleBookStatus({ ...base, download: 'failed' })).toBe('missing');
    expect(audibleBookStatus({ ...base, state: 'announced' })).toBe('upcoming');
    expect(audibleBookStatus({ ...base, state: 'unknown' })).toBe('upcoming');
  });
});

describe('corps du suivi par tome', () => {
  it('suivi : au moins un champ', () => {
    expect(audibleFollowMonitorSchema.safeParse({}).success).toBe(false);
    expect(audibleFollowMonitorSchema.safeParse({ monitorNew: false }).success).toBe(true);
  });

  it('tomes : ASIN normalisés, au moins un', () => {
    expect(audibleBooksMonitorSchema.parse({ asins: [' b0phare101 '], monitored: true })).toEqual({
      asins: ['B0PHARE101'],
      monitored: true,
    });
    expect(audibleBooksMonitorSchema.safeParse({ asins: [], monitored: true }).success).toBe(false);
  });
});
