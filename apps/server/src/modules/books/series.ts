// SPDX-License-Identifier: AGPL-3.0-or-later
// Séries de Chaptarr (#500) reliées à la bibliothèque. Chaptarr, comme
// Readarr, ne liste les séries que par auteur : `collectBookSeries` interroge
// chaque auteur (quelques appels à la fois) et dédoublonne. Une `SeriesResource`
// ne porte pas les livres de la bibliothèque eux-mêmes, seulement des liens
// (`links` : id local du livre et position). Les livres sont pris dans la
// bibliothèque en mémoire (`library-store.ts`) ; sans liens, repli sur les
// livres décrits par la série (`books`, identifiant fournisseur), du même type
// de média que la série. Fonctions pures, testées sans instance.
//
// La couverture d'une série est celle de son premier livre qui en a une,
// servie par le proxy des livres : aucune image propre aux séries n'est
// proxifiée.

import {
  isBookMediaType,
  type Book,
  type BookMediaType,
  type BookSeries,
  type BookSeriesEntry,
} from '@hubarr/shared';
import type { ChaptarrSeriesResource } from '../../integrations/chaptarr/types';

/** Appels simultanés à Chaptarr pour lire les séries de tous les auteurs. */
export const SERIES_FETCH_CONCURRENCY = 4;

/**
 * Séries de tous les auteurs, dédoublonnées par id (une série partagée par
 * deux auteurs n'apparaît qu'une fois). Un échec sur un auteur fait échouer
 * l'ensemble : jamais de liste partielle présentée comme complète.
 */
export async function collectBookSeries(
  authorIds: readonly number[],
  fetchAuthorSeries: (authorId: number) => Promise<ChaptarrSeriesResource[]>,
  concurrency = SERIES_FETCH_CONCURRENCY,
): Promise<ChaptarrSeriesResource[]> {
  const byId = new Map<number, ChaptarrSeriesResource>();
  const queue = [...new Set(authorIds)].filter((id) => id > 0);
  const worker = async (): Promise<void> => {
    for (let authorId = queue.shift(); authorId !== undefined; authorId = queue.shift()) {
      for (const series of await fetchAuthorSeries(authorId)) {
        const id = series.id ?? 0;
        if (id > 0 && !byId.has(id)) byId.set(id, series);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, concurrency) }, worker));
  return [...byId.values()];
}

const text = (value: string | null | undefined): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
const count = (value: number | null | undefined): number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.round(value) : 0;
const mediaTypeOf = (value: unknown): BookMediaType | null =>
  typeof value === 'string' && isBookMediaType(value.toLowerCase())
    ? (value.toLowerCase() as BookMediaType)
    : null;

/** Position numérique d'une position textuelle (« 2.5 » → 2.5, « 1-3 » → 1), sinon `null`. */
function numericPosition(position: string | null): number | null {
  const match = position === null ? null : /\d+(?:[.,]\d+)?/.exec(position);
  return match === null ? null : Number(match[0].replace(',', '.'));
}

interface Candidate {
  book: Book;
  position: string | null;
  order: number | null;
}

/** Ordre de la série, livres sans position en dernier, puis par titre. */
function compareCandidates(a: Candidate, b: Candidate): number {
  if (a.order !== b.order) {
    if (a.order === null) return 1;
    if (b.order === null) return -1;
    return a.order - b.order;
  }
  return a.book.title.localeCompare(b.book.title);
}

/** Livres de la bibliothèque appartenant à la série, dans l'ordre de la série. */
export function seriesEntries(
  raw: ChaptarrSeriesResource,
  books: readonly Book[],
): BookSeriesEntry[] {
  const byId = new Map(books.map((book) => [book.id, book]));
  const seen = new Set<number>();
  const candidates: Candidate[] = [];
  const push = (book: Book | undefined, position: string | null, order: number | null) => {
    if (book === undefined || seen.has(book.id)) return;
    seen.add(book.id);
    candidates.push({ book, position, order });
  };

  for (const link of raw.links ?? []) {
    const position =
      text(link.position) ??
      (typeof link.seriesPosition === 'number' && link.seriesPosition > 0
        ? String(link.seriesPosition)
        : null);
    const order =
      typeof link.positionOrder === 'number' && Number.isFinite(link.positionOrder)
        ? link.positionOrder
        : numericPosition(position);
    push(byId.get(link.bookId ?? 0), position, order);
  }

  // Repli sans liens : livres décrits par la série, retrouvés par leur
  // identifiant fournisseur (une ligne par format : celle du format de la série).
  if (candidates.length === 0) {
    const mediaType = mediaTypeOf(raw.mediaType);
    for (const entry of raw.books ?? []) {
      const foreignBookId = text(entry.foreignBookId);
      if (foreignBookId === null) continue;
      const position = text(entry.position);
      for (const book of books) {
        if (book.foreignBookId !== foreignBookId) continue;
        if (mediaType !== null && book.mediaType !== mediaType) continue;
        push(book, position, numericPosition(position));
      }
    }
  }

  return candidates.sort(compareCandidates).map(({ book, position }) => ({ position, book }));
}

/** Série normalisée, à partir de ses livres de la bibliothèque (`seriesEntries`). */
export function normalizeSeries(
  raw: ChaptarrSeriesResource,
  entries: readonly BookSeriesEntry[],
): BookSeries {
  const covered = entries.find((entry) => entry.book.cover !== null);
  return {
    id: raw.id ?? 0,
    title: text(raw.title) ?? '',
    description: text(raw.description),
    mediaType: mediaTypeOf(raw.mediaType),
    foreignSeriesId: text(raw.foreignSeriesId),
    bookCount: entries.length,
    bookFileCount: entries.filter((entry) => entry.book.bookFileCount > 0).length,
    workCount: count(raw.primaryWorkCount) || count(raw.workCount),
    cover:
      covered?.book.cover == null ? null : { bookId: covered.book.id, file: covered.book.cover },
  };
}
