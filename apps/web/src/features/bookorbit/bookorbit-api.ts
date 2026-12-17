// SPDX-License-Identifier: AGPL-3.0-or-later
// BookOrbit (#507) : lectures des widgets « Livres récents » et « Lecture en
// cours » et de la tuile des Indicateurs, puis des pages BookOrbit de la
// famille Livres (#508). Le serveur garde chaque lecture des widgets une minute ;
// « Lecture en cours » est relue en cadence « lecture » (progression).
// Fonctions pures testées hors composant.

import {
  bookorbitAuthorSchema,
  bookorbitAuthorsPageSchema,
  bookorbitBookDetailSchema,
  bookorbitBooksPageSchema,
  bookorbitLibrariesSchema,
  bookorbitReadingSchema,
  bookorbitRecentSchema,
  bookorbitSeriesPageSchema,
  bookorbitSeriesSchema,
  bookorbitShelvesSchema,
  bookorbitStatsSchema,
  type BookorbitBook,
} from '@hubarr/shared';
import { keepPreviousData, useQuery } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { api } from '../../app/api/client';
import { useRefreshInterval } from '../../app/live';

export const BOOKORBIT_KEY = ['bookorbit'] as const;
/** Relecture de « Lecture en cours » (la progression change en lisant). */
export const BOOKORBIT_READING_REFRESH_MS = 60_000;

export function useBookorbitRecent(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: [...BOOKORBIT_KEY, 'recent'] as const,
    queryFn: ({ signal }) => api.get('/api/bookorbit/recent', bookorbitRecentSchema, signal),
    staleTime: 60_000,
    retry: false,
    enabled: () => toValue(enabled),
  });
}

export function useBookorbitReading(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: [...BOOKORBIT_KEY, 'reading'] as const,
    queryFn: ({ signal }) => api.get('/api/bookorbit/reading', bookorbitReadingSchema, signal),
    staleTime: 30_000,
    refetchInterval: useRefreshInterval('playback', BOOKORBIT_READING_REFRESH_MS),
    retry: false,
    enabled: () => toValue(enabled),
  });
}

export function useBookorbitStats(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: [...BOOKORBIT_KEY, 'stats'] as const,
    queryFn: ({ signal }) => api.get('/api/bookorbit/stats', bookorbitStatsSchema, signal),
    staleTime: 5 * 60_000,
    retry: false,
    enabled: () => toValue(enabled),
  });
}

/**
 * Miniature proxifiée d'un livre (URL relative, résolue contre `<base>`),
 * `null` sans couverture : la tuile montre l'icône du type de livre.
 */
export function bookorbitCover(book: Pick<BookorbitBook, 'id' | 'hasCover' | 'coverVersion'>) {
  if (!book.hasCover) return null;
  const version = book.coverVersion === '' ? '' : `?t=${encodeURIComponent(book.coverVersion)}`;
  return `api/bookorbit/books/${String(book.id)}/thumbnail${version}`;
}

/** Auteurs d'un livre, joints (« Jane Austen, … »), `null` s'il n'en a pas. */
export function bookorbitAuthors(book: Pick<BookorbitBook, 'authors'>): string | null {
  return book.authors.length === 0 ? null : book.authors.join(', ');
}

// ── Pages BookOrbit de la famille Livres (#508) ─────────────────────────────
// Bibliothèques et rayons gardés une minute par le serveur ; parcours, listes
// et fiches lus à la demande (aucune relecture périodique).

const LIBRARY_PATH = '/api/livres/bookorbit';

export const bookorbitLibraryKeys = {
  all: () => [...BOOKORBIT_KEY, 'library'] as const,
  libraries: () => [...BOOKORBIT_KEY, 'library', 'libraries'] as const,
  shelves: () => [...BOOKORBIT_KEY, 'library', 'shelves'] as const,
  books: (params: string) => [...BOOKORBIT_KEY, 'library', 'books', params] as const,
  authors: (params: string) => [...BOOKORBIT_KEY, 'library', 'authors', params] as const,
  seriesList: (params: string) => [...BOOKORBIT_KEY, 'library', 'series-list', params] as const,
  book: (id: number) => [...BOOKORBIT_KEY, 'library', 'book', id] as const,
  series: (id: number) => [...BOOKORBIT_KEY, 'library', 'series', id] as const,
  author: (id: number) => [...BOOKORBIT_KEY, 'library', 'author', id] as const,
};

