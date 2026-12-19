// SPDX-License-Identifier: AGPL-3.0-or-later
// Pages Audiobookshelf de la famille Livres (#618), sous
// `/api/livres/audiobookshelf` (chemin des pages) : bibliothèques et leurs
// chiffres, parcours filtré et paginé (onglet Livres), rayons de l'onglet
// Écoute, listes des onglets Auteurs et Séries, fiches d'un livre, d'une
// série et d'un auteur. Lecture seule ; droit de lecture sur Audiobookshelf
// contrôlé par la garde de service.
//
// Audiobookshelf ne sait ni chercher dans une liste paginée ni écarter les
// ebooks : Hubarr lit toute la bibliothèque (`AudiobookshelfClient.catalog`)
// et filtre, trie et découpe lui-même (`integrations/audiobookshelf/library.ts`).
// Ces lectures, communes à tous les comptes qui lisent le service (données de
// l'utilisateur de la clé), sont gardées une minute et partagées entre les
// requêtes simultanées ; les fiches sont lues à chaque demande. Les
// couvertures et portraits passent par le module Audiobookshelf
// (`/api/audiobookshelf/items/:id/cover`, `/api/audiobookshelf/authors/:id/image`).

import {
  audiobookshelfAuthorSchema,
  audiobookshelfAuthorsPageSchema,
  audiobookshelfBookDetailSchema,
  audiobookshelfBooksPageSchema,
  audiobookshelfBooksQuerySchema,
  audiobookshelfItemParamsSchema,
  audiobookshelfLibrariesSchema,
  audiobookshelfSeriesPageSchema,
  audiobookshelfSeriesSchema,
  audiobookshelfShelvesSchema,
  bookGroupsQuerySchema,
  type AudiobookshelfShelves,
} from '@hubarr/shared';
import type { FastifyPluginAsync } from 'fastify';
import { ApiError } from '../../http/errors';
import type { ZodTypeProvider } from '../../http/zod';
import {
  filterAuthors,
  filterBooks,
  filterSeries,
  librarySummaries,
  type AudiobookshelfCatalog,
} from '../../integrations/audiobookshelf/library';
import { guardServiceModule } from '../../plugins/access';
import { SharedTtlStore } from '../books/library-store';
import { orNotFound } from '../movies/common';
import { audiobookshelfClient } from '../services/clients';

const BASE = '/api/livres/audiobookshelf';
const config = { service: 'audiobookshelf' as const };

export interface AudiobookshelfLibraryRoutesOptions {
  now?: () => number;
}

export const audiobookshelfLibraryRoutes: FastifyPluginAsync<
  AudiobookshelfLibraryRoutesOptions
> = async (instance, options) => {
  guardServiceModule(instance);
  const app = instance.withTypeProvider<ZodTypeProvider>();
  const now = options.now ?? Date.now;
  const client = () => audiobookshelfClient(instance);
  const catalog = new SharedTtlStore<AudiobookshelfCatalog>(() => client().catalog(), now);
  const shelves = new SharedTtlStore<AudiobookshelfShelves>(() => client().shelves(), now);
  const authors = new SharedTtlStore(async () => client().authors(await catalog.get()), now);
  const series = new SharedTtlStore(() => client().seriesList(), now);

  app.get(
    BASE,
    {
      config,
      schema: {
        querystring: audiobookshelfBooksQuerySchema,
        response: { 200: audiobookshelfBooksPageSchema },
      },
    },
    async (request) => filterBooks(await catalog.get(), request.query),
  );

  app.get(
    `${BASE}/bibliotheques`,
    { config, schema: { response: { 200: audiobookshelfLibrariesSchema } } },
    async () => ({ libraries: librarySummaries(await catalog.get()) }),
  );

  app.get(
    `${BASE}/ecoute`,
    { config, schema: { response: { 200: audiobookshelfShelvesSchema } } },
    async () => shelves.get(),
  );

  app.get(
    `${BASE}/auteurs`,
    {
      config,
      schema: {
        querystring: bookGroupsQuerySchema,
        response: { 200: audiobookshelfAuthorsPageSchema },
      },
    },
    async (request) => filterAuthors(await authors.get(), request.query),
  );

  app.get(
    `${BASE}/series`,
    {
      config,
      schema: {
        querystring: bookGroupsQuerySchema,
        response: { 200: audiobookshelfSeriesPageSchema },
      },
    },
    async (request) => filterSeries(await series.get(), request.query),
  );

  app.get(
    `${BASE}/:id`,
    {
      config,
      schema: {
        params: audiobookshelfItemParamsSchema,
        response: { 200: audiobookshelfBookDetailSchema },
      },
    },
    async (request) => {
      const book = await orNotFound(() => client().book(request.params.id), 'audiobookshelf');
      if (book === null) throw new ApiError(404, 'NOT_FOUND', { service: 'audiobookshelf' });
      return book;
    },
  );

  app.get(
    `${BASE}/series/:id`,
    {
      config,
      schema: {
        params: audiobookshelfItemParamsSchema,
        response: { 200: audiobookshelfSeriesSchema },
      },
    },
    async (request) => orNotFound(() => client().series(request.params.id), 'audiobookshelf'),
  );

  app.get(
    `${BASE}/auteurs/:id`,
    {
      config,
      schema: {
        params: audiobookshelfItemParamsSchema,
        response: { 200: audiobookshelfAuthorSchema },
      },
    },
    async (request) => orNotFound(() => client().author(request.params.id), 'audiobookshelf'),
  );
};
