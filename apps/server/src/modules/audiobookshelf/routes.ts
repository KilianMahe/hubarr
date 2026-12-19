// SPDX-License-Identifier: AGPL-3.0-or-later
// Module Audiobookshelf (#616) : couverture d'un livre proxifiée par Hubarr
// (aucune URL Audiobookshelf dans le navigateur), et lectures des widgets de
// l'accueil (#617) : « Livres audio récents », « Écoute en cours » et tuile
// des Indicateurs. Droit de lecture sur Audiobookshelf contrôlé par la garde
// de service. Ces données sont celles de l'utilisateur de la clé de
// l'administration, les mêmes pour tous les comptes Hubarr qui peuvent lire le
// service : chaque lecture est gardée une minute (une nouvelle clé ou URL est
// donc suivie en une minute au plus) et partagée entre les requêtes simultanées.
// Portrait d'un auteur proxifié pour les pages de la famille Livres (#618).
// « Mon Audiobookshelf » (#619), avec la clé personnelle du compte : voir
// `personal-routes.ts`, sous la même garde de service.

import {
  audiobookshelfAuthorImageQuerySchema,
  audiobookshelfCoverQuerySchema,
  audiobookshelfItemParamsSchema,
  audiobookshelfListeningSchema,
  audiobookshelfRecentSchema,
  audiobookshelfStatsSchema,
  type AudiobookshelfBook,
  type AudiobookshelfStats,
} from '@hubarr/shared';
import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from '../../http/zod';
import { guardServiceModule } from '../../plugins/access';
import { SharedTtlStore } from '../books/library-store';
import { audiobookshelfClient } from '../services/clients';
import { sendImage } from './images';
import { audiobookshelfPersonalRoutes } from './personal-routes';

const BASE = '/api/audiobookshelf';
const config = { service: 'audiobookshelf' as const };

export interface AudiobookshelfRoutesOptions {
  now?: () => number;
}

export const audiobookshelfRoutes: FastifyPluginAsync<AudiobookshelfRoutesOptions> = async (
  instance,
  options,
) => {
  guardServiceModule(instance);
  const app = instance.withTypeProvider<ZodTypeProvider>();
  const now = options.now ?? Date.now;
  const client = () => audiobookshelfClient(instance);
  const recent = new SharedTtlStore<AudiobookshelfBook[]>(() => client().recent(), now);
  const listening = new SharedTtlStore<AudiobookshelfBook[]>(() => client().listening(), now);
  const stats = new SharedTtlStore<AudiobookshelfStats>(() => client().stats(), now);
  await instance.register(audiobookshelfPersonalRoutes, { now });

  app.get(
    `${BASE}/recent`,
    { config, schema: { response: { 200: audiobookshelfRecentSchema } } },
    async () => ({ books: await recent.get() }),
  );

  app.get(
    `${BASE}/listening`,
    { config, schema: { response: { 200: audiobookshelfListeningSchema } } },
    async () => ({ books: await listening.get() }),
  );

  app.get(
    `${BASE}/stats`,
    { config, schema: { response: { 200: audiobookshelfStatsSchema } } },
    async () => stats.get(),
  );

  app.get(
    `${BASE}/items/:id/cover`,
    {
      config,
      schema: {
        params: audiobookshelfItemParamsSchema,
        querystring: audiobookshelfCoverQuerySchema,
      },
    },
    async (request, reply) =>
      sendImage(
        reply,
        await audiobookshelfClient(instance).cover(request.params.id, request.query.t),
        request.query.t,
      ),
  );

  app.get(
    `${BASE}/authors/:id/image`,
    {
      config,
      schema: {
        params: audiobookshelfItemParamsSchema,
        querystring: audiobookshelfAuthorImageQuerySchema,
      },
    },
    async (request, reply) =>
      sendImage(
        reply,
        await audiobookshelfClient(instance).authorImage(request.params.id, request.query.t),
        request.query.t,
      ),
  );
};
