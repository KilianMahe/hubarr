// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Glances (ticket #398), réservée aux admins, service configuré :
// - `GET /api/glances` : ressources et conteneurs de la machine ; lecture
//   partagée (une par seconde au plus, quel que soit le nombre d'onglets) ;
// - `GET /api/glances/history?range=24h|7d|30d` : courbes (mesures du monitoring) ;
// - `GET /api/glances/processes?sort=…&dir=…&q=…` : processus (onglet
//   Processus), liste complète lue en partage, triée et limitée par requête ;
// - `GET /api/glances/alerts` : alertes en cours et historique (onglet Alertes) ;
// - `POST /api/glances/settings` : nom affiché, interfaces masquées.
// Service non configuré : 409 `SERVICE_NOT_CONFIGURED`.

import {
  MIN_REFRESH_MS,
  glancesAlertsSchema,
  glancesHistoryQuerySchema,
  glancesHistorySchema,
  glancesOverviewSchema,
  glancesProcessesQuerySchema,
  glancesProcessesSchema,
  glancesSettingsSaveSchema,
  glancesSettingsSchema,
} from '@hubarr/shared';
import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from '../../http/zod';
import { UpstreamError } from '../../integrations/http';
import { guardAdminModule } from '../../plugins/access';
import { selectProcesses } from './service';

export const GLANCES_OVERVIEW_KEY = 'glances.overview';
export const GLANCES_PROCESSES_KEY = 'glances.processes';
export const GLANCES_ALERTS_KEY = 'glances.alerts';

export const glancesRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  guardAdminModule(app);
  const requireConfigured = () => {
    if (!app.glances.configured())
      throw new UpstreamError('not_configured', { service: 'glances' });
  };

  app.get(
    '/api/glances',
    { schema: { response: { 200: glancesOverviewSchema } } },
    async (_request, reply) => {
      requireConfigured();
      void reply.header('cache-control', 'no-store');
      return app.live.shared(GLANCES_OVERVIEW_KEY, MIN_REFRESH_MS, () => app.glances.overview());
    },
  );

  app.get(
    '/api/glances/history',
    {
      schema: { querystring: glancesHistoryQuerySchema, response: { 200: glancesHistorySchema } },
    },
    async (request, reply) => {
      requireConfigured();
      void reply.header('cache-control', 'no-store');
      return app.glances.history(request.query.range);
    },
  );

  app.get(
    '/api/glances/processes',
    {
      schema: {
        querystring: glancesProcessesQuerySchema,
        response: { 200: glancesProcessesSchema },
      },
    },
    async (request, reply) => {
      requireConfigured();
      void reply.header('cache-control', 'no-store');
      const list = await app.live.shared(GLANCES_PROCESSES_KEY, MIN_REFRESH_MS, () =>
        app.glances.processList(),
      );
      return selectProcesses(list, request.query);
    },
  );

  app.get(
    '/api/glances/alerts',
    { schema: { response: { 200: glancesAlertsSchema } } },
    async (_request, reply) => {
      requireConfigured();
      void reply.header('cache-control', 'no-store');
      return app.live.shared(GLANCES_ALERTS_KEY, MIN_REFRESH_MS, () => app.glances.alerts());
    },
  );

  app.post(
    '/api/glances/settings',
    {
      config: { audit: { action: 'settings.update' } },
      schema: { body: glancesSettingsSaveSchema, response: { 200: glancesSettingsSchema } },
    },
    // Aperçu partagé relu ensuite (`sharedKeysFor`, `modules/events/topics.ts`).
    async (request) => app.glances.saveSettings(request.body),
  );
};
