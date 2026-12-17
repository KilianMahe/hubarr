// SPDX-License-Identifier: AGPL-3.0-or-later
// Bibliothèque des suivis Audible (#532), sur le modèle de celle des Séries :
// critères gardés dans l'URL (`q`, `filtre`, `tri`), filtre exclusif en puces
// avec compteurs, recherche et tri faits dans le navigateur (au plus
// `AUDIBLE_FOLLOW_LIMIT` suivis, tous lus par `GET /api/audible`).
// Filtres sur le statut des tomes (#533) : surveillés ou non, complets (au
// moins un tome présent, aucun manquant ni en téléchargement), avec tomes
// manquants (en recherche ou sans version acceptable compris, #512), avec un
// tome sans version acceptable (#512).

import type { AudibleFollow } from '@hubarr/shared';
import type { LocationQuery, LocationQueryRaw } from 'vue-router';
import { bookStatus, followColor, followMonitored, nextBook, releasedCount } from './audible-api';

export const AUDIBLE_LIBRARY_FILTERS = [
  'all',
  'series',
  'book',
  'upcoming',
  'monitored',
  'unmonitored',
  'complete',
  'missing',
  'not_found',
] as const;
export type AudibleLibraryFilter = (typeof AUDIBLE_LIBRARY_FILTERS)[number];

export const AUDIBLE_LIBRARY_SORTS = ['title', 'author', 'next', 'added'] as const;
export type AudibleLibrarySort = (typeof AUDIBLE_LIBRARY_SORTS)[number];

export interface AudibleLibraryQuery {
  q: string;
  filter: AudibleLibraryFilter;
  sort: AudibleLibrarySort;
}

export const DEFAULT_AUDIBLE_LIBRARY_QUERY: AudibleLibraryQuery = {
  q: '',
  filter: 'all',
  sort: 'title',
};

function first(value: LocationQuery[string] | undefined): string {
  const item = Array.isArray(value) ? value[0] : value;
  return typeof item === 'string' ? item : '';
}

function oneOf<T extends string>(values: readonly T[], value: string, fallback: T): T {
  return (values as readonly string[]).includes(value) ? (value as T) : fallback;
}

/** Critères lus dans l'URL ; une valeur inconnue revient à la valeur par défaut. */
export function audibleQueryFromRoute(query: LocationQuery): AudibleLibraryQuery {
  return {
    q: first(query.q).trim(),
    filter: oneOf(AUDIBLE_LIBRARY_FILTERS, first(query.filtre), 'all'),
    sort: oneOf(AUDIBLE_LIBRARY_SORTS, first(query.tri), 'title'),
  };
}

/**
 * Paramètres d'URL des critères, valeurs par défaut retirées ; les autres
 * paramètres (`onglet`…) sont gardés.
 */
export function audibleRouteQueryOf(
  current: LocationQuery,
  query: AudibleLibraryQuery,
): LocationQueryRaw {
  const rest: LocationQueryRaw = Object.fromEntries(
    Object.entries(current).filter(([key]) => !['q', 'filtre', 'tri'].includes(key)),
  );
  return {
    ...rest,
    ...(query.q.trim() === '' ? {} : { q: query.q.trim() }),
    ...(query.filter === 'all' ? {} : { filtre: query.filter }),
    ...(query.sort === 'title' ? {} : { tri: query.sort }),
  };
}

/** Le suivi a au moins un tome annoncé ou à date inconnue. */
export function hasUpcoming(follow: AudibleFollow): boolean {
  return follow.books.some((book) => book.state !== 'released');
}

/** Statuts d'un tome surveillé, sorti et absent (#512 : en recherche ou sans version comprise). */
const MISSING_STATUSES: readonly string[] = ['missing', 'searching', 'not_found'];

/** Complet : au moins un tome présent, aucun manquant ni en téléchargement. */
export function isComplete(follow: AudibleFollow): boolean {
  const statuses = follow.books.map(bookStatus);
  return (
    statuses.includes('present') &&
    !statuses.some((status) => MISSING_STATUSES.includes(status) || status === 'downloading')
  );
}

/** Au moins un tome surveillé, sorti et absent. */
export function hasMissing(follow: AudibleFollow): boolean {
  return follow.books.some((book) => MISSING_STATUSES.includes(bookStatus(book)));
}

/** Au moins un tome sans version acceptable (#512). */
export function hasNotFound(follow: AudibleFollow): boolean {
  return follow.books.some((book) => bookStatus(book) === 'not_found');
}

