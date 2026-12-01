// SPDX-License-Identifier: AGPL-3.0-or-later
// Instances Radarr/Sonarr (`AdminInstancesController`), réservées aux admins.
// Chaque mutation renvoie la liste à jour des instances du type concerné et
// invalide l'état de santé (la sonde suivante utilise la nouvelle URL).

import {
  instanceCreateRequestSchema,
  instanceListResponseSchema,
  instanceMenuRequestSchema,
  instanceTestResponseSchema,
  instanceTypeSchema,
  instanceUpdateRequestSchema,
  type InstanceListResponse,
  type InstanceType,
} from '@hubarr/shared';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { ApiError } from '../../http/errors';
import type { ZodTypeProvider } from '../../http/zod';
import { guardAdminModule } from '../../plugins/access';
import { auditDetails, auditTarget } from '../../plugins/audit';
import { diagnose } from '../services/diagnose';
import {
  InstanceError,
  apiKeyOf,
  createInstance,
  deleteInstance,
  findInstanceById,
  listInstances,
  setDefaultInstance,
  setInstanceEnabled,
  instanceInMenu,
  setInstanceInMenu,
  toPublicInstance,
  updateInstance,
  type InstanceRow,
} from './instances';

const idParams = z.object({ id: z.coerce.number().int().positive() });
const typeParams = z.object({ type: instanceTypeSchema });

/** Saisie refusée → 400 `VALIDATION`, clé i18n `admin.instances.error.<raison>`. */
export function instanceErrorToApi(error: InstanceError): ApiError {
  return new ApiError(400, 'VALIDATION', {
    details: [
      {
        path: error.field,
        code: error.reason,
        message: `admin.instances.error.${error.reason}`,
        ...(error.detail === undefined ? {} : { reason: error.detail }),
      },
    ],
  });
}

export const instanceRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  guardAdminModule(app);

  const list = (type: InstanceType): InstanceListResponse => ({
    type,
    instances: listInstances(app.db, type).map((row) =>
      toPublicInstance(row, instanceInMenu(app.db, row)),
    ),
  });
  const find = (id: number): InstanceRow => {
    const row = findInstanceById(app.db, id);
    if (row === null)
      throw new ApiError(404, 'NOT_FOUND', { message: 'admin.instances.flash.not_found' });
    return row;
  };
  const guard = async <T>(action: () => Promise<T>): Promise<T> => {
    try {
      return await action();
    } catch (error) {
      if (error instanceof InstanceError) throw instanceErrorToApi(error);
      throw error;
    }
  };
  const afterMutation = () => {
    app.serviceHealth.invalidate();
  };
  const listResponse = { response: { 200: instanceListResponseSchema } };

  app.post(
    '/api/admin/instances/:type/add',
    {
      config: { audit: { action: 'service.create' } },
      schema: { params: typeParams, body: instanceCreateRequestSchema, ...listResponse },
    },
    async (request) => {
      const { type } = request.params;
      const row = await guard(() =>
        createInstance(app.db, type, request.body, { resolve: app.upstream.resolve }),
      );
      auditTarget(request, { id: row.id, label: row.name });
      afterMutation();
      return list(type);
    },
  );

  app.post(
    '/api/admin/instances/:id/edit',
    {
      config: { audit: { action: 'service.update', fields: ['name'] } },
      schema: { params: idParams, body: instanceUpdateRequestSchema, ...listResponse },
    },
    async (request) => {
      const row = find(request.params.id);
      auditTarget(request, { label: row.name });
      auditDetails(request, { type: row.type });
      await guard(() =>
        updateInstance(app.db, row, request.body, { resolve: app.upstream.resolve }),
      );
      afterMutation();
      return list(row.type as InstanceType);
    },
  );

  app.post(
    '/api/admin/instances/:id/delete',
    {
      config: { audit: { action: 'service.delete' } },
      schema: { params: idParams, ...listResponse },
    },
    async (request) => {
      const row = find(request.params.id);
      auditTarget(request, { label: row.name });
      auditDetails(request, { type: row.type });
      app.db.transaction((tx) => {
        deleteInstance(tx, row);
      });
      afterMutation();
      return list(row.type as InstanceType);
    },
  );

  app.post(
    '/api/admin/instances/:id/set-default',
    {
      config: { audit: { action: 'service.update' } },
      schema: { params: idParams, ...listResponse },
    },
    async (request) => {
      const row = find(request.params.id);
      auditTarget(request, { label: row.name });
      auditDetails(request, { type: row.type });
      app.db.transaction((tx) => {
        setDefaultInstance(tx, row);
      });
      afterMutation();
      return list(row.type as InstanceType);
    },
  );

  app.post(
    '/api/admin/instances/:id/toggle-enabled',
    {
      config: { audit: { action: 'service.update' } },
      schema: { params: idParams, ...listResponse },
    },
    async (request) => {
      const row = find(request.params.id);
      auditTarget(request, { label: row.name });
      auditDetails(request, { type: row.type });
      setInstanceEnabled(app.db, row, !row.enabled);
      afterMutation();
      return list(row.type as InstanceType);
    },
  );

  // Affichage dans le menu latéral, par instance (remplace le réglage du service).
  app.post(
    '/api/admin/instances/:id/menu',
    {
      config: { audit: { action: 'service.update' } },
      schema: { params: idParams, body: instanceMenuRequestSchema, ...listResponse },
    },
    async (request) => {
      const row = find(request.params.id);
      auditTarget(request, { label: row.name });
      auditDetails(request, { type: row.type });
      setInstanceInMenu(app.db, row, request.body.visible);
      afterMutation();
      return list(row.type as InstanceType);
    },
  );

  app.post(
    '/api/admin/instances/:id/test',
    {
      config: { audit: false },
      schema: { params: idParams, response: { 200: instanceTestResponseSchema } },
    },
    async (request, reply) => {
      const row = find(request.params.id);
      auditTarget(request, { label: row.name });
      auditDetails(request, { type: row.type });
      const type = row.type as InstanceType;
      // Sonde de **cette** instance, avec ses valeurs enregistrées.
      const result = await diagnose(
        app.db,
        type,
        { url: row.url, apiKey: apiKeyOf(row) ?? '' },
        app.upstream,
        row.slug,
      );
      void reply.header('cache-control', 'no-store');
      return result;
    },
  );
};
