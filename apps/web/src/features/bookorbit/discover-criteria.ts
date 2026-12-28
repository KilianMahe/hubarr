// SPDX-License-Identifier: AGPL-3.0-or-later
// Critères de l'onglet Découvrir de BookOrbit (Vikunja #298) : recherche,
// type, date de sortie, note minimale et tri, lus dans l'URL et écrits dedans
// (valeurs par défaut omises). BookOrbit ne filtre ni ne trie ses réponses :
// ils portent sur les suggestions déjà lues, sans interroger les sites. Les
// livres enregistrés n'ont ni date, ni note, ni durée.
// Fonctions pures testées hors composant.

import {
  BOOKORBIT_KIND_FILTERS,
  type BookMediaType,
  type BookorbitDiscoverList,
  type BookorbitKindFilter,
  type BookorbitSuggestion,
} from '@hubarr/shared';
import type { LocationQuery } from 'vue-router';
import { discoverListOf } from './discover';

/** `quarter`, `year` : sortis depuis moins de 3 ou 12 mois ; `older` : avant. */
export const DISCOVER_DATES = ['all', 'upcoming', 'quarter', 'year', 'older'] as const;
export type DiscoverDate = (typeof DISCOVER_DATES)[number];
export const DISCOVER_RATINGS = [0, 3, 3.5, 4, 4.5] as const;
export const DISCOVER_SORTS = [
  'relevance',
  'added',
  'release',
  'rating',
  'title',
  'author',
  'duration',
] as const;
export type DiscoverSort = (typeof DISCOVER_SORTS)[number];

export interface DiscoverCriteria {
  list: BookorbitDiscoverList;
  q: string;
  kind: BookorbitKindFilter;
  date: DiscoverDate;
  /** Note minimale sur 5, `0` : toutes. */
  rating: number;
  sort: DiscoverSort;
}

/** Tris d'une liste, le premier par défaut : les sorties se suivent par date. */
export const discoverSorts = (list: BookorbitDiscoverList): readonly DiscoverSort[] =>
  list === 'saved'
    ? ['added', 'title', 'author']
    : DISCOVER_SORTS.filter(
        (sort) => sort !== 'added' && (list === 'for-you' || sort !== 'relevance'),
      );

export const defaultSort = (list: BookorbitDiscoverList): DiscoverSort =>
  list === 'for-you' ? 'relevance' : list === 'releases' ? 'release' : 'added';

export function discoverCriteriaOf(query: LocationQuery): DiscoverCriteria {
  const list = discoverListOf(query);
  const dated = list !== 'saved';
  return {
    list,
    q: typeof query.q === 'string' ? query.q.trim().slice(0, 200) : '',
    kind: BOOKORBIT_KIND_FILTERS.find((kind) => kind === query.kind) ?? 'all',
    date: DISCOVER_DATES.find((date) => dated && date === query.date) ?? 'all',
    rating: DISCOVER_RATINGS.find((rating) => dated && String(rating) === query.rating) ?? 0,
    sort: discoverSorts(list).find((sort) => sort === query.sort) ?? defaultSort(list),
  };
}

export function discoverRouteQuery(criteria: DiscoverCriteria): Record<string, string> {
  const { list, q, kind, date, rating, sort } = criteria;
  return {
    ...(list === 'for-you' ? {} : { list }),
    ...(q === '' ? {} : { q }),
    ...(kind === 'all' ? {} : { kind }),
    ...(date === 'all' ? {} : { date }),
    ...(rating === 0 ? {} : { rating: String(rating) }),
    ...(sort === defaultSort(list) ? {} : { sort }),
  };
}

/**
 * Types d'une suggestion, d'après ses sites comme dans BookOrbit : Audible ne
 * propose que des livres audio, Goodreads que des livres.
 */
export function suggestionKinds(suggestion: BookorbitSuggestion): BookMediaType[] {
  const has = (source: string) => suggestion.links.some((link) => link.source === source);
  const kinds: BookMediaType[] = [
    ...(has('audible') ? (['audiobook'] as const) : []),
    ...(has('goodreads') ? (['ebook'] as const) : []),
  ];
  return kinds.length > 0 ? kinds : [suggestion.square ? 'audiobook' : 'ebook'];
}

const fold = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** `AAAA-MM-JJ` décalé d'un nombre de mois. */
function monthsBefore(today: string, months: number): string {
  const date = new Date(`${today}T12:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() - months);
  return date.toISOString().slice(0, 10);
}

function matchesDate(released: string | null, date: DiscoverDate, today: string): boolean {
  if (date === 'all') return true;
  // Goodreads ne donne pas de date : écarté dès qu'une période est choisie.
  if (released === null) return false;
  if (date === 'upcoming') return released > today;
  if (date === 'older') return released < monthsBefore(today, 12);
  return released <= today && released >= monthsBefore(today, date === 'quarter' ? 3 : 12);
}

export function filterSuggestions(
  suggestions: readonly BookorbitSuggestion[],
  { q, kind, date, rating }: Pick<DiscoverCriteria, 'q' | 'kind' | 'date' | 'rating'>,
  today: string,
): BookorbitSuggestion[] {
  const words = fold(q).split(/\s+/).filter(Boolean);
  return suggestions.filter((item) => {
    const text = fold(
      [item.title, item.seriesName ?? '', ...item.authors, ...item.narrators].join(' '),
    );
    return (
      words.every((word) => text.includes(word)) &&
      (kind === 'all' || suggestionKinds(item).includes(kind)) &&
      matchesDate(item.releaseDate, date, today) &&
      (rating === 0 || (item.ratings[0]?.rating ?? 0) >= rating)
    );
  });
}

/** Tri stable, `relevance` et `added` dans l'ordre reçu ; une valeur absente passe à la fin. */
export function sortSuggestions(
  suggestions: readonly BookorbitSuggestion[],
  sort: DiscoverSort,
  locale: string,
): BookorbitSuggestion[] {
  if (sort === 'relevance' || sort === 'added') return [...suggestions];
  const compare = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' }).compare;
  const values: Record<
    Exclude<DiscoverSort, 'relevance' | 'added'>,
    (item: BookorbitSuggestion) => string | number | null
  > = {
    title: (item) => item.title,
    author: (item) => item.authors[0] ?? null,
    release: (item) => item.releaseDate,
    rating: (item) => item.ratings[0]?.rating ?? null,
    duration: (item) => item.durationSeconds,
  };
  const direction = sort === 'title' || sort === 'author' ? 1 : -1;
  return suggestions.toSorted((first, second) => {
    const a = values[sort](first);
    const b = values[sort](second);
    if (a === null || b === null) return Number(a === null) - Number(b === null);
    return (
      direction *
      (typeof a === 'number' && typeof b === 'number' ? a - b : compare(String(a), String(b)))
    );
  });
}
