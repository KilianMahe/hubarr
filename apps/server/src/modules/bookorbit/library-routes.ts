// SPDX-License-Identifier: AGPL-3.0-or-later
// Pages BookOrbit de la famille Livres (#508), sous `/api/livres/bookorbit`
// (chemin des pages) : bibliothèques et leurs chiffres, parcours paginé et
// filtré (onglet Livres), rayons de l'onglet Lecture (en cours, à lire, suite
// d'une série), listes des onglets Auteurs et Séries, fiches d'un livre, d'une
// série et d'un auteur. Droit de lecture sur BookOrbit contrôlé par la garde
// de service ; une clé BookOrbit en lecture seule suffit (le parcours passe
// par des `POST` que BookOrbit autorise à une telle clé).
//
// Les bibliothèques, les rayons et les séries filtrées par type (#626), communs
// à tous les comptes qui lisent le service, sont gardés une minute comme les
// widgets de l'accueil ; le parcours et les fiches sont lus à chaque demande. Les couvertures passent
// par la miniature proxifiée du module BookOrbit (`/api/bookorbit/books/:id/thumbnail`),
// les portraits par `/api/bookorbit/authors/:id/thumbnail`.

import {
  bookorbitAuthorSchema,
  bookorbitAuthorsPageSchema,
  bookorbitBookDetailSchema,
  bookorbitBookParamsSchema,
  bookorbitBooksPageSchema,
  bookorbitBooksQuerySchema,
  bookGroupsQuerySchema,
  bookorbitLibrariesSchema,
  bookorbitSeriesPageSchema,
  bookorbitSeriesQuerySchema,
  bookorbitSeriesSchema,
  bookorbitShelvesSchema,
  type BookorbitBookKind,
  type BookorbitLibrary,
  type BookorbitShelves,
} from '@hubarr/shared';
import type { FastifyPluginAsync } from 'fastify';
import { kindSeriesPage, type BookorbitKindSeries } from '../../integrations/bookorbit/series-kind';
import type { ZodTypeProvider } from '../../http/zod';
import { guardServiceModule } from '../../plugins/access';
import { SharedTtlStore } from '../books/library-store';
import { orNotFound } from '../movies/common';
import { bookorbitClient } from '../services/clients';

const BASE = '/api/livres/bookorbit';
const config = { service: 'bookorbit' as const };

export interface BookorbitLibraryRoutesOptions {
  now?: () => number;
}

export const bookorbitLibraryRoutes: FastifyPluginAsync<BookorbitLibraryRoutesOptions> = async (
  instance,
  options,
) => {
  guardServiceModule(instance);
  const app = instance.withTypeProvider<ZodTypeProvider>();
  const now = options.now ?? Date.now;
  const client = () => bookorbitClient(instance);
  const libraries = new SharedTtlStore<BookorbitLibrary[]>(() => client().libraries(), now);
  const shelves = new SharedTtlStore<BookorbitShelves>(() => client().shelves(), now);
  // Séries regroupées par type (#626) : lecture de tous les livres du type,
  // gardée une minute pour que recherche, tris et pages ne la refassent pas.
  const kindStore = (kind: BookorbitBookKind) =>
    new SharedTtlStore<BookorbitKindSeries[]>(() => client().seriesOfKind(kind), now);
  const seriesByKind = { ebook: kindStore('ebook'), audiobook: kindStore('audiobook') };

  app.get(
    BASE,
    {
      config,
      schema: {
        querystring: bookorbitBooksQuerySchema,
        response: { 200: bookorbitBooksPageSchema },
      },
    },
    async (request) => client().books(request.query),
  );

  app.get(
    `${BASE}/bibliotheques`,
    { config, schema: { response: { 200: bookorbitLibrariesSchema } } },
    async () => ({ libraries: await libraries.get() }),
  );

  app.get(
    `${BASE}/lecture`,
    { config, schema: { response: { 200: bookorbitShelvesSchema } } },
    async () => shelves.get(),
  );

  app.get(
    `${BASE}/auteurs`,
    {
      config,
      schema: {
        querystring: bookGroupsQuerySchema,
        response: { 200: bookorbitAuthorsPageSchema },
      },
    },
    async (request) => client().authors(request.query),
  );

  app.get(
    `${BASE}/series`,
    {
      config,
      schema: {
        querystring: bookorbitSeriesQuerySchema,
        response: { 200: bookorbitSeriesPageSchema },
      },
    },
    async (request) => {
      const { kind, ...query } = request.query;
      if (kind === 'all') return client().seriesList(query);
      return kindSeriesPage(await seriesByKind[kind].get(), query);
    },
  );

  app.get(
    `${BASE}/:id`,
    {
      config,
      schema: { params: bookorbitBookParamsSchema, response: { 200: bookorbitBookDetailSchema } },
    },
    async (request) => orNotFound(() => client().book(request.params.id), 'bookorbit'),
  );

  app.get(
    `${BASE}/series/:id`,
    {
      config,
      schema: { params: bookorbitBookParamsSchema, response: { 200: bookorbitSeriesSchema } },
    },
    async (request) => orNotFound(() => client().series(request.params.id), 'bookorbit'),
  );

  app.get(
    `${BASE}/auteurs/:id`,
    {
      config,
      schema: { params: bookorbitBookParamsSchema, response: { 200: bookorbitAuthorSchema } },
    },
    async (request) => orNotFound(() => client().author(request.params.id), 'bookorbit'),
  );
};
