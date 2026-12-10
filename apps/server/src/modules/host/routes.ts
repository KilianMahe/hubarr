// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Hôte (ticket #397), réservée aux admins, sans configuration :
// - `GET /api/hote` : processeur, mémoire, températures, volumes, réseau et
//   Hubarr lui-même ; lecture partagée (une par seconde au plus, quel que soit
//   le nombre d'onglets) ;
// - `GET /api/hote/history?range=24h|7d|30d` : courbes (mesures du monitoring) ;
// - `POST /api/hote/settings` : seuils des notifications, interfaces masquées.

import {
  MIN_REFRESH_MS,
  hostHistoryQuerySchema,
  hostHistorySchema,
  hostOverviewSchema,
  hostSettingsSaveSchema,
  hostSettingsSchema,
} from '@hubarr/shared';
import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from '../../http/zod';
import { guardAdminModule } from '../../plugins/access';

export const HOST_OVERVIEW_KEY = 'host.overview';

export const hostRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  guardAdminModule(app);

  app.get(
    '/api/hote',
    { schema: { response: { 200: hostOverviewSchema } } },
    async (_request, reply) => {
      void reply.header('cache-control', 'no-store');
      return app.live.shared(HOST_OVERVIEW_KEY, MIN_REFRESH_MS, () => app.host.overview());
    },
  );

  app.get(
    '/api/hote/history',
    {
      schema: { querystring: hostHistoryQuerySchema, response: { 200: hostHistorySchema } },
    },
    async (request, reply) => {
      void reply.header('cache-control', 'no-store');
      return app.host.history(request.query.range);
    },
  );

  app.post(
    '/api/hote/settings',
    {
      config: { audit: { action: 'settings.update' } },
      schema: { body: hostSettingsSaveSchema, response: { 200: hostSettingsSchema } },
    },
    // Aperçu partagé relu ensuite (`sharedKeysFor`, `modules/events/topics.ts`).
    async (request) => app.host.saveSettings(request.body),
  );
};
