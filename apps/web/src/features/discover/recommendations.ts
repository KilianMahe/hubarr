// SPDX-License-Identifier: AGPL-3.0-or-later
// Page « Recommandé pour vous » (lot 31) : filtres et tri des recommandations
// personnelles, appliqués dans le navigateur à la liste reçue (100 au plus).
// Fonctions pures, testées.

import type { RecommendedCard } from '@hubarr/shared';

export type RecommendationType = 'all' | 'movie' | 'tv';
export type RecommendationSort = 'relevance' | 'popularity' | 'vote' | 'newest';
export const RECOMMENDATION_SORTS: readonly RecommendationSort[] = [
  'relevance',
  'popularity',
  'vote',
  'newest',
];

/** Cartes de la rangée de Découvrir et du widget de l'accueil. */
export const RECOMMENDATIONS_ROW = 20;
/** Titres regardés cités dans l'info-bulle d'une carte. */
export const BECAUSE_SHOWN = 3;

export interface RecommendationFilters {
  type: RecommendationType;
  /** Genre TMDB, 0 : tous. */
  genre: number;
  /** Note minimale, 0 : toutes. */
  vote: number;
  /** Année (`'2023'`) ou décennie (`'2020s'`) de sortie, '' : toutes. */
  year: string;
  /** Titre regardé dont la carte doit venir, '' : tous. */
  from: string;
  hideOwned: boolean;
  sort: RecommendationSort;
}

export const DEFAULT_RECOMMENDATION_FILTERS: RecommendationFilters = {
  type: 'all',
  genre: 0,
  vote: 0,
  year: '',
  from: '',
  hideOwned: false,
  sort: 'relevance',
};

/** Nombre de filtres actifs (pastille du bouton des filtres sur mobile), tri exclu. */
export function activeFilterCount(filters: RecommendationFilters): number {
  return [
    filters.type !== 'all',
    filters.genre !== 0,
    filters.vote !== 0,
    filters.year !== '',
    filters.from !== '',
    filters.hideOwned,
  ].filter(Boolean).length;
}

const releaseOf = (card: RecommendedCard) => card.release ?? (card.year ? String(card.year) : '');

/** Année de sortie de la carte, celle de la date à défaut du champ `year`. */
function yearOf(card: RecommendedCard): number | null {
  if (card.year) return card.year;
  const year = Number(card.release?.slice(0, 4));
  return Number.isInteger(year) && year > 0 ? year : null;
}

/** La carte sort-elle l'année (`'2023'`) ou la décennie (`'2020s'`) choisie ? */
function matchesYear(card: RecommendedCard, filter: string): boolean {
  if (filter === '') return true;
  const year = yearOf(card);
  if (year === null) return false;
  if (filter.endsWith('s')) return Math.floor(year / 10) * 10 === Number(filter.slice(0, -1));
  return year === Number(filter);
}

/**
 * Choix du filtre « Année » : chaque décennie présente dans les cartes, de la
 * plus récente à la plus ancienne, suivie de ses années présentes.
 */
export function yearOptions(
  cards: readonly RecommendedCard[],
): { decade: number; years: number[] }[] {
  const years = [...new Set(cards.flatMap((card) => yearOf(card) ?? []))].sort((a, b) => b - a);
  const decades: { decade: number; years: number[] }[] = [];
  for (const year of years) {
    const decade = Math.floor(year / 10) * 10;
    const last = decades.at(-1);
    if (last?.decade === decade) last.years.push(year);
    else decades.push({ decade, years: [year] });
  }
  return decades;
}

/**
 * Cartes retenues par les filtres, dans l'ordre du tri. « Pertinence » garde
 * l'ordre du serveur (nombre de titres regardés qui recommandent, puis
 * popularité) ; les autres tris départagent par cet ordre.
 */
export function filterRecommendations(
  cards: readonly RecommendedCard[],
  filters: RecommendationFilters,
): RecommendedCard[] {
  const kept = cards
    .map((card, rank) => ({ card, rank }))
    .filter(
      ({ card }) =>
        (filters.type === 'all' || card.type === filters.type) &&
        (filters.genre === 0 || card.genreIds.includes(filters.genre)) &&
        (filters.vote === 0 || (card.vote ?? 0) >= filters.vote) &&
        matchesYear(card, filters.year) &&
        (filters.from === '' || card.because.includes(filters.from)) &&
        !(filters.hideOwned && card.inLibrary),
    );
  const by: Record<RecommendationSort, (a: RecommendedCard, b: RecommendedCard) => number> = {
    relevance: () => 0,
    popularity: (a, b) => (b.popularity ?? 0) - (a.popularity ?? 0),
    vote: (a, b) => (b.vote ?? 0) - (a.vote ?? 0),
    newest: (a, b) => releaseOf(b).localeCompare(releaseOf(a)),
  };
  const compare = by[filters.sort];
  return kept.sort((a, b) => compare(a.card, b.card) || a.rank - b.rank).map(({ card }) => card);
}

/** Genres présents dans les cartes (ids), pour ne proposer que ceux qui donnent un résultat. */
export function genresOf(cards: readonly RecommendedCard[]): Set<number> {
  return new Set(cards.flatMap((card) => card.genreIds));
}
