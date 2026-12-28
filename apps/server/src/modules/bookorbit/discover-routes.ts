// SPDX-License-Identifier: AGPL-3.0-or-later
// Découvrir de BookOrbit 3.14 (Vikunja #298), sous
// `/api/livres/bookorbit/decouvrir` : suggestions de livres absents de la
// bibliothèque, propres au compte et donc lues avec sa clé personnelle. Droit
// de lecture sur BookOrbit contrôlé par la garde de service.
//
// L'état n'est gardé une minute que si Discover est utilisable : un réglage
// corrigé dans BookOrbit se voit au prochain essai. Les listes ne sont pas
// gardées ici, BookOrbit garde lui-même les réponses des sites. Les
// couvertures passent par Hubarr, qui n'expose aucune adresse de BookOrbit.
//
// Actions (Vikunja #302) : enregistrer, masquer ou demander un livre, au nom
// du compte. Elles exigent l'écriture sur BookOrbit dans Hubarr et une clé
// personnelle en écriture ; demander un livre exige aussi la permission
// `book_request_access` de BookOrbit et l'option « Demandes de livres ».

import {
  bookorbitBookParamsSchema,
  bookorbitDiscoverCoverParamsSchema,
  bookorbitDiscoverHiddenQuerySchema,
  bookorbitDiscoverHiddenSchema,
  bookorbitDiscoverHideSchema,
  bookorbitDiscoverMuteChangeSchema,
  bookorbitDiscoverPageSchema,
  bookorbitDiscoverQuerySchema,
  bookorbitDiscoverRequestLookupSchema,
  bookorbitDiscoverRequestSchema,
  bookorbitDiscoverRequestStatesSchema,
  bookorbitDiscoverRequestedSchema,
  bookorbitDiscoverSaveSchema,
  bookorbitDiscoverStatusSchema,
  arrOkSchema,
  type BookorbitDiscoverStatus,
} from '@hubarr/shared';
import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { ApiError } from '../../http/errors';
import type { ZodTypeProvider } from '../../http/zod';
import { BookorbitRefusedError } from '../../integrations/bookorbit/requests';
import { guardServiceModule } from '../../plugins/access';
import { auditTarget } from '../../plugins/audit';
import { PersonalCache, personalKey } from '../books/personal';
import { orNotFound } from '../movies/common';
import { isBookorbitRequestsEnabled } from '../services/config';
import { personalBookorbitClient } from './personal';
import { sendImage } from './routes';

const BASE = '/api/livres/bookorbit';
const config = { service: 'bookorbit' as const };

/** Refus de BookOrbit reconnus, et leur message (`books.bookorbit.discover.error.*`). */
const REFUSALS: Record<string, string> = {
  API_KEY_READ_ONLY: 'key_read_only',
  SUBMIT_DESTINATION_REQUIRED: 'destination_required',
  SUBMIT_DEFAULT_LIBRARY_UNREACHABLE: 'destination_required',
};

/** Action de Découvrir, dont un refus de BookOrbit est traduit pour le navigateur. */
async function translated<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (caught) {
    if (!(caught instanceof BookorbitRefusedError)) throw caught;
    const { status, errorCode, message } = caught.refusal;
    const known =
      REFUSALS[errorCode ?? ''] ??
      (status === 403 && (message ?? '').startsWith('Missing permission')
        ? 'key_permission'
        : null);
    throw new ApiError(502, 'UPSTREAM_ERROR', {
      service: 'bookorbit',
      ...(known !== null
        ? { message: `books.bookorbit.discover.error.${known}` }
        : message === null
          ? {}
          : { message }),
      details: { status, ...(errorCode === null ? {} : { errorCode }) },
    });
  }
}

export interface BookorbitDiscoverRoutesOptions {
  now?: () => number;
}