export function useBookorbitLibraries() {
  return useQuery({
    queryKey: bookorbitLibraryKeys.libraries(),
    queryFn: ({ signal }) =>
      api.get(`${LIBRARY_PATH}/bibliotheques`, bookorbitLibrariesSchema, signal),
    staleTime: 5 * 60_000,
    retry: false,
  });
}

export function useBookorbitShelves() {
  return useQuery({
    queryKey: bookorbitLibraryKeys.shelves(),
    queryFn: ({ signal }) => api.get(`${LIBRARY_PATH}/lecture`, bookorbitShelvesSchema, signal),
    staleTime: 60_000,
    retry: false,
  });
}

/** Parcours : `params` sans les valeurs par défaut (`bookorbitApiParams`). */
export function useBookorbitBooks(params: MaybeRefOrGetter<URLSearchParams>) {
  return useQuery({
    queryKey: computed(() => bookorbitLibraryKeys.books(toValue(params).toString())),
    queryFn: ({ signal }) => {
      const search = toValue(params).toString();
      return api.get(
        search === '' ? LIBRARY_PATH : `${LIBRARY_PATH}?${search}`,
        bookorbitBooksPageSchema,
        signal,
      );
    },
    placeholderData: keepPreviousData,
    retry: false,
  });
}

/** Onglet Auteurs : `params` sans les valeurs par défaut (`groupsApiParams`). */
export function useBookorbitAuthors(
  params: MaybeRefOrGetter<URLSearchParams>,
  enabled: MaybeRefOrGetter<boolean> = true,
) {
  return useQuery({
    queryKey: computed(() => bookorbitLibraryKeys.authors(toValue(params).toString())),
    queryFn: ({ signal }) => {
      const search = toValue(params).toString();
      const path = `${LIBRARY_PATH}/auteurs`;
      return api.get(
        search === '' ? path : `${path}?${search}`,
        bookorbitAuthorsPageSchema,
        signal,
      );
    },
    enabled: () => toValue(enabled),
    placeholderData: keepPreviousData,
    retry: false,
  });
}

/** Onglet Séries : `params` sans les valeurs par défaut (`groupsApiParams`). */
export function useBookorbitSeriesList(
  params: MaybeRefOrGetter<URLSearchParams>,
  enabled: MaybeRefOrGetter<boolean> = true,
) {
  return useQuery({
    queryKey: computed(() => bookorbitLibraryKeys.seriesList(toValue(params).toString())),
    queryFn: ({ signal }) => {
      const search = toValue(params).toString();
      const path = `${LIBRARY_PATH}/series`;
      return api.get(search === '' ? path : `${path}?${search}`, bookorbitSeriesPageSchema, signal);
    },
    enabled: () => toValue(enabled),
    placeholderData: keepPreviousData,
    retry: false,
  });
}

/** Portrait d'un auteur servi par Hubarr (URL relative), `null` s'il n'en a pas. */
export function bookorbitAuthorImage(author: { id: number; hasImage: boolean }): string | null {
  return author.hasImage ? `api/bookorbit/authors/${String(author.id)}/thumbnail` : null;
}

/** Couverture d'un livre connu par son seul identifiant (listes d'auteurs et de séries). */
export function bookorbitCoverById(id: number | null): string | null {
  return id === null ? null : `api/bookorbit/books/${String(id)}/thumbnail`;
}

export function useBookorbitBook(id: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => bookorbitLibraryKeys.book(toValue(id))),
    queryFn: ({ signal }) =>
      api.get(`${LIBRARY_PATH}/${String(toValue(id))}`, bookorbitBookDetailSchema, signal),
    enabled: () => toValue(id) > 0,
    retry: false,
  });
}

export function useBookorbitSeries(id: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => bookorbitLibraryKeys.series(toValue(id))),
    queryFn: ({ signal }) =>
      api.get(`${LIBRARY_PATH}/series/${String(toValue(id))}`, bookorbitSeriesSchema, signal),
    enabled: () => toValue(id) > 0,
    retry: false,
  });
}

export function useBookorbitAuthor(id: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => bookorbitLibraryKeys.author(toValue(id))),
    queryFn: ({ signal }) =>
      api.get(`${LIBRARY_PATH}/auteurs/${String(toValue(id))}`, bookorbitAuthorSchema, signal),
    enabled: () => toValue(id) > 0,
    retry: false,
  });
}
