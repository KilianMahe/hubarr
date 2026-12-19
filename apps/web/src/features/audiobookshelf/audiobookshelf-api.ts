// SPDX-License-Identifier: AGPL-3.0-or-later
// Audiobookshelf (#617) : lectures des widgets « Livres audio récents » et
// « Écoute en cours » et de la tuile des Indicateurs. Le serveur garde chaque
// lecture une minute ; « Écoute en cours » est relue en cadence « lecture »
// (progression). Pages de la famille Livres (#618) : bibliothèques, parcours,
// onglet Écoute, auteurs, séries et fiches, lus à la demande (aucune relecture
// périodique). Fonctions pures testées hors composant.

import {
  audiobookshelfAuthorSchema,
  audiobookshelfAuthorsPageSchema,
  audiobookshelfBookDetailSchema,
  audiobookshelfBooksPageSchema,
  audiobookshelfLibrariesSchema,
  audiobookshelfListeningSchema,
  audiobookshelfRecentSchema,
  audiobookshelfSeriesPageSchema,
  audiobookshelfSeriesSchema,
  audiobookshelfShelvesSchema,
  audiobookshelfStatsSchema,
  type AudiobookshelfBook,
} from '@hubarr/shared';
import { keepPreviousData, useQuery } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { api } from '../../app/api/client';
import { useRefreshInterval } from '../../app/live';

export const AUDIOBOOKSHELF_KEY = ['audiobookshelf'] as const;
/** Relecture de « Écoute en cours » (la progression change en écoutant). */
export const AUDIOBOOKSHELF_LISTENING_REFRESH_MS = 60_000;

export function useAudiobookshelfRecent(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: [...AUDIOBOOKSHELF_KEY, 'recent'] as const,
    queryFn: ({ signal }) =>
      api.get('/api/audiobookshelf/recent', audiobookshelfRecentSchema, signal),
    staleTime: 60_000,
    retry: false,
    enabled: () => toValue(enabled),
  });
}

export function useAudiobookshelfListening(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: [...AUDIOBOOKSHELF_KEY, 'listening'] as const,
    queryFn: ({ signal }) =>
      api.get('/api/audiobookshelf/listening', audiobookshelfListeningSchema, signal),
    staleTime: 30_000,
    refetchInterval: useRefreshInterval('playback', AUDIOBOOKSHELF_LISTENING_REFRESH_MS),
    retry: false,
    enabled: () => toValue(enabled),
  });
}

export function useAudiobookshelfStats(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: [...AUDIOBOOKSHELF_KEY, 'stats'] as const,
    queryFn: ({ signal }) =>
      api.get('/api/audiobookshelf/stats', audiobookshelfStatsSchema, signal),
    staleTime: 5 * 60_000,
    retry: false,
    enabled: () => toValue(enabled),
  });
}

/**
 * Couverture proxifiée d'un livre (URL relative, résolue contre `<base>`),
 * `null` sans couverture : la tuile montre l'icône de casque.
 */
export function audiobookshelfCover(
  book: Pick<AudiobookshelfBook, 'id' | 'hasCover' | 'coverVersion'>,
): string | null {
  if (!book.hasCover) return null;
  const version = book.coverVersion === '' ? '' : `?t=${encodeURIComponent(book.coverVersion)}`;
  return `api/audiobookshelf/items/${encodeURIComponent(book.id)}/cover${version}`;
}

/** Portrait d'un auteur servi par Hubarr (URL relative), `null` s'il n'en a pas. */
export function audiobookshelfAuthorImage(author: {
  id: string;
  hasImage: boolean;
  imageVersion: string;
}): string | null {
  if (!author.hasImage) return null;
  const version = author.imageVersion === '' ? '' : `?t=${encodeURIComponent(author.imageVersion)}`;
  return `api/audiobookshelf/authors/${encodeURIComponent(author.id)}/image${version}`;
}

/** Couverture d'un livre connu par son seul identifiant (liste des séries). */
export function audiobookshelfCoverById(id: string | null): string | null {
  return id === null ? null : `api/audiobookshelf/items/${encodeURIComponent(id)}/cover`;
}

// ── Pages de la famille Livres (#618) ───────────────────────────────────────
// Bibliothèque, rayons, auteurs et séries gardés une minute par le serveur ;
// fiches lues à la demande.

const LIBRARY_PATH = '/api/livres/audiobookshelf';

