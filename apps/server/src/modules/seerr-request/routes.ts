// SPDX-License-Identifier: AGPL-3.0-or-later
// Demandes Seerr depuis Découvrir (lot 7), niveau `request` sur Seerr :
//
//   GET  /api/decouverte/demande/:type/:id   état du titre, demandeur, quota
//   POST /api/decouverte/demande             demande (saisons d'une série)
//
// Administration (admins) : lien des comptes avec les utilisateurs Seerr.
//
//   GET  /api/admin/users/seerr              utilisateurs Seerr, lien de chaque compte

import {
  seerrLinksResponseSchema,
  seerrNewRequestResponseSchema,
  seerrNewRequestSchema,
  seerrRequestInfoSchema,
  tmdbMediaTypeSchema,
} from '@hubarr/shared';
import { asc } from 'drizzle-orm';
import type { FastifyInstance, FastifyPluginAsync, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { users } from '../../db/schema';
import { ApiError } from '../../http/errors';
import type { ZodTypeProvider } from '../../http/zod';
import { guardAdminModule } from '../../plugins/access';
import { findUserById, type UserRow } from '../users/users';
import { createRequest, linkedSeerrUser, requestInfo, seerrUsers } from './seerr-request';

const config = { service: 'seerr' as const, permission: 'request' as const };
const params = z.object({ type: tmdbMediaTypeSchema, id: z.coerce.number().int().positive() });

function accountOf(app: FastifyInstance, request: FastifyRequest): UserRow {
  const row = request.user === null ? undefined : findUserById(app.db, request.user.id);
  if (row === undefined) throw new ApiError(401, 'UNAUTHENTICATED');
  return row;
}

export const seerrRequestRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();

  app.get(
    '/api/decouverte/demande/:type/:id',
    { config, schema: { params, response: { 200: seerrRequestInfoSchema } } },
    async (request) =>
      requestInfo(instance, accountOf(instance, request), request.params.type, request.params.id),
  );

  app.post(
    '/api/decouverte/demande',
    {
      config: {
        ...config,
        audit: {
          action: 'seerr.request',
          fields: ['type', 'seasons'],
          target: (request) => ({ id: (request.body as { id?: number }).id ?? null }),
        },
      },
      schema: { body: seerrNewRequestSchema, response: { 200: seerrNewRequestResponseSchema } },
    },
    async (request) => createRequest(instance, accountOf(instance, request), request.body),
  );

  await instance.register(async (admin) => {
    guardAdminModule(admin);
    admin
      .withTypeProvider<ZodTypeProvider>()
      .get(
        '/api/admin/users/seerr',
        { config: { service: 'seerr' }, schema: { response: { 200: seerrLinksResponseSchema } } },
        async () => {
          const list = await seerrUsers(instance);
          const accounts = instance.db.select().from(users).orderBy(asc(users.id)).all();
          return {
            users: list.map(({ id, name, email }) => ({ id, name, email })),
            links: accounts.map((account) => {
              const { user, automatic } = linkedSeerrUser(account, list);
              return { accountId: account.id, seerrUserId: user?.id ?? null, automatic };
            }),
          };
        },
      );
  });
};
