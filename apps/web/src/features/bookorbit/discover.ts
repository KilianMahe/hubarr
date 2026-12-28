// SPDX-License-Identifier: AGPL-3.0-or-later
// Découvrir de BookOrbit (Vikunja #298) : état, listes de la page et
// suggestions d'un livre. La première page d'une liste ne donne que ce que
// BookOrbit a déjà gardé ; les suivantes, demandées par le lecteur, lui font
// interroger Audible et Goodreads. Rien n'est donc relu en arrière-plan.
// Fonctions pures testées hors composant.

import {
  BOOKORBIT_DISCOVER_LISTS,
  bookorbitDiscoverPageSchema,
  bookorbitDiscoverStatusSchema,
  type BookorbitDiscoverCover,
  type BookorbitDiscoverList,
  type BookorbitDiscoverPage,
  type BookorbitDiscoverSource,
  type BookorbitSuggestion,
} from '@hubarr/shared';
import { useInfiniteQuery, useQuery } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import type { LocationQuery } from 'vue-router';
import { api } from '../../app/api/client';
import { BOOKORBIT_KEY } from './bookorbit-api';

const PATH = '/api/livres/bookorbit';

/** Lectures faites avec la clé personnelle : à oublier quand elle change. */
export const BOOKORBIT_DISCOVER_KEY = [...BOOKORBIT_KEY, 'discover'] as const;

export const DISCOVER_SITE_NAMES: Record<BookorbitDiscoverSource, string> = {
  audible: 'Audible',
  goodreads: 'Goodreads',
};

export function useDiscoverStatus() {
  return useQuery({
    queryKey: [...BOOKORBIT_DISCOVER_KEY, 'status'] as const,
    queryFn: ({ signal }) =>
      api.get(`${PATH}/decouvrir/etat`, bookorbitDiscoverStatusSchema, signal),
    staleTime: 60_000,
    retry: false,
  });
}

export const discoverListKey = (list: BookorbitDiscoverList) =>
  [...BOOKORBIT_DISCOVER_KEY, 'list', list] as const;

export function useDiscoverList(
  list: MaybeRefOrGetter<BookorbitDiscoverList>,
  enabled: MaybeRefOrGetter<boolean>,
) {
  return useInfiniteQuery({
    queryKey: computed(() => discoverListKey(toValue(list))),
    queryFn: ({ pageParam, signal }) => {
      const params = new URLSearchParams({
        list: toValue(list),
        ...(pageParam === null ? {} : { cursor: pageParam }),
      });
      return api.get(`${PATH}/decouvrir?${params.toString()}`, bookorbitDiscoverPageSchema, signal);
    },
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    enabled: () => toValue(enabled),
    staleTime: Infinity,
    retry: false,
  });
}

/** Suggestions à partir d'un livre, cherchées à la demande (`enabled`). */
export function useDiscoverFromBook(
  id: MaybeRefOrGetter<number>,
  enabled: MaybeRefOrGetter<boolean>,
) {
  return useQuery({
    queryKey: computed(() => [...BOOKORBIT_DISCOVER_KEY, 'book', toValue(id)] as const),
    queryFn: ({ signal }) =>
      api.get(`${PATH}/${String(toValue(id))}/decouvrir`, bookorbitDiscoverPageSchema, signal),
    enabled: () => toValue(enabled),
    staleTime: Infinity,
    retry: false,
  });
}

/** Liste choisie dans l'URL (`?list=releases`), « Pour vous » par défaut. */
export function discoverListOf(query: LocationQuery): BookorbitDiscoverList {
  return BOOKORBIT_DISCOVER_LISTS.find((list) => list === query.list) ?? 'for-you';
}

/** Couverture relayée par Hubarr (URL relative), `null` sans couverture. */
export function discoverCoverUrl(cover: BookorbitDiscoverCover | null): string | null {
  return cover === null
    ? null
    : `api/livres/bookorbit/decouvrir/couvertures/${cover.source}/${encodeURIComponent(cover.image)}`;
}

/** Deux fois la même œuvre : raisons, liens et notes réunis. */
function merged(a: BookorbitSuggestion, b: BookorbitSuggestion): BookorbitSuggestion {
  const add = <T>(first: T[], second: T[], key: (item: T) => unknown) => [
    ...first,
    ...second.filter((item) => !first.some((known) => key(known) === key(item))),
  ];
  return {
    ...a,
    reasons: add(a.reasons, b.reasons, (reason) => reason.bookId),
    links: add(a.links, b.links, (link) => link.source),
    ratings: add(a.ratings, b.ratings, (rating) => rating.source),
  };
}

/**
 * Suggestions des pages lues, dans leur ordre et sans doublon. Une page qui
 * repart du début (lectures changées dans BookOrbit) remplace les précédentes.
 */
export function discoverSuggestions(
  pages: readonly BookorbitDiscoverPage[],
): BookorbitSuggestion[] {
  const start = Math.max(
    0,
    pages.findLastIndex((page) => page.restarted),
  );
  const byKey = new Map<string, BookorbitSuggestion>();
  for (const suggestion of pages.slice(start).flatMap((page) => page.suggestions)) {
    const known = byKey.get(suggestion.key);
    byKey.set(suggestion.key, known === undefined ? suggestion : merged(known, suggestion));
  }
  return [...byKey.values()];
}

/** Jour du lecteur, `AAAA-MM-JJ`. */
export const localToday = () => new Date().toLocaleDateString('sv-SE');

/**
 * Sorties à venir et récentes ; `today` : `AAAA-MM-JJ`. `byDate` : à venir la
 * plus proche d'abord, récentes la dernière d'abord ; sinon l'ordre reçu.
 */
export function splitReleases(
  suggestions: readonly BookorbitSuggestion[],
  today: string,
  byDate = true,
) {
  const released = (item: BookorbitSuggestion) => item.releaseDate ?? '';
  const dated = suggestions.filter((item) => item.releaseDate !== null);
  const upcoming = dated.filter((item) => released(item) > today);
  const recent = dated.filter((item) => released(item) <= today);
  if (byDate) {
    upcoming.sort((a, b) => released(a).localeCompare(released(b)));
    recent.sort((a, b) => released(b).localeCompare(released(a)));
  }
  return { upcoming, recent };
}
