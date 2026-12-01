// SPDX-License-Identifier: AGPL-3.0-or-later
// Journal d'activité (lot 11) :
// - `GET /api/admin/audit` (admins) : entrées filtrées (compte, rôle, action,
//   service, résultat, période, texte) et paginées (curseur `before`), avec
//   les comptes et services présents pour les filtres ;
// - `GET /api/admin/audit/export` (admins) : la même sélection en CSV ;
// - `GET|POST /api/admin/audit/settings` (admins) : rétention ;
// - `GET /api/profil/activite` (tout compte) : ses dernières actions.

import {
  PROFILE_AUDIT_LIMIT,
  auditFilterSchema,
  auditQuerySchema,
  auditResponseSchema,
  auditSettingsResponseSchema,
  auditSettingsSchema,
  profileAuditResponseSchema,
} from '@hubarr/shared';
import type { FastifyPluginAsync } from 'fastify';
import { ApiError } from '../../http/errors';
import type { ZodTypeProvider } from '../../http/zod';
import { guardAdminModule } from '../../plugins/access';

export const auditAdminRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  guardAdminModule(app);

  app.get(
    '/api/admin/audit',
    { schema: { querystring: auditQuerySchema, response: { 200: auditResponseSchema } } },
    async (request, reply) => {
      void reply.header('cache-control', 'no-store');
      const { before, limit, ...filter } = request.query;
      return {
        ...app.audit.page(filter, before, limit),
        actors: app.audit.actors(),
        services: app.audit.services(),
      };
    },
  );

  app.get(
    '/api/admin/audit/export',
    { schema: { querystring: auditFilterSchema } },
    async (request, reply) => {
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      return reply
        .header('content-type', 'text/csv; charset=utf-8')
        .header('content-disposition', `attachment; filename="hubarr-activity-${stamp}.csv"`)
        .header('cache-control', 'no-store')
        .send(app.audit.csv(request.query));
    },
  );

  app.get(
    '/api/admin/audit/settings',
    { schema: { response: { 200: auditSettingsResponseSchema } } },
    async (_request, reply) => {
      void reply.header('cache-control', 'no-store');
      return { settings: app.audit.settings() };
    },
  );

  app.post(
    '/api/admin/audit/settings',
    {
      config: { audit: { action: 'settings.update', fields: ['retentionDays'] } },
      schema: { body: auditSettingsSchema, response: { 200: auditSettingsResponseSchema } },
    },
    async (request) => ({ settings: app.audit.saveSettings(request.body) }),
  );
};

export const auditProfileRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();

  app.get(
    '/api/profil/activite',
    { config: { access: 'user' }, schema: { response: { 200: profileAuditResponseSchema } } },
    async (request, reply) => {
      if (request.user === null) throw new ApiError(401, 'UNAUTHENTICATED');
      void reply.header('cache-control', 'no-store');
      return { entries: app.audit.recentOf(request.user.id, PROFILE_AUDIT_LIMIT) };
    },
  );
};
