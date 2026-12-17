// SPDX-License-Identifier: AGPL-3.0-or-later
// Livres de « Mon BookOrbit » (#579), lus avec la clé personnelle du compte :
// livres en cours, suite des séries, historique (paginé, filtré par fin et par
// année) et son bilan ; couvertures servies par Hubarr avec cette même clé.
// Fonctions pures de mise en forme testées hors composant (regroupement par
// mois, aperçu des livres en cours).

import {
  BOOKORBIT_HISTORY_PAGE_SIZE,
  bookorbitHistoryPageSchema,
  bookorbitHistorySummarySchema,
  bookorbitNightstandSchema,
  bookorbitUpNextSchema,
  type BookorbitHistoryItem,
  type BookorbitHistoryMonth,
  type BookorbitOutcome,
  type BookorbitOutcomeFilter,
} from '@hubarr/shared';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { api } from '../../app/api/client';
import { READING_STATS_KEY } from './reading-stats';

const BASE = '/api/activite/mon-bookorbit';

/** Livres en cours montrés avant « Voir tout ». */
export const NIGHTSTAND_PREVIEW = 5;

/** Année de l'historique : une année, ou toutes (`all`). */
export type HistoryYear = number | 'all';

export function useNightstand() {
  return useQuery({
    queryKey: [...READING_STATS_KEY, 'nightstand'] as const,
    queryFn: ({ signal }) => api.get(`${BASE}/en-cours`, bookorbitNightstandSchema, signal),
    staleTime: 60_000,
    retry: false,
  });
}

export function useUpNext() {
  return useQuery({
    queryKey: [...READING_STATS_KEY, 'up-next'] as const,
    queryFn: ({ signal }) => api.get(`${BASE}/series`, bookorbitUpNextSchema, signal),
    staleTime: 60_000,
    retry: false,
  });
}

const yearParam = (year: HistoryYear) => (year === 'all' ? '' : `year=${String(year)}`);

/** Bilan de l'historique ; le bilan précédent reste affiché pendant la lecture d'une autre année. */
export function useHistorySummary(year: MaybeRefOrGetter<HistoryYear>) {
  return useQuery({
    queryKey: computed(() => [...READING_STATS_KEY, 'history-summary', toValue(year)] as const),
    queryFn: ({ signal }) => {
      const query = yearParam(toValue(year));
      return api.get(
        `${BASE}/historique/bilan${query === '' ? '' : `?${query}`}`,
        bookorbitHistorySummarySchema,
        signal,
      );
    },
    staleTime: 60_000,
    retry: false,
    placeholderData: keepPreviousData,
  });
}

/** Pages de l'historique, la plus récente d'abord ; « Charger plus » lit la suivante. */
export function useHistory(
  year: MaybeRefOrGetter<HistoryYear>,
  outcome: MaybeRefOrGetter<BookorbitOutcomeFilter>,
) {
  return useInfiniteQuery({
    queryKey: computed(
      () => [...READING_STATS_KEY, 'history', toValue(year), toValue(outcome)] as const,
    ),
    queryFn: ({ pageParam, signal }) => {
      const params = [
        yearParam(toValue(year)),
        `outcome=${toValue(outcome)}`,
        `offset=${String(pageParam)}`,
      ].filter((param) => param !== '');
      return api.get(`${BASE}/historique?${params.join('&')}`, bookorbitHistoryPageSchema, signal);
    },
    initialPageParam: 0,
    getNextPageParam: (last) => {
      const next = last.offset + BOOKORBIT_HISTORY_PAGE_SIZE;
      return last.items.length > 0 && next < last.total ? next : undefined;
    },
    staleTime: 60_000,
    retry: false,
  });
}

/** Couverture d'un livre lue avec la clé personnelle ; `null` sans couverture. */
export function myBookorbitCover(
  id: number | null,
  hasCover: boolean,
  version: string,
): string | null {
  if (id === null || !hasCover) return null;
  const query = version === '' ? '' : `?t=${encodeURIComponent(version)}`;
  return `api/activite/mon-bookorbit/livres/${String(id)}/couverture${query}`;
}

/** Mois de l'historique et ses lectures chargées. */
export interface HistoryMonthGroup {
  /** `AAAA-MM`, ou `undated`. */
  month: string;
  /** Lectures du mois sous les filtres (toutes, chargées ou non). */
  reads: number;
  items: BookorbitHistoryItem[];
}

const monthOf = (item: BookorbitHistoryItem) => item.endedOn?.slice(0, 7) ?? 'undated';

/**
 * Lectures chargées rangées par mois de fin, dans l'ordre des mois de
 * BookOrbit (`months`, première page) ; un mois sans lecture chargée
 * n'apparaît pas encore.
 */
export function groupByMonth(
  items: readonly BookorbitHistoryItem[],
  months: readonly BookorbitHistoryMonth[] | null,
): HistoryMonthGroup[] {
  const groups = new Map<string, HistoryMonthGroup>();
  for (const item of items) {
    const month = monthOf(item);
    let group = groups.get(month);
    if (group === undefined) {
      const reads = months?.find((entry) => entry.month === month)?.reads ?? 0;
      group = { month, reads, items: [] };
      groups.set(month, group);
    }
    group.items.push(item);
  }
  return [...groups.values()].map((group) => ({
    ...group,
    reads: Math.max(group.reads, group.items.length),
  }));
}

/** Couleur du thème de chaque fin de lecture. */
export const OUTCOME_COLORS: Record<BookorbitOutcome, string> = {
  completed: 'success',
  skimmed: 'info',
  abandoned: 'warning',
};

/** Livres en cours montrés : les premiers, ou tous une fois la liste ouverte. */
export function visibleBooks<T>(books: readonly T[], expanded: boolean): T[] {
  return expanded ? [...books] : books.slice(0, NIGHTSTAND_PREVIEW);
}
