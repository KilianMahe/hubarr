// SPDX-License-Identifier: AGPL-3.0-or-later
// Critères des listes paginées des pages *arr (P5c.5, V5, V6) :
// historique et liste de blocage (tri par colonne, recherche par titre),
// cutoff (recherche par titre, profil de qualité). Lecture tolérante de la
// chaîne de requête : une valeur inconnue retombe sur le défaut. Les critères
// par défaut sont omis de l'URL.

import { firstQueryValue, oneOf, phpInt, type RawQueryValue } from './query-params';

export const ARR_LIST_KINDS = ['history', 'blocklist'] as const;
export type ArrListKind = (typeof ARR_LIST_KINDS)[number];

/** Colonnes triables par l'amont, par liste. */
export const ARR_LIST_SORTS = {
  history: ['date', 'title'],
  blocklist: ['date', 'title', 'source', 'indexer'],
} as const satisfies Record<ArrListKind, readonly string[]>;
export type ArrListSort = (typeof ARR_LIST_SORTS)[ArrListKind][number];

export const SORT_DIRECTIONS = ['asc', 'desc'] as const;
export type SortDirection = (typeof SORT_DIRECTIONS)[number];

/** Longueur maximale d'une recherche par titre. */
export const ARR_LIST_SEARCH_MAX = 100;

export interface ArrListQuery {
  page: number;
  sort: ArrListSort;
  dir: SortDirection;
  /** Recherche sur le titre du film ou de la série ; vide : aucune. */
  q: string;
}

/** Tri par défaut : date décroissante (V5). */
export const DEFAULT_ARR_LIST_QUERY: ArrListQuery = { page: 1, sort: 'date', dir: 'desc', q: '' };

/** Sens par défaut d'une colonne : la date commence par la plus récente, le texte par A. */
export function defaultDirection(sort: ArrListSort): SortDirection {
  return sort === 'date' ? 'desc' : 'asc';
}

function searchOf(value: RawQueryValue): string {
  return (firstQueryValue(value) ?? '').trim().slice(0, ARR_LIST_SEARCH_MAX);
}

function pageOf(value: RawQueryValue): number {
  return Math.max(1, phpInt(firstQueryValue(value)));
}

export function arrListQueryFrom(
  kind: ArrListKind,
  raw: Record<string, RawQueryValue>,
): ArrListQuery {
  const sort = oneOf<ArrListSort>(ARR_LIST_SORTS[kind], firstQueryValue(raw.sort)) ?? 'date';
  return {
    page: pageOf(raw.page),
    sort,
    dir: oneOf(SORT_DIRECTIONS, firstQueryValue(raw.dir)) ?? defaultDirection(sort),
    q: searchOf(raw.q),
  };
}

/** Paramètres d'URL des critères, sans les valeurs par défaut. */
export function arrListParams(query: ArrListQuery): Record<string, string> {
  const params: Record<string, string> = {};
  if (query.page > 1) params.page = String(query.page);
  if (query.sort !== 'date') params.sort = query.sort;
  if (query.dir !== defaultDirection(query.sort)) params.dir = query.dir;
  if (query.q !== '') params.q = query.q;
  return params;
}

// ── Manquants de Sonarr ─────────────────────────────────────────────────────

/** Tranches du nombre d'épisodes manquants d'une série (affichage par série). */
export const MISSING_COUNTS = ['all', '1', '2-5', '6-20', '21-plus'] as const;
export type MissingCount = (typeof MISSING_COUNTS)[number];

const MISSING_COUNT_BOUNDS: Record<MissingCount, readonly [min: number, max: number]> = {
  all: [0, Infinity],
  '1': [1, 1],
  '2-5': [2, 5],
  '6-20': [6, 20],
  '21-plus': [21, Infinity],
};

export function missingCountMatches(episodes: number, count: MissingCount): boolean {
  const [min, max] = MISSING_COUNT_BOUNDS[count];
  return episodes >= min && episodes <= max;
}

/** Tris de l'affichage par série ; le premier est le défaut (dernière diffusion manquante). */
export const MISSING_SERIES_SORTS = [
  'aired-desc',
  'release-desc',
  'release-asc',
  'added-desc',
  'title-asc',
] as const;
export type MissingSeriesSort = (typeof MISSING_SERIES_SORTS)[number];

