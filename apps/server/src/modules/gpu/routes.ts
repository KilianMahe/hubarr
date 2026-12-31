// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Carte graphique (Vikunja #308), réservée aux admins, service configuré :
// - `GET /api/gpu` : mesures du moment de chaque carte ; lecture partagée (une
//   par seconde au plus, quel que soit le nombre d'onglets) ;
// - `GET /api/gpu/history?gpu=…&range=24h|7d|30d` : courbes d'une carte
//   (mesures du monitoring) ;
// - `POST /api/gpu/settings` : seuil et durée de l'alerte de température.
// Service non configuré : 409 `SERVICE_NOT_CONFIGURED`.

import {
  MIN_REFRESH_MS,
  gpuHistoryQuerySchema,
  gpuHistorySchema,
  gpuOverviewSchema,
  gpuSettingsSaveSchema,
  gpuSettingsSchema,
} from '@hubarr/shared';
import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from '../../http/zod';
import { UpstreamError } from '../../integrations/http';
import { guardAdminModule } from '../../plugins/access';

export const GPU_OVERVIEW_KEY = 'gpu.overview';

export const gpuRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  guardAdminModule(app);
  const requireConfigured = () => {
    if (!app.gpu.configured()) throw new UpstreamError('not_configured', { service: 'gpu' });
  };

  app.get(
    '/api/gpu',
    { schema: { response: { 200: gpuOverviewSchema } } },
    async (_request, reply) => {
      requireConfigured();
      void reply.header('cache-control', 'no-store');
      return app.live.shared(GPU_OVERVIEW_KEY, MIN_REFRESH_MS, () => app.gpu.overview());
    },
  );

  app.get(
    '/api/gpu/history',
    { schema: { querystring: gpuHistoryQuerySchema, response: { 200: gpuHistorySchema } } },
    async (request, reply) => {
      requireConfigured();
      void reply.header('cache-control', 'no-store');
      return app.gpu.history(request.query.gpu, request.query.range);
    },
  );

  app.post(
    '/api/gpu/settings',
    {
      config: { audit: { action: 'settings.update' } },
      schema: { body: gpuSettingsSaveSchema, response: { 200: gpuSettingsSchema } },
    },
    // Aperçu partagé relu ensuite (`sharedKeysFor`, `modules/events/topics.ts`).
    async (request) => app.gpu.saveSettings(request.body),
  );
};
