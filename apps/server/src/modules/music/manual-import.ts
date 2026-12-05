// SPDX-License-Identifier: AGPL-3.0-or-later
// Import manuel Lidarr (lot 35d), en fonctions pures : réduction de l'aperçu
// de Lidarr (`/api/v1/manualimport`) et fichiers de la commande `ManualImport`.
//
// Règle du lot : seuls les fichiers que Lidarr a lui-même identifiés sont
// importés — artiste, album, édition et pistes connus, aucun motif de refus.
// Hubarr ne corrige jamais cette correspondance ; chaque import repart d'un
// aperçu relu juste avant (revalidation par Lidarr).

import type { MusicManualImportFile } from '@hubarr/shared';
import type { LidarrManualImportResource } from '../../integrations/lidarr/types';

const positive = (value: number | null | undefined): number | null =>
  typeof value === 'number' && value > 0 ? value : null;

const baseName = (path: string): string => path.split(/[\\/]/).pop() ?? path;

export const rejectionsOf = (resource: LidarrManualImportResource): string[] =>
  (resource.rejections ?? []).flatMap((rejection) => (rejection.reason ? [rejection.reason] : []));

/** Pistes reconnues (identifiants strictement positifs). */
export const trackIdsOf = (resource: LidarrManualImportResource): number[] =>
  (resource.tracks ?? []).flatMap((track) => {
    const id = positive(track.id);
    return id === null ? [] : [id];
  });

/** Fichier entièrement identifié par Lidarr, sans refus. */
export function isIdentified(resource: LidarrManualImportResource): boolean {
  return (
    typeof resource.path === 'string' &&
    resource.path !== '' &&
    positive(resource.artist?.id) !== null &&
    positive(resource.album?.id) !== null &&
    positive(resource.albumReleaseId) !== null &&
    trackIdsOf(resource).length > 0 &&
    rejectionsOf(resource).length === 0
  );
}

/** Fichier de l'aperçu, pour l'affichage. */
export function normalizeMusicPreview(resource: LidarrManualImportResource): MusicManualImportFile {
  const path = resource.path ?? '';
  const artistId = positive(resource.artist?.id);
  const albumId = positive(resource.album?.id);
  const release = resource.album?.releaseDate;
  return {
    path,
    name: resource.name ?? baseName(path),
    size: typeof resource.size === 'number' ? resource.size : 0,
    quality: resource.quality?.quality?.name ?? null,
    rejections: rejectionsOf(resource),
    artist: artistId === null ? null : { id: artistId, name: resource.artist?.artistName ?? '' },
    album:
      albumId === null
        ? null
        : {
            id: albumId,
            title: resource.album?.title ?? '',
            year: typeof release === 'string' ? Number(release.slice(0, 4)) || null : null,
          },
    tracks: (resource.tracks ?? []).flatMap((track) => {
      const id = positive(track.id);
      return id === null
        ? []
        : [{ id, trackNumber: track.trackNumber ?? null, title: track.title ?? null }];
    }),
    importable: isIdentified(resource),
  };
}

/** Fichier de la commande `ManualImport`, repris tel quel de l'aperçu de Lidarr. */
export function musicImportFile(
  resource: LidarrManualImportResource,
  downloadId: string | null,
): Record<string, unknown> {
  return {
    path: resource.path,
    artistId: resource.artist?.id,
    albumId: resource.album?.id,
    albumReleaseId: resource.albumReleaseId,
    trackIds: trackIdsOf(resource),
    quality: resource.quality,
    indexerFlags: resource.indexerFlags ?? 0,
    downloadId: downloadId ?? resource.downloadId ?? null,
    disableReleaseSwitching: resource.disableReleaseSwitching ?? false,
  };
}
