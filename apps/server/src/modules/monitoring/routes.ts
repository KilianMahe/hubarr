// SPDX-License-Identifier: AGPL-3.0-or-later
// Monitoring des services (page Monitoring), réservé aux admins :
// - `GET /api/monitoring` : état de chaque cible (statut, latence, version,
//   mise à jour, disponibilité 24 h / 7 j / 30 j) et réglages ;
// - `GET /api/monitoring/history?range=24h|7d|30d` : disponibilité et latence
//   moyenne par tranche, pour chaque cible ;
// - `GET /api/monitoring/storage` : occupation des volumes, prévision de
//   saturation et courbe des 30 derniers jours (lot 38) ;
// - `POST /api/monitoring/refresh` : passage immédiat (mises à jour comprises) ;
// - `POST /api/monitoring/settings` : intervalle, seuil de notification, GitHub.

import {
  MONITORING_RANGE_SPECS,
  monitoringHistoryQuerySchema,
  monitoringHistoryResponseSchema,
  monitoringResponseSchema,
  monitoringSettingsSaveSchema,
  storageForecastResponseSchema,
} from '@hubarr/shared';
import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from '../../http/zod';
import { guardAdminModule } from '../../plugins/access';
import { history } from './samples';
import { saveMonitoringSettings } from './settings';

export interface MonitoringRoutesOptions {
  now?: () => number;
}

export const monitoringRoutes: FastifyPluginAsync<MonitoringRoutesOptions> = async (
  instance,
  options,
) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  const now = options.now ?? Date.now;
  guardAdminModule(app);

  app.get(
    '/api/monitoring',
    { schema: { response: { 200: monitoringResponseSchema } } },
    async (_request, reply) => {
      void reply.header('cache-control', 'no-store');
      return app.monitoring.snapshot();
    },
  );

  app.get(
    '/api/monitoring/history',
    {
      schema: {
        querystring: monitoringHistoryQuerySchema,
        response: { 200: monitoringHistoryResponseSchema },
      },
    },
    async (request, reply) => {
      const { range } = request.query;
      const result = history(app.db, range, now());
      void reply.header('cache-control', 'no-store');
      return {
        range,
        start: new Date(result.start).toISOString(),
        bucketMinutes: MONITORING_RANGE_SPECS[range].bucketMinutes,
        series: Object.fromEntries(result.series),
      };
    },
  );

  app.get(
    '/api/monitoring/storage',
    { schema: { response: { 200: storageForecastResponseSchema } } },
    async (_request, reply) => {
      void reply.header('cache-control', 'no-store');
      return app.storage.snapshot(now());
    },
  );

  app.post(
    '/api/monitoring/refresh',
    { config: { audit: false }, schema: { response: { 200: monitoringResponseSchema } } },
    async () => {
      await app.monitoring.refresh();
      return app.monitoring.snapshot();
    },
  );

  app.post(
    '/api/monitoring/settings',
    {
      config: { audit: { action: 'settings.update' } },
      schema: {
        body: monitoringSettingsSaveSchema,
        response: { 200: monitoringResponseSchema },
      },
    },
    async (request) => {
      saveMonitoringSettings(app.db, request.body);
      app.monitoring.settingsChanged();
      return app.monitoring.snapshot();
    },
  );
};
