// SPDX-License-Identifier: AGPL-3.0-or-later
// « Mon Audiobookshelf » (#619) : statistiques d'écoute du compte, lues avec
// sa clé Audiobookshelf personnelle (le serveur garde ses sessions une minute),
// pour l'onglet d'Activité et le widget de l'accueil ; statistiques d'une
// période, écoutes en cours, livres terminés, et leurs couvertures servies
// par Hubarr avec cette même clé. Regroupement des livres terminés par mois,
// fonction pure testée hors composant.

import {
  audiobookshelfHistorySchema,
  audiobookshelfInProgressSchema,
  audiobookshelfListeningStatsSchema,
  audiobookshelfPeriodStatsSchema,
  type AudiobookshelfBook,
  type AudiobookshelfFinishedBook,
  type BookorbitPeriodKey,
} from '@hubarr/shared';
import { keepPreviousData, useQuery } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { api } from '../../app/api/client';

export const LISTENING_STATS_KEY = ['audiobookshelf', 'my-stats'] as const;
const BASE = '/api/activite/mon-audiobookshelf';

export function useListeningStats(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: LISTENING_STATS_KEY,
    queryFn: ({ signal }) => api.get(BASE, audiobookshelfListeningStatsSchema, signal),
    staleTime: 60_000,
    retry: false,
    enabled: () => toValue(enabled),
  });
}

/** Statistiques d'une période ; la précédente reste affichée pendant la lecture d'une autre. */
export function useListeningPeriod(period: MaybeRefOrGetter<BookorbitPeriodKey>) {
  return useQuery({
    queryKey: computed(() => [...LISTENING_STATS_KEY, 'period', toValue(period)] as const),
    queryFn: ({ signal }) =>
      api.get(
        `${BASE}/periode?period=${encodeURIComponent(toValue(period))}`,
        audiobookshelfPeriodStatsSchema,
        signal,
      ),
    staleTime: 60_000,
    retry: false,
    placeholderData: keepPreviousData,
  });
}

export function useListeningInProgress() {
  return useQuery({
    queryKey: [...LISTENING_STATS_KEY, 'in-progress'] as const,
    queryFn: ({ signal }) => api.get(`${BASE}/en-cours`, audiobookshelfInProgressSchema, signal),
    staleTime: 60_000,
    retry: false,
  });
}

export function useListeningHistory() {
  return useQuery({
    queryKey: [...LISTENING_STATS_KEY, 'history'] as const,
    queryFn: ({ signal }) => api.get(`${BASE}/historique`, audiobookshelfHistorySchema, signal),
    staleTime: 60_000,
    retry: false,
  });
}

/** Couverture lue avec la clé personnelle (URL relative), `null` sans couverture. */
export function myAudiobookshelfCover(
  book: Pick<AudiobookshelfBook, 'id' | 'hasCover' | 'coverVersion'>,
): string | null {
  if (!book.hasCover) return null;
  const version = book.coverVersion === '' ? '' : `?t=${encodeURIComponent(book.coverVersion)}`;
  return `api/activite/mon-audiobookshelf/livres/${encodeURIComponent(book.id)}/couverture${version}`;
}

/** Livres terminés montrés avant « Afficher plus », puis à chaque clic. */
export const FINISHED_PAGE = 20;

/** Livres terminés d'un mois (`AAAA-MM`, mois local de la fin). */
export interface FinishedMonth {
  month: string;
  books: AudiobookshelfFinishedBook[];
}

/** Livres terminés rangés par mois de fin, dans l'ordre reçu (le plus récent d'abord). */
export function finishedByMonth(books: readonly AudiobookshelfFinishedBook[]): FinishedMonth[] {
  const months = new Map<string, AudiobookshelfFinishedBook[]>();
  for (const book of books) {
    const date = new Date(book.finishedAt);
    const month = `${String(date.getFullYear())}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    const list = months.get(month) ?? [];
    list.push(book);
    months.set(month, list);
  }
  return [...months.entries()].map(([month, list]) => ({ month, books: list }));
}