export const audiobookshelfLibraryKeys = {
  all: () => [...AUDIOBOOKSHELF_KEY, 'library'] as const,
  libraries: () => [...AUDIOBOOKSHELF_KEY, 'library', 'libraries'] as const,
  shelves: () => [...AUDIOBOOKSHELF_KEY, 'library', 'shelves'] as const,
  books: (params: string) => [...AUDIOBOOKSHELF_KEY, 'library', 'books', params] as const,
  authors: (params: string) => [...AUDIOBOOKSHELF_KEY, 'library', 'authors', params] as const,
  seriesList: (params: string) =>
    [...AUDIOBOOKSHELF_KEY, 'library', 'series-list', params] as const,
  book: (id: string) => [...AUDIOBOOKSHELF_KEY, 'library', 'book', id] as const,
  series: (id: string) => [...AUDIOBOOKSHELF_KEY, 'library', 'series', id] as const,
  author: (id: string) => [...AUDIOBOOKSHELF_KEY, 'library', 'author', id] as const,
};

/** Chemin d'une liste avec ses critères (sans les valeurs par défaut). */
function withParams(path: string, params: URLSearchParams): string {
  const search = params.toString();
  return search === '' ? path : `${path}?${search}`;
}

export function useAudiobookshelfLibraries() {
  return useQuery({
    queryKey: audiobookshelfLibraryKeys.libraries(),
    queryFn: ({ signal }) =>
      api.get(`${LIBRARY_PATH}/bibliotheques`, audiobookshelfLibrariesSchema, signal),
    staleTime: 5 * 60_000,
    retry: false,
  });
}

export function useAudiobookshelfShelves() {
  return useQuery({
    queryKey: audiobookshelfLibraryKeys.shelves(),
    queryFn: ({ signal }) => api.get(`${LIBRARY_PATH}/ecoute`, audiobookshelfShelvesSchema, signal),
    staleTime: 60_000,
    retry: false,
  });
}

/** Parcours : `params` sans les valeurs par défaut (`audiobookshelfApiParams`). */
export function useAudiobookshelfBooks(params: MaybeRefOrGetter<URLSearchParams>) {
  return useQuery({
    queryKey: computed(() => audiobookshelfLibraryKeys.books(toValue(params).toString())),
    queryFn: ({ signal }) =>
      api.get(withParams(LIBRARY_PATH, toValue(params)), audiobookshelfBooksPageSchema, signal),
    placeholderData: keepPreviousData,
    retry: false,
  });
}

/** Onglet Auteurs : `params` sans les valeurs par défaut (`groupsApiParams`). */
export function useAudiobookshelfAuthors(
  params: MaybeRefOrGetter<URLSearchParams>,
  enabled: MaybeRefOrGetter<boolean> = true,
) {
  return useQuery({
    queryKey: computed(() => audiobookshelfLibraryKeys.authors(toValue(params).toString())),
    queryFn: ({ signal }) =>
      api.get(
        withParams(`${LIBRARY_PATH}/auteurs`, toValue(params)),
        audiobookshelfAuthorsPageSchema,
        signal,
      ),
    enabled: () => toValue(enabled),
    placeholderData: keepPreviousData,
    retry: false,
  });
}

/** Onglet Séries : `params` sans les valeurs par défaut (`groupsApiParams`). */
export function useAudiobookshelfSeriesList(
  params: MaybeRefOrGetter<URLSearchParams>,
  enabled: MaybeRefOrGetter<boolean> = true,
) {
  return useQuery({
    queryKey: computed(() => audiobookshelfLibraryKeys.seriesList(toValue(params).toString())),
    queryFn: ({ signal }) =>
      api.get(
        withParams(`${LIBRARY_PATH}/series`, toValue(params)),
        audiobookshelfSeriesPageSchema,
        signal,
      ),
    enabled: () => toValue(enabled),
    placeholderData: keepPreviousData,
    retry: false,
  });
}

export function useAudiobookshelfBook(id: MaybeRefOrGetter<string>) {
  return useQuery({
    queryKey: computed(() => audiobookshelfLibraryKeys.book(toValue(id))),
    queryFn: ({ signal }) =>
      api.get(
        `${LIBRARY_PATH}/${encodeURIComponent(toValue(id))}`,
        audiobookshelfBookDetailSchema,
        signal,
      ),
    enabled: () => toValue(id) !== '',
    retry: false,
  });
}

export function useAudiobookshelfSeries(id: MaybeRefOrGetter<string>) {
  return useQuery({
    queryKey: computed(() => audiobookshelfLibraryKeys.series(toValue(id))),
    queryFn: ({ signal }) =>
      api.get(
        `${LIBRARY_PATH}/series/${encodeURIComponent(toValue(id))}`,
        audiobookshelfSeriesSchema,
        signal,
      ),
    enabled: () => toValue(id) !== '',
    retry: false,
  });
}

export function useAudiobookshelfAuthor(id: MaybeRefOrGetter<string>) {
  return useQuery({
    queryKey: computed(() => audiobookshelfLibraryKeys.author(toValue(id))),
    queryFn: ({ signal }) =>
      api.get(
        `${LIBRARY_PATH}/auteurs/${encodeURIComponent(toValue(id))}`,
        audiobookshelfAuthorSchema,
        signal,
      ),
    enabled: () => toValue(id) !== '',
    retry: false,
  });
}
