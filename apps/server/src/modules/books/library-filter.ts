// SPDX-License-Identifier: AGPL-3.0-or-later
// Filtre, tri, pagination et statistiques de la bibliothèque de livres de
// Chaptarr (page Livres, lot 36) : livres et livres audio dans une seule
// liste, filtrable par type de média. Fonctions pures, testées seules.

import type { Book, BookLibraryQuery, BookLibraryStats } from '@hubarr/shared';

/** Texte comparable : minuscules, sans accents. */
function fold(value: string): string {
  return value.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Livre suivi sans fichier. */
export function isMissing(book: Book): boolean {
  return book.monitored && book.bookFileCount === 0;
}

function matches(book: Book, query: BookLibraryQuery): boolean {
  if (query.media !== 'all' && book.mediaType !== query.media) return false;
  if (query.search !== '') {
    const needle = fold(query.search);
    const haystack = [
      book.title,
      book.authorName ?? '',
      book.seriesTitle ?? '',
      book.narrator ?? '',
      ...book.genres,
    ];
    if (!haystack.some((value) => fold(value).includes(needle))) return false;
  }
  switch (query.filter) {
    case 'monitored':
      return book.monitored;
    case 'unmonitored':
      return !book.monitored;
    case 'missing':
      return isMissing(book);
    case 'downloaded':
      return book.bookFileCount > 0;
    default:
      return true;
  }
}

function compare(a: Book, b: Book, query: BookLibraryQuery): number {
  const byTitle = fold(a.title).localeCompare(fold(b.title));
  let result: number;
  switch (query.sort) {
    case 'author':
      result = fold(a.authorName ?? '').localeCompare(fold(b.authorName ?? ''));
      break;
    case 'added':
      result = (a.added ?? '').localeCompare(b.added ?? '');
      break;
    case 'release':
      result = (a.releaseDate ?? '').localeCompare(b.releaseDate ?? '');
      break;
    case 'size':
      result = a.sizeOnDisk - b.sizeOnDisk;
      break;
    default:
      result = byTitle;
  }
  if (result === 0 && query.sort !== 'title') return byTitle;
  return query.order === 'asc' ? result : -result;
}

export function bookStats(books: readonly Book[]): BookLibraryStats {
  return {
    books: books.length,
    ebooks: books.filter((book) => book.mediaType === 'ebook').length,
    audiobooks: books.filter((book) => book.mediaType === 'audiobook').length,
    monitored: books.filter((book) => book.monitored).length,
    downloaded: books.filter((book) => book.bookFileCount > 0).length,
    sizeOnDisk: books.reduce((sum, book) => sum + book.sizeOnDisk, 0),
  };
}

export interface BookLibraryPage {
  items: Book[];
  total: number;
  libraryTotal: number;
  page: number;
  perPage: number;
}

/** Page demandée de la bibliothèque filtrée et triée (page ramenée dans les bornes). */
export function applyBookLibraryFilter(
  books: readonly Book[],
  query: BookLibraryQuery,
): BookLibraryPage {
  const filtered = books
    .filter((book) => matches(book, query))
    .sort((a, b) => compare(a, b, query));
  const pages = Math.max(1, Math.ceil(filtered.length / query.perPage));
  const page = Math.min(query.page, pages);
  const start = (page - 1) * query.perPage;
  return {
    items: filtered.slice(start, start + query.perPage),
    total: filtered.length,
    libraryTotal: books.length,
    page,
    perPage: query.perPage,
  };
}
