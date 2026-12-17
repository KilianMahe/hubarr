// SPDX-License-Identifier: AGPL-3.0-or-later
// Appels de l'API de la page Livres (`/api/livres…`, lot 36 ; séries #500 ;
// livre dans BookOrbit #528) et clés de cache
// TanStack Query. Les réponses sont validées par les schémas partagés ; le
// client gère seul le jeton CSRF des mutations.

import {
  bookAddResponseSchema,
  bookAuthorDetailSchema,
  bookAuthorsResponseSchema,
  bookDetailSchema,
  bookImagePath,
  bookLibraryResponseSchema,
  bookLookupResponseSchema,
  bookOptionsSchema,
  bookQueueResponseSchema,
  bookReleasesResponseSchema,
  bookSeriesDetailSchema,
  bookSeriesListResponseSchema,
  bookorbitMatchResponseSchema,
  commandStartedResponseSchema,
  movieMonitorResponseSchema,
  okResponseSchema,
  type BookAddRequest,
  type BookMediaType,
  type QueueDeleteRequest,
  type SeriesDeleteRequest,
} from '@hubarr/shared';
import { api } from '../../app/api/client';

const BASE = '/api/livres';

export const booksKeys = {
  all: () => ['chaptarr'] as const,
  library: (params: string) => ['chaptarr', 'library', params] as const,
  authors: () => ['chaptarr', 'authors'] as const,
  author: (id: number) => ['chaptarr', 'author', id] as const,
  seriesList: () => ['chaptarr', 'series'] as const,
  series: (id: number) => ['chaptarr', 'series', id] as const,
  book: (id: number) => ['chaptarr', 'book', id] as const,
  bookorbit: (id: number) => ['chaptarr', 'book', id, 'bookorbit'] as const,
  options: (mediaType: BookMediaType) => ['chaptarr', 'options', mediaType] as const,
  lookup: (term: string, mediaType: BookMediaType) =>
    ['chaptarr', 'lookup', mediaType, term] as const,
  queue: () => ['chaptarr', 'queue'] as const,
  releases: () => ['chaptarr', 'releases'] as const,
};

export const booksApi = {
  library: (params: URLSearchParams, signal?: AbortSignal) =>
    api.get(`${BASE}?${params.toString()}`, bookLibraryResponseSchema, signal),
  authors: (signal?: AbortSignal) => api.get(`${BASE}/auteurs`, bookAuthorsResponseSchema, signal),
  author: (id: number, signal?: AbortSignal) =>
    api.get(`${BASE}/auteurs/${id}`, bookAuthorDetailSchema, signal),
  seriesList: (signal?: AbortSignal) =>
    api.get(`${BASE}/series`, bookSeriesListResponseSchema, signal),
  series: (id: number, signal?: AbortSignal) =>
    api.get(`${BASE}/series/${id}`, bookSeriesDetailSchema, signal),
  book: (id: number, signal?: AbortSignal) => api.get(`${BASE}/${id}`, bookDetailSchema, signal),
  /** Le livre dans BookOrbit (#528), `match: null` s'il n'y est pas. */
  bookorbit: (id: number, signal?: AbortSignal) =>
    api.get(`${BASE}/${id}/bookorbit`, bookorbitMatchResponseSchema, signal),
  options: (mediaType: BookMediaType, signal?: AbortSignal) =>
    api.get(`${BASE}/options?mediaType=${mediaType}`, bookOptionsSchema, signal),
  lookup: (term: string, mediaType: BookMediaType, signal?: AbortSignal) =>
    api.get(
      `${BASE}/lookup?term=${encodeURIComponent(term)}&mediaType=${mediaType}`,
      bookLookupResponseSchema,
      signal,
    ),
  add: (body: BookAddRequest) => api.post(`${BASE}/add`, body, bookAddResponseSchema),
  monitorBook: (id: number, monitored: boolean) =>
    api.post(`${BASE}/${id}/monitor`, { monitored }, movieMonitorResponseSchema),
  searchBook: (id: number) =>
    api.post(`${BASE}/${id}/search`, undefined, commandStartedResponseSchema),
  deleteBook: (id: number, body: SeriesDeleteRequest) =>
    api.post(`${BASE}/${id}/delete`, body, okResponseSchema),
  monitorAuthor: (id: number, mediaType: BookMediaType, monitored: boolean) =>
    api.post(`${BASE}/auteurs/${id}/monitor`, { mediaType, monitored }, movieMonitorResponseSchema),
  searchAuthor: (id: number) =>
    api.post(`${BASE}/auteurs/${id}/search`, undefined, commandStartedResponseSchema),
  refreshAuthor: (id: number) =>
    api.post(`${BASE}/auteurs/${id}/refresh`, undefined, commandStartedResponseSchema),
  deleteAuthor: (id: number, body: SeriesDeleteRequest) =>
    api.post(`${BASE}/auteurs/${id}/delete`, body, okResponseSchema),
  queue: (signal?: AbortSignal) => api.get(`${BASE}/file-attente`, bookQueueResponseSchema, signal),
  queueDelete: (id: number, body: QueueDeleteRequest) =>
    api.post(`${BASE}/file-attente/${id}/delete`, body, okResponseSchema),
  releases: (signal?: AbortSignal) =>
    api.get(`${BASE}/sorties`, bookReleasesResponseSchema, signal),
};

/**
 * Image en cache de Chaptarr, servie par le proxy de Hubarr (URL relative :
 * le front suit la balise `<base>`). `size` : variante réduite.
 */
export function bookImageUrl(
  kind: 'author' | 'book',
  id: number,
  file: string | null,
  size?: 250 | 500,
): string | null {
  return bookImagePath(kind, id, file, size);
}
