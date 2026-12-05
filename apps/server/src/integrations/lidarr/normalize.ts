// SPDX-License-Identifier: AGPL-3.0-or-later
// Normalisation des ressources Lidarr (API v1) vers les contrats de la page
// Musique (`@hubarr/shared`, `schemas/music.ts`) : champs absents ramenés à
// `null` ou à zéro, images réduites à un nom de fichier servi par le proxy de
// Hubarr (jamais l'URL de l'instance ni celle d'un site tiers).

import {
  MUSIC_IMAGE_FILE,
  type MusicAlbum,
  type MusicAlbumRef,
  type MusicArtist,
  type MusicLookupArtist,
  type MusicQueueItem,
  type MusicTrack,
} from '@hubarr/shared';
import type {
  LidarrAlbumResource,
  LidarrArtistResource,
  LidarrMediaCover,
  LidarrQueueResource,
  LidarrTrackFileResource,
  LidarrTrackResource,
} from './types';

const text = (value: string | null | undefined): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value : null;
const count = (value: number | null | undefined): number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;

/**
 * Nom de fichier local de la première image du type demandé
 * (`/MediaCover/12/poster.jpg?lastWrite=…` → `poster.jpg`) ; `null` si
 * l'instance ne l'a pas en cache (image seulement distante) ou si le nom
 * n'est pas de la forme attendue par le proxy.
 */
export function coverFile(
  images: readonly LidarrMediaCover[] | null | undefined,
  coverType: LidarrMediaCover['coverType'],
): string | null {
  for (const image of images ?? []) {
    if (image.coverType !== coverType || typeof image.url !== 'string') continue;
    const file = image.url.split('?')[0]?.split('/').pop() ?? '';
    return MUSIC_IMAGE_FILE.test(file) ? file : null;
  }
  return null;
}

function albumRef(album: LidarrAlbumResource | null | undefined): MusicAlbumRef | null {
  if (album?.id === undefined || album.id <= 0) return null;
  return { id: album.id, title: album.title ?? '', releaseDate: text(album.releaseDate) };
}

export function normalizeArtist(raw: LidarrArtistResource): MusicArtist {
  const stats = raw.statistics;
  const name = raw.artistName ?? '';
  return {
    id: raw.id ?? 0,
    name,
    sortName: text(raw.sortName) ?? name.toLowerCase(),
    disambiguation: text(raw.disambiguation),
    artistType: text(raw.artistType),
    status: text(raw.status),
    monitored: raw.monitored ?? false,
    overview: text(raw.overview),
    genres: (raw.genres ?? []).filter((genre) => genre !== ''),
    path: text(raw.path),
    qualityProfileId: raw.qualityProfileId ?? null,
    metadataProfileId: raw.metadataProfileId ?? null,
    foreignArtistId: text(raw.foreignArtistId),
    added: text(raw.added),
    poster: coverFile(raw.images, 'poster'),
    fanart: coverFile(raw.images, 'fanart'),
    albumCount: count(stats?.albumCount),
    trackFileCount: count(stats?.trackFileCount),
    trackCount: count(stats?.trackCount),
    totalTrackCount: count(stats?.totalTrackCount),
    sizeOnDisk: count(stats?.sizeOnDisk),
    nextAlbum: albumRef(raw.nextAlbum),
    lastAlbum: albumRef(raw.lastAlbum),
    links: (raw.links ?? []).flatMap((link) =>
      typeof link.url === 'string' && link.url.startsWith('https://')
        ? [{ name: link.name ?? '', url: link.url }]
        : [],
    ),
  };
}

export function normalizeAlbum(raw: LidarrAlbumResource): MusicAlbum {
  const stats = raw.statistics;
  return {
    id: raw.id ?? 0,
    artistId: raw.artistId ?? 0,
    artistName: text(raw.artist?.artistName),
    title: raw.title ?? '',
    disambiguation: text(raw.disambiguation),
    albumType: text(raw.albumType),
    secondaryTypes: (raw.secondaryTypes ?? []).filter((type) => type !== ''),
    releaseDate: text(raw.releaseDate),
    monitored: raw.monitored ?? false,
    overview: text(raw.overview),
    genres: (raw.genres ?? []).filter((genre) => genre !== ''),
    cover: coverFile(raw.images, 'cover'),
    duration: count(raw.duration),
    trackCount: count(stats?.trackCount),
    trackFileCount: count(stats?.trackFileCount),
    totalTrackCount: count(stats?.totalTrackCount),
    sizeOnDisk: count(stats?.sizeOnDisk),
    foreignAlbumId: text(raw.foreignAlbumId),
  };
}

/** Pistes d'un album, avec la qualité et la taille de leur fichier. */
export function normalizeTracks(
  tracks: readonly LidarrTrackResource[],
  files: readonly LidarrTrackFileResource[],
): MusicTrack[] {
  const byId = new Map(files.map((file) => [file.id, file]));
  return tracks
    .map((track): MusicTrack => {
      const file = track.trackFileId ? byId.get(track.trackFileId) : undefined;
      return {
        id: track.id ?? 0,
        title: track.title ?? '',
        trackNumber: text(track.trackNumber) ?? String(track.absoluteTrackNumber ?? ''),
        absoluteTrackNumber: count(track.absoluteTrackNumber),
        mediumNumber: count(track.mediumNumber) || 1,
        duration: count(track.duration),
        explicit: track.explicit ?? false,
        hasFile: track.hasFile ?? false,
        quality: text(file?.quality?.quality?.name),
        size: file?.size ?? null,
      };
    })
    .sort(
      (a, b) => a.mediumNumber - b.mediumNumber || a.absoluteTrackNumber - b.absoluteTrackNumber,
    );
}

export function normalizeLookup(
  raw: LidarrArtistResource,
  libraryIds: ReadonlyMap<string, number>,
): MusicLookupArtist | null {
  const foreignArtistId = text(raw.foreignArtistId);
  if (foreignArtistId === null) return null;
  return {
    foreignArtistId,
    name: raw.artistName ?? '',
    disambiguation: text(raw.disambiguation),
    artistType: text(raw.artistType),
    overview: text(raw.overview),
    genres: (raw.genres ?? []).filter((genre) => genre !== ''),
    libraryId: (raw.id ?? 0) > 0 ? (raw.id ?? null) : (libraryIds.get(foreignArtistId) ?? null),
  };
}

export function normalizeQueueRecord(raw: LidarrQueueResource): MusicQueueItem {
  const size = count(raw.size);
  const left = count(raw.sizeleft);
  return {
    id: raw.id ?? 0,
    artistId: raw.artistId ?? null,
    albumId: raw.albumId ?? null,
    artistName: text(raw.artist?.artistName),
    albumTitle: text(raw.album?.title),
    title: raw.title ?? '',
    status: raw.status ?? 'unknown',
    trackedDownloadState: text(raw.trackedDownloadState),
    trackedDownloadStatus: text(raw.trackedDownloadStatus),
    size,
    sizeleft: left,
    progress: size > 0 ? Math.round(((size - Math.min(left, size)) / size) * 1000) / 10 : 0,
    timeleft: text(raw.timeleft),
    estimatedCompletionTime: text(raw.estimatedCompletionTime),
    protocol: text(raw.protocol),
    downloadClient: text(raw.downloadClient),
    quality: text(raw.quality?.quality?.name),
    errorMessage: text(raw.errorMessage),
    downloadId: text(raw.downloadId),
    statusMessages: (raw.statusMessages ?? []).flatMap((message) => {
      const title = text(message.title);
      return [...(title === null ? [] : [title]), ...(message.messages ?? []).filter(Boolean)];
    }),
  };
}