function matchesFilter(follow: AudibleFollow, filter: AudibleLibraryFilter): boolean {
  switch (filter) {
    case 'monitored':
      return followMonitored(follow);
    case 'unmonitored':
      return !followMonitored(follow);
    case 'complete':
      return isComplete(follow);
    case 'missing':
      return hasMissing(follow);
    case 'not_found':
      return hasNotFound(follow);
    case 'all':
      return true;
    case 'series':
    case 'book':
      return follow.kind === filter;
    case 'upcoming':
      return hasUpcoming(follow);
  }
}

/** Minuscules sans accents, pour la recherche. */
function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

/** La recherche porte sur le titre du suivi, ses auteurs et le titre de ses tomes. */
function matchesSearch(follow: AudibleFollow, q: string): boolean {
  if (q === '') return true;
  const needle = fold(q);
  return [follow.title, follow.authors, ...follow.books.map((book) => book.title)].some((text) =>
    fold(text).includes(needle),
  );
}

/** Nombre de suivis par filtre (compteurs des puces), recherche comprise. */
export function audibleFilterCounts(
  follows: readonly AudibleFollow[],
  q: string,
): Record<AudibleLibraryFilter, number> {
  const found = follows.filter((follow) => matchesSearch(follow, q));
  return Object.fromEntries(
    AUDIBLE_LIBRARY_FILTERS.map((filter) => [
      filter,
      found.filter((follow) => matchesFilter(follow, filter)).length,
    ]),
  ) as Record<AudibleLibraryFilter, number>;
}

const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });

/** Date du prochain tome annoncé ; sans tome annoncé : à la fin. */
function nextKey(follow: AudibleFollow): string {
  return nextBook(follow)?.releaseDate ?? '￿';
}

function compare(sort: AudibleLibrarySort): (a: AudibleFollow, b: AudibleFollow) => number {
  const byTitle = (a: AudibleFollow, b: AudibleFollow) => collator.compare(a.title, b.title);
  switch (sort) {
    case 'title':
      return byTitle;
    case 'author':
      return (a, b) => collator.compare(a.authors, b.authors) || byTitle(a, b);
    case 'next':
      return (a, b) => nextKey(a).localeCompare(nextKey(b)) || byTitle(a, b);
    case 'added':
      return (a, b) => b.createdAt.localeCompare(a.createdAt) || byTitle(a, b);
  }
}

/** Suivis retenus par la recherche et le filtre, dans l'ordre du tri. */
export function audibleLibrary(
  follows: readonly AudibleFollow[],
  query: AudibleLibraryQuery,
): AudibleFollow[] {
  return follows
    .filter((follow) => matchesSearch(follow, query.q) && matchesFilter(follow, query.filter))
    .sort(compare(query.sort));
}

// ── Affichage d'un suivi (affiche, ligne, tableau) ───────────────────────────

type Translate = (key: string, values?: Record<string, unknown>) => string;

/** Puce d'un suivi : motif d'échec, sinon tomes sortis / connus (série) ou état du livre. */
export function followStatus(
  t: Translate,
  follow: AudibleFollow,
): { label: string; color: string; title: string } {
  if (follow.lastError !== null) {
    return {
      label: t('audible.follow.error_short'),
      color: 'error',
      title: t(`audible.error.${follow.lastError}`),
    };
  }
  const { released, total } = releasedCount(follow);
  const color = followColor(follow);
  const book = follow.books[0];
  if (follow.kind === 'book' && book !== undefined) {
    const label = t(`audible.book.state.${book.state}`);
    return { label, color, title: label };
  }
  return {
    label: `${String(released)}/${String(total)}`,
    color,
    title: t('audible.follow.released', { released, total }),
  };
}

/** Barre d'un suivi : part des tomes sortis d'une série (aucune pour un livre). */
export function followProgress(follow: AudibleFollow): number | null {
  const { released, total } = releasedCount(follow);
  return follow.kind === 'series' && total > 0 ? (released / total) * 100 : null;
}

/** Prochain tome annoncé et sa date (« Tome 3 · 1 févr. 2027 »), sinon `null`. */
export function followNext(
  t: Translate,
  date: (value: string) => string | null,
  follow: AudibleFollow,
): string | null {
  const book = nextBook(follow);
  if (book?.releaseDate == null) return null;
  return t('audible.follow.next_short', {
    sequence: book.sequence ?? 'none',
    date: date(book.releaseDate) ?? '',
  });
}
