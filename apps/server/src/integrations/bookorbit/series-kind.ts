// SPDX-License-Identifier: AGPL-3.0-or-later
// Liste des séries BookOrbit par type de livre (#626). `GET /series` ne
// filtre pas par format : Hubarr lit donc tous les livres du type qui
// appartiennent à une série (`POST /books/query`, pages de
// `BOOKORBIT_SERIES_SCAN_SIZE`), les regroupe par série (un livre compte dans
// chacune de ses séries, `seriesMemberships`), puis applique la recherche, le
// tri et la page comme BookOrbit : recherche dans le nom de la série et les
// auteurs, sans accents ni casse ; nom en dernier départage. Les livres lus et
// en cours suivent les statuts « read » et « reading », comme les chiffres de
// `GET /series`.

import {
  BOOKORBIT_PAGE_SIZE,
  type BookGroupsQuery,
  type BookorbitBookKind,
  type BookorbitSeriesPage,
  type BookorbitSeriesSummary,
} from '@hubarr/shared';
import { integer, kindRule, readStatusOf, type Rule } from './library';
import { invalid, isRecord, normalizeBookCard, num, text } from './normalize';

/** Livres par requête de lecture (maximum accepté par BookOrbit). */
export const BOOKORBIT_SERIES_SCAN_SIZE = 200;
/** Garde-fou : au plus 40 000 livres d'un type lus pour une liste. */
export const BOOKORBIT_SERIES_SCAN_MAX_PAGES = 200;

/** Série d'une liste filtrée, avec la date de son dernier ajout (tri). */
export interface BookorbitKindSeries extends BookorbitSeriesSummary {
  lastAddedAt: string | null;
}

/** Corps `BookQuery` d'une page de livres du type, présents et rangés dans une série. */
export function seriesScanQueryOf(kind: BookorbitBookKind, page: number): Record<string, unknown> {
  const rules: Rule[] = [
    { type: 'rule', field: 'fileAvailability', operator: 'isPresent' },
    kindRule(kind),
    { type: 'rule', field: 'series', operator: 'isNotEmpty' },
  ];
  return {
    filter: { type: 'group', join: 'AND', rules },
    // Ordre stable d'une page à l'autre.
    sort: [{ field: 'addedAt', dir: 'asc' }],
    pagination: { page, size: BOOKORBIT_SERIES_SCAN_SIZE },
  };
}

/** Page de la lecture (`{ items, total }`) : cartes brutes, regroupées ensuite. */
export function seriesScanPage(raw: unknown, path: string): { items: unknown[]; total: number } {
  if (!isRecord(raw) || !Array.isArray(raw.items)) throw invalid(path);
  return { items: raw.items, total: Math.max(0, integer(raw.total) ?? 0) };
}

interface Membership {
  id: number;
  name: string;
  /** Rang dans la série (« 2.5 » → 2,5), `null` s'il n'est pas numérique. */
  index: number | null;
}

const rank = (value: unknown): number | null => {
  const n = num(value);
  if (n !== null) return n;
  const parsed = Number.parseFloat(text(value) ?? '');
  return Number.isFinite(parsed) ? parsed : null;
};

/** Séries d'une carte : `seriesMemberships`, sinon la série principale. */
function membershipsOf(raw: Record<string, unknown>): Membership[] {
  const entries = Array.isArray(raw.seriesMemberships)
    ? raw.seriesMemberships.filter(isRecord).map((entry) => ({
        id: integer(entry.seriesId),
        name: text(entry.seriesName),
        index: rank(entry.seriesIndex),
      }))
    : [{ id: integer(raw.seriesId), name: text(raw.seriesName), index: rank(raw.seriesIndex) }];
  const seen = new Set<number>();
  return entries.flatMap(({ id, name, index }) => {
    if (id === null || name === null || seen.has(id)) return [];
    seen.add(id);
    return [{ id, name, index }];
  });
}

interface Accumulator {
  row: BookorbitKindSeries;
  books: Set<number>;
  authors: Set<string>;
  /** Couverture retenue : livre à couverture du plus petit rang (aucune : icône de repli). */
  cover: { id: number; index: number } | null;
}

/** Séries des cartes lues, chiffres restreints à ces livres (doublons ignorés). */
export function aggregateSeries(cards: readonly unknown[]): BookorbitKindSeries[] {
  const series = new Map<number, Accumulator>();
  for (const raw of cards) {
    const book = normalizeBookCard(raw);
    if (book === null || !isRecord(raw)) continue;
    const status = readStatusOf(raw.readStatus);
    for (const membership of membershipsOf(raw)) {
      let entry = series.get(membership.id);
      if (entry === undefined) {
        entry = {
          row: {
            id: membership.id,
            name: membership.name,
            authors: [],
            books: 0,
            readCount: 0,
            readingCount: 0,
            coverBookId: null,
            lastAddedAt: null,
          },
          books: new Set(),
          authors: new Set(),
          cover: null,
        };
        series.set(membership.id, entry);
      }
      if (entry.books.has(book.id)) continue;
      entry.books.add(book.id);
      const { row } = entry;
      row.books += 1;
      if (status === 'read') row.readCount += 1;
      if (status === 'reading') row.readingCount += 1;
      for (const author of book.authors) entry.authors.add(author);
      if (book.addedAt !== null && (row.lastAddedAt === null || book.addedAt > row.lastAddedAt)) {
        row.lastAddedAt = book.addedAt;
      }
      const index = membership.index ?? Number.POSITIVE_INFINITY;
      if (book.hasCover && (entry.cover === null || index < entry.cover.index)) {
        entry.cover = { id: book.id, index };
      }
    }
  }
  return [...series.values()].map(({ row, authors, cover }) => ({
    ...row,
    authors: [...authors],
    coverBookId: cover?.id ?? null,
  }));
}

/** Texte comparable : sans accents ni casse. */
const folded = (value: string): string =>
  value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('en');

const byName = (a: BookorbitKindSeries, b: BookorbitKindSeries): number =>
  a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || a.id - b.id;

const ORDERS: Record<
  BookGroupsQuery['sort'],
  (a: BookorbitKindSeries, b: BookorbitKindSeries) => number
> = {
  name: byName,
  books: (a, b) => b.books - a.books || byName(a, b),
  // Plus récent d'abord ; une série sans date en dernier.
  added: (a, b) => (b.lastAddedAt ?? '').localeCompare(a.lastAddedAt ?? '') || byName(a, b),
};

/** Page demandée des séries regroupées : recherche, tri, découpage. */
export function kindSeriesPage(
  rows: readonly BookorbitKindSeries[],
  query: BookGroupsQuery,
): BookorbitSeriesPage {
  const needle = folded(query.q);
  const matching =
    needle === ''
      ? [...rows]
      : rows.filter(
          (row) =>
            folded(row.name).includes(needle) ||
            row.authors.some((author) => folded(author).includes(needle)),
        );
  matching.sort(ORDERS[query.sort]);
  const start = (query.page - 1) * BOOKORBIT_PAGE_SIZE;
  return {
    items: matching
      .slice(start, start + BOOKORBIT_PAGE_SIZE)
      .map(({ lastAddedAt: _lastAddedAt, ...summary }) => summary),
    total: matching.length,
    page: query.page,
    perPage: BOOKORBIT_PAGE_SIZE,
  };
}
