// SPDX-License-Identifier: AGPL-3.0-or-later
// Appels de l'API de la page Musique (`/api/medias/:slug/musique…`, lot 35) et
// clés de cache TanStack Query. Les réponses sont validées par les schémas
// partagés ; le client gère seul le jeton CSRF des mutations.

import {
  commandStartedResponseSchema,
  movieMonitorResponseSchema,
  musicAddResponseSchema,
  musicAlbumDetailSchema,
  musicArtistDetailSchema,
  musicLibraryResponseSchema,
  musicLookupResponseSchema,
  musicOptionsSchema,
  musicQueueResponseSchema,
  musicReleasesResponseSchema,
  okResponseSchema,
  type MusicAddRequest,
  type QueueDeleteRequest,
  type SeriesDeleteRequest,
  musicImagePath,
} from '@hubarr/shared';
import { api } from '../../app/api/client';

const base = (slug: string) => `/api/medias/${encodeURIComponent(slug)}/musique`;

export const musicKeys = {
  all: (slug: string) => ['lidarr', slug] as const,
  library: (slug: string, params: string) => ['lidarr', slug, 'library', params] as const,
  artist: (slug: string, id: number) => ['lidarr', slug, 'artist', id] as const,
  album: (slug: string, id: number) => ['lidarr', slug, 'album', id] as const,
  options: (slug: string) => ['lidarr', slug, 'options'] as const,
  lookup: (slug: string, term: string) => ['lidarr', slug, 'lookup', term] as const,
  queue: (slug: string) => ['lidarr', slug, 'queue'] as const,
  releases: (slug: string) => ['lidarr', slug, 'releases'] as const,
};

export const musicApi = {
  library: (slug: string, params: URLSearchParams, signal?: AbortSignal) =>
    api.get(`${base(slug)}?${params.toString()}`, musicLibraryResponseSchema, signal),
  artist: (slug: string, id: number, signal?: AbortSignal) =>
    api.get(`${base(slug)}/${id}`, musicArtistDetailSchema, signal),
  album: (slug: string, id: number, signal?: AbortSignal) =>
    api.get(`${base(slug)}/albums/${id}`, musicAlbumDetailSchema, signal),
  options: (slug: string, signal?: AbortSignal) =>
    api.get(`${base(slug)}/options`, musicOptionsSchema, signal),
  lookup: (slug: string, term: string, signal?: AbortSignal) =>
    api.get(
      `${base(slug)}/lookup?term=${encodeURIComponent(term)}`,
      musicLookupResponseSchema,
      signal,
    ),
  add: (slug: string, body: MusicAddRequest) =>
    api.post(`${base(slug)}/add`, body, musicAddResponseSchema),
  monitorArtist: (slug: string, id: number, monitored: boolean) =>
    api.post(`${base(slug)}/${id}/monitor`, { monitored }, movieMonitorResponseSchema),
  monitorAlbum: (slug: string, id: number, monitored: boolean) =>
    api.post(`${base(slug)}/albums/${id}/monitor`, { monitored }, movieMonitorResponseSchema),
  searchArtist: (slug: string, id: number) =>
    api.post(`${base(slug)}/${id}/search`, undefined, commandStartedResponseSchema),
  refreshArtist: (slug: string, id: number) =>
    api.post(`${base(slug)}/${id}/refresh`, undefined, commandStartedResponseSchema),
  searchAlbum: (slug: string, id: number) =>
    api.post(`${base(slug)}/albums/${id}/search`, undefined, commandStartedResponseSchema),
  deleteArtist: (slug: string, id: number, body: SeriesDeleteRequest) =>
    api.post(`${base(slug)}/${id}/delete`, body, okResponseSchema),
  queue: (slug: string, signal?: AbortSignal) =>
    api.get(`${base(slug)}/file-attente`, musicQueueResponseSchema, signal),
  queueDelete: (slug: string, id: number, body: QueueDeleteRequest) =>
    api.post(`${base(slug)}/file-attente/${id}/delete`, body, okResponseSchema),
  releases: (slug: string, signal?: AbortSignal) =>
    api.get(`${base(slug)}/sorties`, musicReleasesResponseSchema, signal),
};

/**
 * Image en cache de l'instance, servie par le proxy de Hubarr (URL relative :
 * le front suit la balise `<base>`). `size` : variante réduite de Lidarr.
 */
export function musicImageUrl(
  slug: string,
  kind: 'artist' | 'album',
  id: number,
  file: string | null,
  size?: 250 | 500,
): string | null {
  return musicImagePath(slug, kind, id, file, size);
}
