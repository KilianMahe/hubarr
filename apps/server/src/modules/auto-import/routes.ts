// SPDX-License-Identifier: AGPL-3.0-or-later
// Import automatique (lot 12), réservé aux admins, tout dans Paramètres ›
// Tâches planifiées (carte de la tâche `arr_auto_import`) :
// - `GET /api/admin/settings/tasks/arr_auto_import/instances` : instances Radarr/Sonarr/Lidarr,
//   et Chaptarr (slug `chaptarr`, lot 36d) ;
// - `POST …/instances/save` : inclure ou retirer une instance ;
// - `GET …/instances/:service/:slug` : aperçu, ce qui serait importé et pourquoi, sans effet ;
// - `POST …/instances/:service/:slug/run` : passage immédiat (incluse ou non), rendu une fois terminé.

import {
  autoImportInstanceParamsSchema,
  autoImportInstanceSaveSchema,
  autoImportInstancesSchema,
  autoImportPreviewSchema,
  autoImportRunResponseSchema,
  type AutoImportInstanceParams,
} from '@hubarr/shared';
import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { ApiError } from '../../http/errors';
import type { ZodTypeProvider } from '../../http/zod';
import { guardAdminModule } from '../../plugins/access';
import { auditTarget } from '../../plugins/audit';

const BASE = '/api/admin/settings/tasks/arr_auto_import/instances';

export const autoImportRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  guardAdminModule(app);

  /** Instance active visée (404 sinon), notée comme cible au journal d'activité. */
  const instanceOf = (request: FastifyRequest, { service, slug }: AutoImportInstanceParams) => {
    const target = app.autoImport.target(service, slug);
    if (target === null) throw new ApiError(404, 'NOT_FOUND', { service });
    const name = target.row?.name ?? 'Chaptarr';
    auditTarget(request, { id: slug, label: name, service, instance: name });
    return target;
  };

  app.get(BASE, { schema: { response: { 200: autoImportInstancesSchema } } }, async (_r, reply) => {
    void reply.header('cache-control', 'no-store');
    return { instances: app.autoImport.instances() };
  });

  app.post(
    `${BASE}/save`,
    {
      config: { audit: { action: 'settings.update', fields: ['enabled'] } },
      schema: { body: autoImportInstanceSaveSchema, response: { 200: autoImportInstancesSchema } },
    },
    async (request) => {
      app.autoImport.setEnabled(instanceOf(request, request.body), request.body.enabled);
      return { instances: app.autoImport.instances() };
    },
  );

  app.get(
    `${BASE}/:service/:slug`,
    {
      schema: {
        params: autoImportInstanceParamsSchema,
        response: { 200: autoImportPreviewSchema },
      },
    },
    async (request, reply) => {
      void reply.header('cache-control', 'no-store');
      return { items: await app.autoImport.preview(instanceOf(request, request.params)) };
    },
  );

  app.post(
    `${BASE}/:service/:slug/run`,
    {
      config: { audit: { action: 'auto_import.run' } },
      schema: {
        params: autoImportInstanceParamsSchema,
        response: { 200: autoImportRunResponseSchema },
      },
    },
    async (request) => app.autoImport.run(instanceOf(request, request.params)),
  );
};
