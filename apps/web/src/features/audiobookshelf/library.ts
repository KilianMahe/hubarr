// SPDX-License-Identifier: AGPL-3.0-or-later
// Pages Audiobookshelf de la famille Livres (#618) : critères du parcours
// (onglet Livres) lus dans l'URL et écrits dedans (valeurs par défaut omises),
// paramètres de l'API, badge de l'état d'écoute, position dans un chapitre,
// liens des fiches. Ceux des onglets Auteurs et Séries sont dans
// `books/groups-criteria.ts`. Fonctions pures testées hors composant.

import {
  AUDIOBOOKSHELF_MAX_PAGE,
  AUDIOBOOKSHELF_SORTS,
  AUDIOBOOKSHELF_STATUS_FILTERS,
  audiobookshelfItemIdSchema,
  type AudiobookshelfBooksQuery,
  type AudiobookshelfListenStatus,
} from '@hubarr/shared';
import type { LocationQuery } from 'vue-router';

const first = (value: LocationQuery[string] | undefined): string => {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === 'string' ? raw : '';
};

function oneOf<T extends string>(values: readonly T[], value: string, fallback: T): T {
  return (values as readonly string[]).includes(value) ? (value as T) : fallback;
}

/** Critères de la page lus dans l'URL (valeur inconnue → défaut). */
export function audiobookshelfQueryOf(query: LocationQuery): AudiobookshelfBooksQuery {
  const page = Number.parseInt(first(query.page), 10);
  const library = audiobookshelfItemIdSchema.safeParse(first(query.library));
  return {
    q: first(query.q).trim().slice(0, 200),
    ...(library.success ? { library: library.data } : {}),
    status: oneOf(AUDIOBOOKSHELF_STATUS_FILTERS, first(query.status), 'all'),
    sort: oneOf(AUDIOBOOKSHELF_SORTS, first(query.sort), 'added'),
    page: Number.isInteger(page) && page > 0 ? Math.min(page, AUDIOBOOKSHELF_MAX_PAGE) : 1,
  };
}

/** Requête de l'URL et de l'API : seules les valeurs différentes du défaut y figurent. */
export function audiobookshelfRouteQuery(query: AudiobookshelfBooksQuery): Record<string, string> {
  return {
    ...(query.q === '' ? {} : { q: query.q }),
    ...(query.library === undefined ? {} : { library: query.library }),
    ...(query.status === 'all' ? {} : { status: query.status }),
    ...(query.sort === 'added' ? {} : { sort: query.sort }),
    ...(query.page > 1 ? { page: String(query.page) } : {}),
  };
}

export function audiobookshelfApiParams(query: AudiobookshelfBooksQuery): URLSearchParams {
  return new URLSearchParams(audiobookshelfRouteQuery(query));
}

/** Badge d'un état d'écoute (clé `books.audiobookshelf.status.*`) ; rien pour un livre pas commencé. */
export function listenStatusChip(
  status: AudiobookshelfListenStatus,
): { status: AudiobookshelfListenStatus; color: string } | null {
  if (status === 'in_progress') return { status, color: 'info' };
  if (status === 'finished') return { status, color: 'success' };
  return null;
}

/** Position dans un livre (« 1:02:03 », « 4:05 »). */
export function clockTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = String(total % 60).padStart(2, '0');
  return hours > 0
    ? `${String(hours)}:${String(minutes).padStart(2, '0')}:${rest}`
    : `${String(minutes)}:${rest}`;
}

export const audiobookshelfBookRoute = (id: string) => ({
  name: 'audiobookshelf-book',
  params: { id },
});
export const audiobookshelfSeriesRoute = (id: string) => ({
  name: 'audiobookshelf-serie',
  params: { id },
});
export const audiobookshelfAuthorRoute = (id: string) => ({
  name: 'audiobookshelf-author',
  params: { id },
});
