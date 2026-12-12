// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Audible (#459) : suivis du compte (relus toutes les 5 min), recherche
// dans le catalogue, suivre, ne plus suivre, vérifier ; fonctions pures
// (couverture proxifiée, domaine d'un marché, prochain tome) testées hors
// composant.

import {
  AUDIBLE_MARKET_DOMAINS,
  audibleAuthorMatchResponseSchema,
  audibleBookMatchResponseSchema,
  audibleFollowsResponseSchema,
  audibleSearchResponseSchema,
  type AudibleBook,
  type AudibleFollow,
  type AudibleFollowCreate,
  type AudibleFollowsResponse,
  type AudibleMarket,
  type Book,
} from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { api } from '../../app/api/client';
import { isConfigured } from '../../app/services';
import { useSessionStore } from '../../app/stores/session';

export const AUDIBLE_KEY = ['audible'] as const;
export const AUDIBLE_REFRESH_MS = 5 * 60_000;

export function useAudibleFollows(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: AUDIBLE_KEY,
    queryFn: ({ signal }) => api.get('/api/audible', audibleFollowsResponseSchema, signal),
    refetchInterval: AUDIBLE_REFRESH_MS,
    enabled: () => toValue(enabled),
  });
}

/** Service Audible activé et lisible par le compte (boutons des pages Chaptarr, #461). */
export function useAudibleAvailable() {
  const session = useSessionStore();
  return computed(
    () => isConfigured(session.services, 'audible') && session.can('audible', null, 'read'),
  );
}

function matchUrl(path: 'livres' | 'auteurs', id: number, market: AudibleMarket): string {
  const params = new URLSearchParams({ market });
  return `/api/audible/chaptarr/${path}/${String(id)}?${params.toString()}`;
}

/** Livre de Chaptarr sur Audible, lu à l'ouverture de la boîte (`enabled`). */
export function useAudibleBookMatch(
  id: MaybeRefOrGetter<number>,
  market: MaybeRefOrGetter<AudibleMarket>,
  enabled: MaybeRefOrGetter<boolean>,
) {
  return useQuery({
    queryKey: [...AUDIBLE_KEY, 'chaptarr', 'book', id, market] as const,
    queryFn: ({ signal }) =>
      api.get(
        matchUrl('livres', toValue(id), toValue(market)),
        audibleBookMatchResponseSchema,
        signal,
      ),
    enabled: () => toValue(enabled) && toValue(id) > 0,
    staleTime: 60_000,
    retry: false,
  });
}

/** Séries d'un auteur de Chaptarr sur Audible, lues à l'ouverture de la boîte. */
export function useAudibleAuthorMatch(
  id: MaybeRefOrGetter<number>,
  market: MaybeRefOrGetter<AudibleMarket>,
  enabled: MaybeRefOrGetter<boolean>,
) {
  return useQuery({
    queryKey: [...AUDIBLE_KEY, 'chaptarr', 'author', id, market] as const,
    queryFn: ({ signal }) =>
      api.get(
        matchUrl('auteurs', toValue(id), toValue(market)),
        audibleAuthorMatchResponseSchema,
        signal,
      ),
    enabled: () => toValue(enabled) && toValue(id) > 0,
    staleTime: 60_000,
    retry: false,
  });
}

/**
 * Suivis du compte liés à un livre de Chaptarr : le livre lui-même (même
 * ASIN) ou une série qui le contient (par ASIN, ou rapproché par Chaptarr).
 */
export function linkedFollows(
  follows: readonly AudibleFollow[],
  book: Pick<Book, 'id' | 'asin'>,
): AudibleFollow[] {
  const asin = book.asin?.toUpperCase() ?? null;
  return follows.filter(
    (follow) =>
      (asin !== null && follow.asin.toUpperCase() === asin) ||
      follow.books.some(
        (item) =>
          item.chaptarrId === book.id || (asin !== null && item.asin.toUpperCase() === asin),
      ),
  );
}

/** Recherche lancée à la validation (`query` vide : aucune). */
export function useAudibleSearch(
  query: MaybeRefOrGetter<string>,
  market: MaybeRefOrGetter<AudibleMarket>,
) {
  return useQuery({
    queryKey: [...AUDIBLE_KEY, 'search', query, market] as const,
    queryFn: ({ signal }) => {
      const params = new URLSearchParams({ q: toValue(query), market: toValue(market) });
      return api.get(
        `/api/audible/recherche?${params.toString()}`,
        audibleSearchResponseSchema,
        signal,
      );
    },
    enabled: () => toValue(query).trim() !== '',
    staleTime: 60_000,
    retry: false,
  });
}

