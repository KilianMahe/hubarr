// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Audible (#459), ouverte à tout compte qui a accès au service : chacun ne
// voit et ne modifie que ses propres suivis.
//   GET  /api/audible                 suivis du compte, tomes, historique
//   GET  /api/audible/recherche       recherche (texte, ASIN ou lien collé)
//   POST /api/audible/add             suivre une série ou un livre
//   POST /api/audible/:id/delete      ne plus suivre
//   POST /api/audible/:id/check       vérifier un suivi maintenant
//   POST /api/audible/check           vérifier tous les suivis du compte
//   GET  /api/audible/images/:file    couverture (proxy du CDN)
//   GET  /api/audible/chaptarr/livres/:id   livre de Chaptarr sur Audible (#461)
//   GET  /api/audible/chaptarr/auteurs/:id  séries d'un auteur de Chaptarr (#461)
// Suivre est personnel : le droit de lecture sur Audible suffit
// (`permission: 'read'`), CSRF compris sur les mutations. Les routes
// `chaptarr/…` exigent en plus la lecture de Chaptarr.

import {
  AUDIBLE_IMAGE_FILE,
  audibleAuthorMatchResponseSchema,
  audibleBookMatchResponseSchema,
  audibleFollowCreateSchema,
  audibleMatchQuerySchema,
  audibleFollowsResponseSchema,
  audibleSearchQuerySchema,
  audibleSearchResponseSchema,
  hasAccess,
  type AudibleFollowsResponse,
  type Book,
} from '@hubarr/shared';
import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { ApiError } from '../../http/errors';
import type { ZodTypeProvider } from '../../http/zod';
import { assertServiceAccess, guardServiceModule } from '../../plugins/access';
import { listDevices } from '../notifications/web-push';
import { isServiceConfigured } from '../services/config';
import { readAudibleSettings } from './settings';

export const AUDIBLE_BASE = '/api/audible';
const read = { service: 'audible' as const, permission: 'read' as const };
const mutation = { ...read, audit: false as const };
const idParams = z.object({ id: z.coerce.number().int().positive() });
const imageParams = z.object({ file: z.string().regex(AUDIBLE_IMAGE_FILE) });

export const audibleRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  guardServiceModule(app);

  const userId = (request: FastifyRequest): number => {
    if (request.user === null) throw new ApiError(401, 'UNAUTHENTICATED');
    return request.user.id;
  };

  /** Livres de Chaptarr, si le compte peut le lire ; `null` sinon (ou injoignable). */
  const chaptarrLibrary = async (request: FastifyRequest): Promise<Book[] | null> => {
    if (
      !isServiceConfigured(app.db, 'chaptarr') ||
      !hasAccess(request.user, 'chaptarr', null, 'read')
    ) {
      return null;
    }
    try {
      return (await app.cache.books.get()).books;
    } catch (error) {
      request.log.warn({ err: error }, 'audible : bibliothèque Chaptarr illisible');
      return null;
    }
  };

  /** Bibliothèque de Chaptarr pour une route `chaptarr/…` : configuré et lisible, sinon refus. */
  const chaptarrRequired = async (request: FastifyRequest) => {
    if (!isServiceConfigured(app.db, 'chaptarr')) {
      throw new ApiError(409, 'SERVICE_NOT_CONFIGURED', { service: 'chaptarr' });
    }
    assertServiceAccess(request, 'chaptarr', null);
    return app.cache.books.get();
  };

  const snapshot = async (request: FastifyRequest): Promise<AudibleFollowsResponse> => {
    const id = userId(request);
    const library = await chaptarrLibrary(request);
    return {
      follows: app.audible.follows(id, library),
      market: readAudibleSettings(app.db).market,
      chaptarr: library !== null,
      devices: listDevices(app.db, id).length,
      checking: app.audible.checking,
    };
  };

  app.get(
    AUDIBLE_BASE,
    { config: read, schema: { response: { 200: audibleFollowsResponseSchema } } },
    async (request, reply) => {
      void reply.header('cache-control', 'no-store');
      return snapshot(request);
    },
  );

  app.get(
    `${AUDIBLE_BASE}/recherche`,
    {
      config: read,
      schema: {
        querystring: audibleSearchQuerySchema,
        response: { 200: audibleSearchResponseSchema },
      },
    },
    async (request, reply) => {
      void reply.header('cache-control', 'no-store');
      const market = request.query.market ?? readAudibleSettings(app.db).market;
      return {
        market,
        items: await app.audible.search(userId(request), request.query.q, market),
      };
    },
  );

  app.post(
    `${AUDIBLE_BASE}/add`,
    {
      config: mutation,
      schema: { body: audibleFollowCreateSchema, response: { 200: audibleFollowsResponseSchema } },
    },
    async (request) => {
      await app.audible.add(userId(request), request.body);
      return snapshot(request);
    },
  );

  app.post(
    `${AUDIBLE_BASE}/check`,
    { config: mutation, schema: { response: { 200: audibleFollowsResponseSchema } } },
    async (request) => {
      await app.audible.checkUser(userId(request));
      return snapshot(request);
    },
  );

  app.post(
    `${AUDIBLE_BASE}/:id/delete`,
    {
      config: mutation,
      schema: { params: idParams, response: { 200: audibleFollowsResponseSchema } },
    },
    async (request) => {
      if (!app.audible.remove(userId(request), request.params.id)) {
        throw new ApiError(404, 'NOT_FOUND', { message: 'audible.error.follow_not_found' });
      }
      return snapshot(request);
    },
  );

  app.post(
    `${AUDIBLE_BASE}/:id/check`,
    {
      config: mutation,
      schema: { params: idParams, response: { 200: audibleFollowsResponseSchema } },
    },
    async (request) => {
      await app.audible.checkUser(userId(request), request.params.id);
      return snapshot(request);
    },
  );

  app.get(
    `${AUDIBLE_BASE}/chaptarr/livres/:id`,
    {
      config: read,
      schema: {
        params: idParams,
        querystring: audibleMatchQuerySchema,
        response: { 200: audibleBookMatchResponseSchema },
      },
    },
    async (request, reply) => {
      const { books } = await chaptarrRequired(request);
      const book = books.find((item) => item.id === request.params.id);
      if (book === undefined) throw new ApiError(404, 'NOT_FOUND', { service: 'chaptarr' });
      void reply.header('cache-control', 'no-store');
      const market = request.query.market ?? readAudibleSettings(app.db).market;
      return app.audible.matchBook(userId(request), book, market);
    },
  );

  app.get(
    `${AUDIBLE_BASE}/chaptarr/auteurs/:id`,
    {
      config: read,
      schema: {
        params: idParams,
        querystring: audibleMatchQuerySchema,
        response: { 200: audibleAuthorMatchResponseSchema },
      },
    },
    async (request, reply) => {
      const { authors } = await chaptarrRequired(request);
      const author = authors.find((item) => item.id === request.params.id);
      if (author === undefined) throw new ApiError(404, 'NOT_FOUND', { service: 'chaptarr' });
      void reply.header('cache-control', 'no-store');
      const market = request.query.market ?? readAudibleSettings(app.db).market;
      return app.audible.matchAuthor(userId(request), author.name, market);
    },
  );

  app.get(
    `${AUDIBLE_BASE}/images/:file`,
    { config: read, schema: { params: imageParams } },
    async (request, reply) => {
      const image = await app.audible.image(request.params.file);
      if (image === null) throw new ApiError(404, 'NOT_FOUND', { service: 'audible' });
      return reply
        .type(image.contentType)
        .header('cache-control', 'private, max-age=86400')
        .send(Buffer.from(image.body));
    },
  );
};
