// SPDX-License-Identifier: AGPL-3.0-or-later
// Pages BookOrbit de la famille Livres (#508) : critères du parcours (onglet
// Livres) et des listes (onglets Auteurs et Séries) lus dans l'URL et écrits
// dedans (valeurs par défaut omises), paramètres de l'API,
// badge de l'état de lecture d'un livre, durée d'un livre audio, liens des
// fiches. Fonctions pures testées hors composant.

import {
  BOOKORBIT_GROUP_SORTS,
  BOOKORBIT_KIND_FILTERS,
  BOOKORBIT_MAX_PAGE,
  BOOKORBIT_SORTS,
  BOOKORBIT_STATUS_FILTERS,
  type BookorbitBooksQuery,
  type BookorbitGroupsQuery,
  type BookorbitReadStatus,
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
export function bookorbitQueryOf(query: LocationQuery): BookorbitBooksQuery {
  const page = Number.parseInt(first(query.page), 10);
  const library = Number.parseInt(first(query.library), 10);
  return {
    q: first(query.q).trim().slice(0, 200),
    ...(Number.isInteger(library) && library > 0 ? { library } : {}),
    kind: oneOf(BOOKORBIT_KIND_FILTERS, first(query.kind), 'all'),
    status: oneOf(BOOKORBIT_STATUS_FILTERS, first(query.status), 'all'),
    sort: oneOf(BOOKORBIT_SORTS, first(query.sort), 'added'),
    page: Number.isInteger(page) && page > 0 ? Math.min(page, BOOKORBIT_MAX_PAGE) : 1,
  };
}

/** Requête de l'URL et de l'API : seules les valeurs différentes du défaut y figurent. */
export function bookorbitRouteQuery(query: BookorbitBooksQuery): Record<string, string> {
  return {
    ...(query.q === '' ? {} : { q: query.q }),
    ...(query.library === undefined ? {} : { library: String(query.library) }),
    ...(query.kind === 'all' ? {} : { kind: query.kind }),
    ...(query.status === 'all' ? {} : { status: query.status }),
    ...(query.sort === 'added' ? {} : { sort: query.sort }),
    ...(query.page > 1 ? { page: String(query.page) } : {}),
  };
}

export function bookorbitApiParams(query: BookorbitBooksQuery): URLSearchParams {
  return new URLSearchParams(bookorbitRouteQuery(query));
}

/** Critères d'une liste d'auteurs ou de séries lus dans l'URL (valeur inconnue → défaut). */
export function groupsQueryOf(query: LocationQuery): BookorbitGroupsQuery {
  const page = Number.parseInt(first(query.page), 10);
  return {
    q: first(query.q).trim().slice(0, 200),
    sort: oneOf(BOOKORBIT_GROUP_SORTS, first(query.sort), 'name'),
    page: Number.isInteger(page) && page > 0 ? Math.min(page, BOOKORBIT_MAX_PAGE) : 1,
  };
}

/** Requête de l'URL et de l'API d'une liste : seules les valeurs différentes du défaut. */
export function groupsRouteQuery(query: BookorbitGroupsQuery): Record<string, string> {
  return {
    ...(query.q === '' ? {} : { q: query.q }),
    ...(query.sort === 'name' ? {} : { sort: query.sort }),
    ...(query.page > 1 ? { page: String(query.page) } : {}),
  };
}

export function groupsApiParams(query: BookorbitGroupsQuery): URLSearchParams {
  return new URLSearchParams(groupsRouteQuery(query));
}

/** Badge d'un état de lecture (clé i18n `books.bookorbit.status.*`, couleur du thème). */
export interface ReadStatusChip {
  status: BookorbitReadStatus;
  color: string;
}

const STATUS_COLORS: Partial<Record<BookorbitReadStatus, string>> = {
  reading: 'info',
  rereading: 'info',
  read: 'success',
  skimmed: 'success',
  want_to_read: 'neutral',
  on_hold: 'warning',
  abandoned: 'neutral',
};

/** Badge d'un livre ; rien pour un livre sans statut ou « non lu ». */
export function readStatusChip(status: BookorbitReadStatus | null): ReadStatusChip | null {
  if (status === null) return null;
  const color = STATUS_COLORS[status];
  return color === undefined ? null : { status, color };
}

/** Durée d'un livre audio (« 3 h 15 », « 42 min »), `null` sans durée. */
export function bookorbitDuration(seconds: number | null): string | null {
  if (seconds === null || seconds < 60) return null;
  const minutes = Math.round(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours > 0 ? `${String(hours)} h ${String(rest).padStart(2, '0')}` : `${String(rest)} min`;
}

export const bookorbitBookRoute = (id: number) => ({
  name: 'bookorbit-book',
  params: { id: String(id) },
});
export const bookorbitSeriesRoute = (id: number) => ({
  name: 'bookorbit-serie',
  params: { id: String(id) },
});
export const bookorbitAuthorRoute = (id: number) => ({
  name: 'bookorbit-author',
  params: { id: String(id) },
});
