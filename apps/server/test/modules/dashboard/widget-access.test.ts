// SPDX-License-Identifier: AGPL-3.0-or-later
// Accès aux widgets de l'accueil (ticket #396) : chaque route qui alimente un
// widget d'admin (`HOME_ADMIN_WIDGETS`) répond 403 à un compte `user`, et pas
// seulement un widget masqué ; les widgets gardés par service répondent 403
// à un compte sans droit sur ce service.

import { describe, expect, it } from 'vitest';
import { applyServicePatch } from '../../../src/modules/services/config';
import { mediaEnv } from '../media-env';

/** Routes lues par les widgets d'admin (`updates`, `storage_forecast`, `notifications`, `reclaimable`). */
const ADMIN_WIDGET_ROUTES = [
  '/api/monitoring',
  '/api/monitoring/storage',
  '/api/tableau-de-bord/widget/notifications',
  '/api/tableau-de-bord/widget/reclaimable',
];

describe('accès aux routes des widgets de l’accueil', () => {
  it.each(ADMIN_WIDGET_ROUTES)('%s : 403 pour un compte user', async (url) => {
    const env = await mediaEnv({ role: 'user' });
    try {
      const response = await env.browser.get(url);
      expect(response.statusCode).toBe(403);
      expect(response.json()).toMatchObject({ code: 'FORBIDDEN' });
    } finally {
      await env.close();
    }
  });

  it('Statistiques des indexeurs : 403 sans droit sur Prowlarr', async () => {
    const env = await mediaEnv({ role: 'user' });
    try {
      applyServicePatch(env.database.db, 'prowlarr', {
        url: 'http://prowlarr.test',
        apiKey: 'k',
      });
      const response = await env.browser.get('/api/prowlarr/indexer/stats?period=24h');
      expect(response.statusCode).toBe(403);
    } finally {
      await env.close();
    }
  });

  it('TrueNAS (TrueNAS, Réseau, Charge du serveur) : 403 sans droit sur TrueNAS', async () => {
    const env = await mediaEnv({ role: 'user' });
    try {
      expect((await env.browser.get('/api/truenas')).statusCode).toBe(403);
    } finally {
      await env.close();
    }
  });
});
