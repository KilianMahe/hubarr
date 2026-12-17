// SPDX-License-Identifier: AGPL-3.0-or-later
// Éléments suivis pour leurs imports (#458), ouverts à tous les comptes, chacun
// limité aux instances qu'il peut lire :
//   GET  /api/profil/suivis               suivis du compte (Profil › Notifications)
//   GET  /api/profil/suivis/etat          état d'un élément (`kind`, `slug`, `itemId`)
//   POST /api/profil/suivis/add           « Me notifier des sorties »
//   POST /api/profil/suivis/remove        « Ne plus me notifier »
//   POST /api/profil/suivis/:id/delete    retrait depuis la liste du Profil
// Le droit de lecture sur l'instance est vérifié ici, et de nouveau à chaque envoi.

import {
  IMPORT_FOLLOW_SERVICE,
  importFollowCreateSchema,
  importFollowQuerySchema,
  importFollowRefSchema,
  importFollowStateSchema,
  importFollowsResponseSchema,
  type ImportFollowRef,
  type ImportFollowState,
} from '@hubarr/shared';
import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { ApiError } from '../../http/errors';
import type { ZodTypeProvider } from '../../http/zod';
import { reach } from '../notifications/reach';
import {
  FollowError,
  addFollow,
  followSource,
  isFollowing,
  listFollows,
  removeFollow,
  removeFollowById,
} from './follows';
import { listImportSources } from './sources';
import { followRecipients } from './watcher';

const BASE = '/api/profil/suivis';
const idParams = z.object({ id: z.coerce.number().int().positive() });
const config = { access: 'user' as const, audit: false as const };

export const mediaImportRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();

  const userId = (request: FastifyRequest): number => {
    if (request.user === null) throw new ApiError(401, 'UNAUTHENTICATED');
    return request.user.id;
  };

  /** Élément d'une instance active que le compte peut lire ; sinon 403 ou 404. */
  const checked = (request: FastifyRequest, ref: ImportFollowRef): ImportFollowRef => {
    const service = IMPORT_FOLLOW_SERVICE[ref.kind];
    const normalized = { ...ref, slug: service === 'chaptarr' ? null : ref.slug };
    if (service !== 'chaptarr' && normalized.slug === null) {
      throw new ApiError(400, 'VALIDATION', { message: 'profile.follows.error.instance' });
    }
    if (!request.access.can(service, normalized.slug, 'read')) {
      throw new ApiError(403, 'FORBIDDEN');
    }
    const source = followSource(normalized);
    if (!listImportSources(app.db, request.access).some((item) => item.id === source)) {
      throw new ApiError(404, 'NOT_FOUND', { message: 'profile.follows.error.instance' });
    }
    return normalized;
  };

  const state = (request: FastifyRequest, ref: ImportFollowRef): ImportFollowState => {
    const id = userId(request);
    const source = { service: IMPORT_FOLLOW_SERVICE[ref.kind], slug: ref.slug };
    return {
      following: isFollowing(app.db, id, ref),
      recipients: reach(followRecipients(app.db, id, source)),
    };
  };

  const list = (request: FastifyRequest) => ({ follows: listFollows(app.db, userId(request)) });

  app.get(
    BASE,
    { config, schema: { response: { 200: importFollowsResponseSchema } } },
    async (request, reply) => {
      void reply.header('cache-control', 'no-store');
      return list(request);
    },
  );

  app.get(
    `${BASE}/etat`,
    {
      config,
      schema: { querystring: importFollowQuerySchema, response: { 200: importFollowStateSchema } },
    },
    async (request, reply) => {
      void reply.header('cache-control', 'no-store');
      const { kind, slug, itemId } = request.query;
      return state(request, checked(request, { kind, slug: slug ?? null, itemId }));
    },
  );

  app.post(
    `${BASE}/add`,
    {
      config,
      schema: { body: importFollowCreateSchema, response: { 200: importFollowStateSchema } },
    },
    async (request) => {
      const ref = checked(request, request.body);
      try {
        addFollow(app.db, userId(request), { ...request.body, slug: ref.slug });
      } catch (error) {
        if (error instanceof FollowError) {
          throw new ApiError(400, 'VALIDATION', {
            message: `profile.follows.error.${error.reason}`,
          });
        }
        throw error;
      }
      return state(request, ref);
    },
  );

  app.post(
    `${BASE}/remove`,
    { config, schema: { body: importFollowRefSchema, response: { 200: importFollowStateSchema } } },
    async (request) => {
      // Pas de contrôle de l'instance : un compte peut toujours retirer son suivi.
      const service = IMPORT_FOLLOW_SERVICE[request.body.kind];
      const ref = { ...request.body, slug: service === 'chaptarr' ? null : request.body.slug };
      removeFollow(app.db, userId(request), ref);
      return state(request, ref);
    },
  );

  app.post(
    `${BASE}/:id/delete`,
    { config, schema: { params: idParams, response: { 200: importFollowsResponseSchema } } },
    async (request) => {
      if (!removeFollowById(app.db, userId(request), request.params.id)) {
        throw new ApiError(404, 'NOT_FOUND', { message: 'profile.follows.error.not_found' });
      }
      return list(request);
    },
  );
};
