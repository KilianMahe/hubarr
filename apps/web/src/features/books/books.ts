// SPDX-License-Identifier: AGPL-3.0-or-later
// Logique de la page Livres (lot 36), sans Vue : critères de la bibliothèque
// lus et écrits dans l'URL, état d'un livre (couleur et libellé), état d'une
// série (#500), durée d'un livre audio, libellé de la puce « Dans BookOrbit »
// (#528).

import {
  BOOK_FILTERS,
  BOOK_MEDIA_FILTERS,
  BOOK_SORTS,
  defaultBookOrder,
  type Book,
  type BookFilter,
  type BookMediaFilter,
  type BookSeries,
  type BookSort,
  type BookorbitMatch,
} from '@hubarr/shared';
import type { LocationQuery } from 'vue-router';

export interface BooksRouteQuery {
  search: string;
  filter: BookFilter;
  media: BookMediaFilter;
  sort: BookSort;
  page: number;
}

const first = (value: LocationQuery[string] | undefined): string =>
  (Array.isArray(value) ? value[0] : value) ?? '';

function oneOf<T extends string>(values: readonly T[], value: string, fallback: T): T {
  return (values as readonly string[]).includes(value) ? (value as T) : fallback;
}

/** Critères de la page lus dans l'URL (valeur inconnue → défaut). */
export function booksQueryOf(query: LocationQuery): BooksRouteQuery {
  const page = Number.parseInt(first(query.page), 10);
  return {
    search: first(query.search).trim(),
    filter: oneOf(BOOK_FILTERS, first(query.filter), 'all'),
    media: oneOf(BOOK_MEDIA_FILTERS, first(query.media), 'all'),
    sort: oneOf(BOOK_SORTS, first(query.sort), 'title'),
    page: Number.isFinite(page) && page > 0 ? page : 1,
  };
}

/** Requête de l'URL : seules les valeurs différentes du défaut y figurent. */
export function booksRouteQuery(query: BooksRouteQuery): Record<string, string> {
  return {
    ...(query.search === '' ? {} : { search: query.search }),
    ...(query.filter === 'all' ? {} : { filter: query.filter }),
    ...(query.media === 'all' ? {} : { media: query.media }),
    ...(query.sort === 'title' ? {} : { sort: query.sort }),
    ...(query.page > 1 ? { page: String(query.page) } : {}),
  };
}

/** Paramètres de l'API (ordre par défaut du tri). */
export function booksApiParams(query: BooksRouteQuery): URLSearchParams {
  return new URLSearchParams({
    search: query.search,
    filter: query.filter,
    media: query.media,
    sort: query.sort,
    order: defaultBookOrder(query.sort),
    page: String(query.page),
  });
}

export type BookState = 'downloaded' | 'missing' | 'downloading' | 'unmonitored' | 'upcoming';

/** Couleur de thème de chaque état (point d'état des cartes et des lignes). */
export const BOOK_STATE_COLORS: Record<BookState, string> = {
  downloaded: 'success',
  missing: 'error',
  downloading: 'info',
  unmonitored: 'muted',
  upcoming: 'secondary',
};

/** État d'un livre ; `now` : date du jour (ms) pour les sorties à venir. */
export function bookState(book: Book, now: number): BookState {
  if (book.bookFileCount > 0) return 'downloaded';
  if (book.grabbed) return 'downloading';
  const release = book.releaseDate === null ? Number.NaN : Date.parse(book.releaseDate);
  if (!Number.isNaN(release) && release > now) return 'upcoming';
  return book.monitored ? 'missing' : 'unmonitored';
}

/**
 * État d'une série : complète quand tous ses livres de la bibliothèque ont un
 * fichier (vert), incomplète sinon (rouge) ; libellé repris de la fiche auteur.
 */
export function seriesStatus(series: Pick<BookSeries, 'bookCount' | 'bookFileCount'>): {
  complete: boolean;
  color: 'success' | 'error';
  labelKey: 'books.author.complete' | 'books.author.incomplete';
} {
  const complete = series.bookCount > 0 && series.bookFileCount >= series.bookCount;
  return {
    complete,
    color: complete ? 'success' : 'error',
    labelKey: complete ? 'books.author.complete' : 'books.author.incomplete',
  };
}

/** Durée lisible d'un livre audio (`9 h 05`, `45 min`), `null` si inconnue. */
export function formatBookDuration(minutes: number): string | null {
  if (minutes <= 0) return null;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours > 0 ? `${hours} h ${String(rest).padStart(2, '0')}` : `${rest} min`;
}

/** Année d'une date ISO, `null` sans date. */
export function yearOf(date: string | null): string | null {
  return date === null || date.length < 4 ? null : date.slice(0, 4);
}

/**
 * Libellé de la puce « Dans BookOrbit » (#528) : « lu » (statut posé ou fin
 * atteinte), sinon l'avancement entamé, arrondi à l'unité inférieure (99,6 %
 * n'est pas encore « lu »).
 */
export function bookorbitChip(match: Pick<BookorbitMatch, 'progress' | 'readStatus'>): {
  key: 'books.book.bookorbit.label' | 'books.book.bookorbit.progress' | 'books.book.bookorbit.read';
  progress?: number;
} {
  const progress = match.progress === null ? 0 : Math.floor(match.progress);
  if (progress >= 100 || match.readStatus === 'read' || match.readStatus === 'skimmed')
    return { key: 'books.book.bookorbit.read' };
  if (progress > 0) return { key: 'books.book.bookorbit.progress', progress };
  return { key: 'books.book.bookorbit.label' };
}