/** Mutations : la réponse est la liste à jour, posée telle quelle dans le cache. */
export function useAudibleActions() {
  const client = useQueryClient();
  const received = (next: AudibleFollowsResponse) => {
    client.setQueryData(AUDIBLE_KEY, next);
    // Résultats de recherche et correspondances Chaptarr : la mention « Suivi » change.
    void client.invalidateQueries({ queryKey: [...AUDIBLE_KEY, 'search'] });
    void client.invalidateQueries({ queryKey: [...AUDIBLE_KEY, 'chaptarr'] });
  };
  return {
    follow: useMutation({
      mutationFn: (body: AudibleFollowCreate) =>
        api.post('/api/audible/add', body, audibleFollowsResponseSchema),
      onSuccess: received,
    }),
    unfollow: useMutation({
      mutationFn: (id: number) =>
        api.post(`/api/audible/${String(id)}/delete`, undefined, audibleFollowsResponseSchema),
      onSuccess: received,
    }),
    check: useMutation({
      mutationFn: (id: number | null) =>
        api.post(
          id === null ? '/api/audible/check' : `/api/audible/${String(id)}/check`,
          undefined,
          audibleFollowsResponseSchema,
        ),
      onSuccess: received,
    }),
  };
}

/** Couverture servie par le proxy de Hubarr (chemin relatif à `<base>`). */
export function audibleImageUrl(file: string | null): string | null {
  return file === null ? null : `api/audible/images/${encodeURIComponent(file)}`;
}

/** Site d'Audible d'un marché (`audible.fr`), nom de marque non traduit. */
export function marketLabel(market: AudibleMarket): string {
  return `audible.${AUDIBLE_MARKET_DOMAINS[market]}`;
}

/** Prochain tome annoncé d'un suivi. */
export function nextBook(follow: AudibleFollow): AudibleBook | null {
  return follow.books.find((book) => book.asin === follow.nextAsin) ?? null;
}

/** Tomes sortis / connus d'un suivi (puce et barre de la grille, comme les épisodes d'une série). */
export function releasedCount(follow: AudibleFollow): { released: number; total: number } {
  return {
    released: follow.books.filter((book) => book.state === 'released').length,
    total: follow.books.length,
  };
}

/** Couleur de la puce d'un suivi : échec du relevé, tome annoncé à venir, sinon complet. */
export function followColor(follow: AudibleFollow): string {
  if (follow.lastError !== null) return 'error';
  return follow.nextAsin === null ? 'success' : 'info';
}

/** Tomes montrés par section de l'onglet « Sorties » (à venir, puis récentes). */
export const AUDIBLE_RELEASES_LIMIT = 15;

export interface AudibleRelease {
  follow: AudibleFollow;
  book: AudibleBook;
}

/**
 * Tomes des suivis retenus par `keep` ; un tome suivi deux fois (sa série et
 * lui-même) n'apparaît qu'une fois.
 */
function collectBooks(
  follows: readonly AudibleFollow[],
  keep: (book: AudibleBook) => boolean,
): AudibleRelease[] {
  const seen = new Set<string>();
  const releases: AudibleRelease[] = [];
  for (const follow of follows) {
    for (const book of follow.books) {
      const key = `${follow.market}:${book.asin}`;
      if (!keep(book) || seen.has(key)) continue;
      seen.add(key);
      releases.push({ follow, book });
    }
  }
  return releases;
}

/** Derniers tomes sortis des suivis du compte, du plus récent au plus ancien. */
export function latestReleases(
  follows: readonly AudibleFollow[],
  limit = AUDIBLE_RELEASES_LIMIT,
): AudibleRelease[] {
  return collectBooks(follows, (book) => book.state === 'released' && book.releaseDate !== null)
    .sort((a, b) => (b.book.releaseDate ?? '').localeCompare(a.book.releaseDate ?? ''))
    .slice(0, limit);
}

/**
 * Prochaines sorties des suivis du compte (#482) : tomes annoncés, du plus
 * proche au plus lointain, puis tomes à date inconnue (dans l'ordre des
 * suivis et des tomes).
 */
export function upcomingReleases(
  follows: readonly AudibleFollow[],
  limit = AUDIBLE_RELEASES_LIMIT,
): AudibleRelease[] {
  const books = collectBooks(follows, (book) => book.state !== 'released');
  const dated = books
    .filter(({ book }) => book.state === 'announced')
    .sort((a, b) => (a.book.releaseDate ?? '').localeCompare(b.book.releaseDate ?? ''));
  const undated = books.filter(({ book }) => book.state === 'unknown');
  return [...dated, ...undated].slice(0, limit);
}

/** Couleur du badge d'état d'un tome. */
export const BOOK_STATE_COLORS: Record<AudibleBook['state'], string> = {
  released: 'success',
  announced: 'info',
  unknown: 'muted',
};

/** Recherche Chaptarr d'un tome (« Ajouter à Chaptarr ») : titre et premier auteur. */
export function chaptarrTerm(book: Pick<AudibleBook, 'title'>, authors: string): string {
  const author = authors.split(',')[0]?.trim() ?? '';
  return author === '' ? book.title : `${book.title} ${author}`;
}
