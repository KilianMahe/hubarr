// SPDX-License-Identifier: AGPL-3.0-or-later
// « Vu » de l'utilisateur connecté (lot 30) :
//   GET /api/watched   titres vus, toutes sources reliées confondues
// Route personnelle : chaque source est filtrée selon les droits du compte
// (voir `watched.ts`). Sans source reliée : `linked: false`, listes vides.

import { watchedSchema } from '@hubarr/shared';
import type { FastifyPluginAsync } from 'fastify';
import { ApiError } from '../../http/errors';
import type { ZodTypeProvider } from '../../http/zod';
import { findUserById } from '../users/users';
import { watchedFor } from './watched';

export const watchedRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();

  app.get(
    '/api/watched',
    { config: { access: 'user' }, schema: { response: { 200: watchedSchema } } },
    async (request) => {
      const user = request.user === null ? undefined : findUserById(app.db, request.user.id);
      if (user === undefined) throw new ApiError(401, 'UNAUTHENTICATED');
      return watchedFor(instance, user, request.access);
    },
  );
};