export interface MissingEpisodesQuery {
  page: number;
  /** Recherche par titre de série. */
  q: string;
  /** Affichage par série seulement. */
  count: MissingCount;
  /** Affichage par série seulement. */
  sort: MissingSeriesSort;
}

export function missingEpisodesQueryFrom(raw: Record<string, RawQueryValue>): MissingEpisodesQuery {
  return {
    page: pageOf(raw.page),
    q: searchOf(raw.q),
    count: oneOf(MISSING_COUNTS, firstQueryValue(raw.count)) ?? 'all',
    sort: oneOf(MISSING_SERIES_SORTS, firstQueryValue(raw.sort)) ?? 'aired-desc',
  };
}

export function missingEpisodesParams(query: MissingEpisodesQuery): Record<string, string> {
  const params: Record<string, string> = {};
  if (query.page > 1) params.page = String(query.page);
  if (query.q !== '') params.q = query.q;
  if (query.count !== 'all') params.count = query.count;
  if (query.sort !== 'aired-desc') params.sort = query.sort;
  return params;
}

// ── Cutoff ──────────────────────────────────────────────────────────────────

export interface CutoffQuery {
  page: number;
  q: string;
  /** Profil de qualité (id) ; 0 : tous. */
  profile: number;
}

export const DEFAULT_CUTOFF_QUERY: CutoffQuery = { page: 1, q: '', profile: 0 };

export function cutoffQueryFrom(raw: Record<string, RawQueryValue>): CutoffQuery {
  return {
    page: pageOf(raw.page),
    q: searchOf(raw.q),
    profile: Math.max(0, phpInt(firstQueryValue(raw.profile))),
  };
}

export function cutoffParams(query: CutoffQuery): Record<string, string> {
  const params: Record<string, string> = {};
  if (query.page > 1) params.page = String(query.page);
  if (query.q !== '') params.q = query.q;
  if (query.profile > 0) params.profile = String(query.profile);
  return params;
}

/** Cutoff filtré ? Le serveur lit alors toute la liste avant de paginer. */
export function cutoffFiltered(query: CutoffQuery): boolean {
  return query.q !== '' || query.profile > 0;
}

// ── Films manquants ─────────────────────────────────────────────────────────

/** État de sortie d'un film manquant ; `all` : tous. */
export const MISSING_STATUSES = ['all', 'released', 'inCinemas', 'announced'] as const;
export type MissingStatus = (typeof MISSING_STATUSES)[number];

/** Tris des manquants (colonne et sens) ; le premier est le défaut (ordre de Radarr). */
export const MISSING_SORTS = [
  'release-desc',
  'release-asc',
  'added-desc',
  'added-asc',
  'title-asc',
  'year-desc',
  'year-asc',
] as const;
export type MissingSort = (typeof MISSING_SORTS)[number];

export interface MissingQuery {
  page: number;
  q: string;
  /** Profil de qualité (id) ; 0 : tous. */
  profile: number;
  status: MissingStatus;
  sort: MissingSort;
}

export const DEFAULT_MISSING_QUERY: MissingQuery = {
  page: 1,
  q: '',
  profile: 0,
  status: 'all',
  sort: 'release-desc',
};

export function missingQueryFrom(raw: Record<string, RawQueryValue>): MissingQuery {
  return {
    ...cutoffQueryFrom(raw),
    status: oneOf(MISSING_STATUSES, firstQueryValue(raw.status)) ?? 'all',
    sort: oneOf(MISSING_SORTS, firstQueryValue(raw.sort)) ?? 'release-desc',
  };
}

export function missingParams(query: MissingQuery): Record<string, string> {
  const params = cutoffParams(query);
  if (query.status !== 'all') params.status = query.status;
  if (query.sort !== 'release-desc') params.sort = query.sort;
  return params;
}

/** Manquants filtrés ou triés autrement ? Le serveur lit alors toute la liste avant de paginer. */
export function missingFiltered(query: MissingQuery): boolean {
  return cutoffFiltered(query) || query.status !== 'all' || query.sort !== 'release-desc';
}

// ── Recherche par titre ─────────────────────────────────────────────────────

/** Texte comparable : minuscules, sans accents ni espaces superflus. */
export function foldTitle(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Le titre contient-il la recherche (insensible à la casse et aux accents) ? */
export function titleMatches(title: string, search: string): boolean {
  const needle = foldTitle(search);
  return needle === '' || foldTitle(title).includes(needle);
}
