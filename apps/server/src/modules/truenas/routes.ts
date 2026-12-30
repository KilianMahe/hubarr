// SPDX-License-Identifier: AGPL-3.0-or-later
// Page TrueNAS (lot 5), droit de lecture sur TrueNAS :
// - `GET /api/truenas` : système, processeur, mémoire, pools, alertes ; lecture
//   partagée (une par seconde au plus, quel que soit le nombre d'onglets en
//   cadence Rapide, lot 25), relue après l'enregistrement des seuils ;
// - `GET /api/truenas/history?range=24h|7d` : courbes du processeur, de la
//   mémoire, de la température, du réseau et des disques (mesures du
//   monitoring) ;
// - `POST /api/truenas/settings` (admins) : seuils des notifications ;
// - `POST /api/truenas/alerts/:id/dismiss` et `…/restore` (admins, #409) :
//   ignore ou rétablit une alerte, puis relit l'aperçu partagé ;
// - effacement des erreurs ZFS (admins, #456), enregistré seulement avec
//   `HUBARR_TRUENAS_ZPOOL_CLEAR` (sinon 404) : `GET` et `POST
//   /api/truenas/clear-api` (adresse et token de l'API posée sur le NAS),
//   `POST /api/truenas/clear-api/test`, `POST /api/truenas/disks/:name/clear`
//   (puis relecture de l'aperçu partagé).

import {
  MIN_REFRESH_MS,
  trueNasAlertActionSchema,
  trueNasAlertParamsSchema,
  trueNasClearApiSaveSchema,
  trueNasClearApiSchema,
  trueNasClearApiTestRequestSchema,
  trueNasClearApiTestSchema,
  trueNasDiskClearSchema,
  trueNasDiskParamsSchema,
  trueNasHistoryQuerySchema,
  trueNasHistorySchema,
  trueNasOverviewSchema,
  trueNasSettingsSaveSchema,
  trueNasSettingsSchema,
} from '@hubarr/shared';
import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from '../../http/zod';
import { guardServiceModule } from '../../plugins/access';
import { auditTarget } from '../../plugins/audit';

export const TRUENAS_OVERVIEW_KEY = 'truenas.overview';

export const trueNasRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  guardServiceModule(app);

  app.get(
    '/api/truenas',
    { config: { service: 'truenas' }, schema: { response: { 200: trueNasOverviewSchema } } },
    async (_request, reply) => {
      void reply.header('cache-control', 'no-store');
      return app.live.shared(TRUENAS_OVERVIEW_KEY, MIN_REFRESH_MS, () => app.truenas.overview());
    },
  );

  app.get(
    '/api/truenas/history',
    {
      config: { service: 'truenas' },
      schema: {
        querystring: trueNasHistoryQuerySchema,
        response: { 200: trueNasHistorySchema },
      },
    },
    async (request, reply) => {
      void reply.header('cache-control', 'no-store');
      return app.truenas.history(request.query.range);
    },
  );

  app.post(
    '/api/truenas/settings',
    {
      config: { service: 'truenas', permission: 'admin', audit: { action: 'settings.update' } },
      schema: { body: trueNasSettingsSaveSchema, response: { 200: trueNasSettingsSchema } },
    },
    async (request) => app.truenas.saveSettings(request.body),
  );

  for (const action of ['dismiss', 'restore'] as const) {
    app.post(
      `/api/truenas/alerts/:id/${action}`,
      {
        config: {
          service: 'truenas',
          permission: 'admin',
          audit: { action: `truenas.alert_${action}` },
        },
        schema: { params: trueNasAlertParamsSchema, response: { 200: trueNasAlertActionSchema } },
      },
      async (request) => {
        auditTarget(request, { id: request.params.id });
        await app.truenas.setAlertDismissed(request.params.id, action === 'dismiss');
        app.live.invalidate(TRUENAS_OVERVIEW_KEY);
        return { ok: true as const };
      },
    );
  }

  if (!app.truenas.zpoolClearEnabled) return;

  app.get(
    '/api/truenas/clear-api',
    {
      config: { service: 'truenas', permission: 'admin' },
      schema: { response: { 200: trueNasClearApiSchema } },
    },
    async (_request, reply) => {
      void reply.header('cache-control', 'no-store');
      return app.truenas.clearApi();
    },
  );

  app.post(
    '/api/truenas/clear-api',
    {
      config: { service: 'truenas', permission: 'admin', audit: { action: 'settings.update' } },
      schema: { body: trueNasClearApiSaveSchema, response: { 200: trueNasClearApiSchema } },
    },
    async (request) => {
      const saved = app.truenas.saveClearApi(request.body);
      app.live.invalidate(TRUENAS_OVERVIEW_KEY);
      return saved;
    },
  );

  app.post(
    '/api/truenas/clear-api/test',
    {
      config: { service: 'truenas', permission: 'admin', audit: false },
      schema: {
        body: trueNasClearApiTestRequestSchema,
        response: { 200: trueNasClearApiTestSchema },
      },
    },
    async (request) => app.truenas.testClearApi(request.body),
  );

  app.post(
    '/api/truenas/disks/:name/clear',
    {
      config: { service: 'truenas', permission: 'admin', audit: { action: 'truenas.disk_clear' } },
      schema: { params: trueNasDiskParamsSchema, response: { 200: trueNasDiskClearSchema } },
    },
    async (request) => {
      auditTarget(request, { id: request.params.name });
      await app.truenas.clearDiskErrors(request.params.name);
      app.live.invalidate(TRUENAS_OVERVIEW_KEY);
      return { ok: true as const };
    },
  );
};
