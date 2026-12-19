// SPDX-License-Identifier: AGPL-3.0-or-later
// Critères des onglets Auteurs et Séries des bibliothèques de lecture de la
// famille Livres, communs à BookOrbit (#508) et à Audiobookshelf (#618) :
// recherche, tri et page, lus dans l'URL de la page et passés tels quels à
// l'API de Hubarr.

import { z } from 'zod';

/** Tris des listes d'auteurs et de séries : nom, nombre de livres, dernier ajout. */
export const BOOK_GROUP_SORTS = ['name', 'books', 'added'] as const;
export type BookGroupSort = (typeof BOOK_GROUP_SORTS)[number];

/** Dernière page demandable d'une liste d'auteurs ou de séries. */
export const BOOK_GROUPS_MAX_PAGE = 2000;

/** Critères d'une liste d'auteurs ou de séries (valeurs par défaut omises de l'URL). */
export const bookGroupsQuerySchema = z.object({
  q: z.string().trim().max(200).default(''),
  sort: z.enum(BOOK_GROUP_SORTS).default('name'),
  page: z.coerce.number().int().min(1).max(BOOK_GROUPS_MAX_PAGE).default(1),
});
export type BookGroupsQuery = z.infer<typeof bookGroupsQuerySchema>;
