// SPDX-License-Identifier: AGPL-3.0-or-later
// Langues automatiques de Plex (lot 17) :
// - `GET|POST /api/admin/settings/plex-languages` (admins) : réglages,
//   utilisateurs du serveur (exclusions) et dernières propagations ;
// - `GET|POST /api/profil/plex-languages` (tout compte) : activation pour le
//   compte connecté, s'il est relié à Plex.

import {
  plexLanguageProfileSaveSchema,
  plexLanguageProfileSchema,
  plexLanguageResponseSchema,
  plexLanguageSettingsSaveSchema,
} from '@hubarr/shared';
import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { ApiError } from '../../http/errors';
import type { ZodTypeProvider } from '../../http/zod';
import { guardAdminModule } from '../../plugins/access';
import { findUserById, type UserRow } from '../users/users';

const ADMIN_URL = '/api/admin/settings/plex-languages';
const PROFILE_URL = '/api/profil/plex-languages';

export const plexLanguageAdminRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  guardAdminModule(app);

  app.get(
    ADMIN_URL,
    { schema: { response: { 200: plexLanguageResponseSchema } } },
    async (_request, reply) => {
      void reply.header('cache-control', 'no-store');
      return app.plexLanguages.response();
    },
  );

  app.post(
    ADMIN_URL,
    {
      config: { audit: { action: 'settings.update' } },
      schema: {
        body: plexLanguageSettingsSaveSchema,
        response: { 200: plexLanguageResponseSchema },
      },
    },
    async (request) => {
      app.plexLanguages.save(request.body);
      return app.plexLanguages.response();
    },
  );
};

export const plexLanguageProfileRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();

  function currentUser(request: FastifyRequest): UserRow {
    const row = request.user === null ? undefined : findUserById(app.db, request.user.id);
    if (row === undefined) throw new ApiError(401, 'UNAUTHENTICATED');
    return row;
  }

  app.get(
    PROFILE_URL,
    { config: { access: 'user' }, schema: { response: { 200: plexLanguageProfileSchema } } },
    async (request, reply) => {
      void reply.header('cache-control', 'no-store');
      return app.plexLanguages.profile(currentUser(request));
    },
  );

  app.post(
    PROFILE_URL,
    {
      config: { access: 'user', audit: { action: 'profile.update' } },
      schema: {
        body: plexLanguageProfileSaveSchema,
        response: { 200: plexLanguageProfileSchema },
      },
    },
    async (request) => {
      const user = currentUser(request);
      if (!app.plexLanguages.profile(user).available) throw new ApiError(404, 'NOT_FOUND');
      return app.plexLanguages.saveProfile(user, request.body.enabled);
    },
  );
};
