// SPDX-License-Identifier: AGPL-3.0-or-later
// Suivi de lecture de Plex et d'Emby (lot 8.2) :
//   GET /api/<plex|emby>/progress/me          suivi du compte connecté (droit de lecture)
//   GET /api/<plex|emby>/progress             liste des utilisateurs (admin)
//   GET /api/<plex|emby>/progress/users/:id   suivi d'un utilisateur (admin)
//   GET /api/admin/users/emby          utilisateurs Emby proposés au lien d'un compte (admin)
// Une panne du serveur donne une réponse `available: false`, pas une erreur,
// comme les autres lectures des serveurs média.

import {
  WATCH_PROGRESS_SERVICES,
  embyUsersResponseSchema,
  myWatchProgressSchema,
  watchProgressOverviewSchema,
  watchProgressUserDetailSchema,
  watchProgressUserIdSchema,
} from '@hubarr/shared';
import { z } from 'zod';
import type { FastifyPluginAsync } from 'fastify';
import { ApiError } from '../../http/errors';
import type { ZodTypeProvider } from '../../http/zod';
import { guardAdminModule } from '../../plugins/access';
import { findUserById } from '../users/users';
import { embyUserList, myProgress, sharedOverview, userDetail } from './progress';

export const watchProgressRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();

  for (const service of WATCH_PROGRESS_SERVICES) {
    app.get(
      `/api/${service}/progress/me`,
      { config: { service }, schema: { response: { 200: myWatchProgressSchema } } },
      async (request) => {
        const user = request.user === null ? undefined : findUserById(app.db, request.user.id);
        if (user === undefined) throw new ApiError(401, 'UNAUTHENTICATED');
        return myProgress(instance, service, user);
      },
    );
    app.get(
      `/api/${service}/progress`,
      {
        config: { service, permission: 'admin' },
        schema: { response: { 200: watchProgressOverviewSchema } },
      },
      async () => sharedOverview(instance, service),
    );
    app.get(
      `/api/${service}/progress/users/:id`,
      {
        config: { service, permission: 'admin' },
        schema: {
          params: z.object({ id: watchProgressUserIdSchema }),
          response: { 200: watchProgressUserDetailSchema },
        },
      },
      async (request) => {
        const detail = await userDetail(instance, service, request.params.id);
        if (detail === null) throw new ApiError(404, 'NOT_FOUND', { service });
        return detail;
      },
    );
  }

  await instance.register(async (admin) => {
    guardAdminModule(admin);
    admin
      .withTypeProvider<ZodTypeProvider>()
      .get(
        '/api/admin/users/emby',
        { config: { service: 'emby' }, schema: { response: { 200: embyUsersResponseSchema } } },
        async () => {
          const list = await embyUserList(instance);
          if (list === null) throw new ApiError(502, 'SERVICE_UNREACHABLE', { service: 'emby' });
          return { users: list };
        },
      );
  });
};