export const bookorbitDiscoverRoutes: FastifyPluginAsync<BookorbitDiscoverRoutesOptions> = async (
  instance,
  options,
) => {
  guardServiceModule(instance);
  const app = instance.withTypeProvider<ZodTypeProvider>();
  const statuses = new PersonalCache<BookorbitDiscoverStatus>(options.now ?? Date.now);

  /** Compte connecté et sa clé personnelle, `null` s'il n'en a pas. */
  function accountOf(request: FastifyRequest): { userId: number; key: string | null } {
    if (request.user === null) throw new ApiError(401, 'UNAUTHENTICATED');
    const userId = request.user.id;
    return { userId, key: personalKey(app.db, 'bookorbit', userId) };
  }

  /** Client BookOrbit avec la clé du compte ; 409 sans clé. */
  function mine(request: FastifyRequest) {
    const { key } = accountOf(request);
    if (key === null) throw new ApiError(409, 'BOOKORBIT_KEY_MISSING', { service: 'bookorbit' });
    return personalBookorbitClient(instance, key);
  }

  app.get(
    `${BASE}/decouvrir/etat`,
    { config, schema: { response: { 200: bookorbitDiscoverStatusSchema } } },
    async (request): Promise<BookorbitDiscoverStatus> => {
      const { userId, key } = accountOf(request);
      if (key === null) {
        return {
          state: 'no_key',
          sources: [],
          forYou: false,
          book: false,
          canMark: false,
          canRequest: false,
        };
      }
      const status = await statuses.get(userId, key, 'status', () =>
        personalBookorbitClient(instance, key).discoverStatus(),
      );
      if (status.state !== 'ready') statuses.forget(userId);
      return { ...status, canRequest: status.canRequest && isBookorbitRequestsEnabled(app.db) };
    },
  );

  app.get(
    `${BASE}/decouvrir`,
    {
      config,
      schema: {
        querystring: bookorbitDiscoverQuerySchema,
        response: { 200: bookorbitDiscoverPageSchema },
      },
    },
    async (request) => mine(request).discover(request.query),
  );

  app.get(
    `${BASE}/decouvrir/couvertures/:source/:image`,
    { config, schema: { params: bookorbitDiscoverCoverParamsSchema } },
    async (request, reply) =>
      sendImage(reply, await mine(request).discoverCover(request.params), undefined),
  );

  app.get(
    `${BASE}/decouvrir/masques`,
    {
      config,
      schema: {
        querystring: bookorbitDiscoverHiddenQuerySchema,
        response: { 200: bookorbitDiscoverHiddenSchema },
      },
    },
    async (request) => mine(request).discoverHidden(request.query.offset),
  );

  app.post(
    `${BASE}/decouvrir/enregistrer`,
    {
      config: { ...config, audit: { action: 'bookorbit.discover_update', fields: ['saved'] } },
      schema: { body: bookorbitDiscoverSaveSchema, response: { 200: arrOkSchema } },
    },
    async (request) => {
      auditTarget(request, { label: request.body.work.title });
      await translated(() => mine(request).setDiscoverSaved(request.body));
      return { ok: true as const };
    },
  );

  app.post(
    `${BASE}/decouvrir/masquer`,
    {
      config: {
        ...config,
        audit: { action: 'bookorbit.discover_update', fields: ['hidden', 'reason'] },
      },
      schema: { body: bookorbitDiscoverHideSchema, response: { 200: arrOkSchema } },
    },
    async (request) => {
      auditTarget(request, { label: request.body.work.title });
      await translated(() => mine(request).setDiscoverHidden(request.body));
      return { ok: true as const };
    },
  );

  app.post(
    `${BASE}/decouvrir/ignorer`,
    {
      config: {
        ...config,
        audit: { action: 'bookorbit.discover_update', fields: ['kind', 'muted'] },
      },
      schema: { body: bookorbitDiscoverMuteChangeSchema, response: { 200: arrOkSchema } },
    },
    async (request) => {
      auditTarget(request, { label: request.body.name });
      await translated(() => mine(request).setDiscoverMuted(request.body));
      return { ok: true as const };
    },
  );

  /** Option « Demandes de livres » décochée (#576) : aucune demande depuis Hubarr. */
  const requestsOnly = async () => {
    if (!isBookorbitRequestsEnabled(app.db))
      throw new ApiError(404, 'NOT_FOUND', { service: 'bookorbit' });
  };

  // Lecture en `POST` : la liste des livres ne tiendrait pas dans l'adresse.
  app.post(
    `${BASE}/decouvrir/demandes/etat`,
    {
      config: { ...config, permission: 'read' as const, audit: false },
      preHandler: requestsOnly,
      schema: {
        body: bookorbitDiscoverRequestLookupSchema,
        response: { 200: bookorbitDiscoverRequestStatesSchema },
      },
    },
    async (request) => ({
      states: await translated(() => mine(request).discoverRequestStates(request.body.works)),
    }),
  );

  app.post(
    `${BASE}/decouvrir/demander`,
    {
      config: { ...config, audit: { action: 'bookorbit.request_create', fields: ['kind'] } },
      preHandler: requestsOnly,
      schema: {
        body: bookorbitDiscoverRequestSchema,
        response: { 200: bookorbitDiscoverRequestedSchema },
      },
    },
    async (request) => {
      auditTarget(request, { label: request.body.work.title });
      return translated(() => mine(request).requestBook(request.body));
    },
  );

  app.get(
    `${BASE}/:id/decouvrir`,
    {
      config,
      schema: { params: bookorbitBookParamsSchema, response: { 200: bookorbitDiscoverPageSchema } },
    },
    async (request) =>
      orNotFound(() => mine(request).discoverFromBook(request.params.id), 'bookorbit'),
  );
};
