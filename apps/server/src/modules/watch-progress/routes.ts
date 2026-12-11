// SPDX-License-Identifier: AGPL-3.0-or-later
// Suivi de lecture de Plex, d'Emby (lot 8.2) et de Jellyfin (lot 28) :
//   GET /api/<plex|emby|jellyfin>/progress/me          suivi du compte connecté (niveau `personal`)
//   GET /api/<…>/progress/users       liste légère des utilisateurs (écriture, #418)
//   GET /api/<…>/progress/users/:id   suivi d'un utilisateur (écriture, #418)
//   GET /api/admin/users/<emby|jellyfin>  utilisateurs proposés au lien d'un compte (admin)
// Une panne du serveur donne une réponse `available: false`, pas une erreur,
// comme les autres lectures des serveurs média.

import {
  WATCH_PROGRESS_SERVICES,
  mediaServerUsersResponseSchema,
  myWatchProgressSchema,
  watchProgressUserDetailSchema,
  watchProgressUserIdSchema,
  watchProgressUsersSchema,
} from '@hubarr/shared';
import { z } from 'zod';
import type { FastifyPluginAsync } from 'fastify';
import { ApiError } from '../../http/errors';
import type { ZodTypeProvider } from '../../http/zod';
import { guardAdminModule } from '../../plugins/access';
import { findUserById } from '../users/users';
import { mediaServerUserList, myProgress, sharedUsers, userDetail } from './progress';

export const watchProgressRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();

  for (const service of WATCH_PROGRESS_SERVICES) {
    app.get(
      `/api/${service}/progress/me`,
      {
        config: { service, permission: 'personal' },
        schema: { response: { 200: myWatchProgressSchema } },
      },
      async (request) => {
        const user = request.user === null ? undefined : findUserById(app.db, request.user.id);
        if (user === undefined) throw new ApiError(401, 'UNAUTHENTICATED');
        return myProgress(instance, service, user);
      },
    );
    app.get(
      `/api/${service}/progress/users`,
      {
        config: { service, permission: 'write' },
        schema: { response: { 200: watchProgressUsersSchema } },
      },
      async () => sharedUsers(instance, service),
    );
    app.get(
      `/api/${service}/progress/users/:id`,
      {
        config: { service, permission: 'write' },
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
    for (const service of ['emby', 'jellyfin'] as const) {
      admin.withTypeProvider<ZodTypeProvider>().get(
        `/api/admin/users/${service}`,
        {
          config: { service },
          schema: { response: { 200: mediaServerUsersResponseSchema } },
        },
        async () => {
          const list = await mediaServerUserList(instance, service);
          if (list === null) throw new ApiError(502, 'SERVICE_UNREACHABLE', { service });
          return { users: list };
        },
      );
    }
  });
};
