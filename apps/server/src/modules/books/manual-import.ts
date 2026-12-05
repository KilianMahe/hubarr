// SPDX-License-Identifier: AGPL-3.0-or-later
// Import manuel Chaptarr (lot 36d), en fonctions pures : réduction de l'aperçu
// de Chaptarr (`/api/v1/manualimport`) et fichiers de la commande `ManualImport`.
//
// Règle du lot, celle de Lidarr : seuls les fichiers que Chaptarr a lui-même
// identifiés sont importés — auteur, livre et édition connus, aucun motif de
// refus. Hubarr ne corrige jamais cette correspondance ; chaque import repart
// d'un aperçu relu juste avant (revalidation par Chaptarr).

import { isBookMediaType, type BookManualImportFile, type BookMediaType } from '@hubarr/shared';
import type { ChaptarrManualImportResource } from '../../integrations/chaptarr/types';

const positive = (value: number | null | undefined): number | null =>
  typeof value === 'number' && value > 0 ? value : null;

const baseName = (path: string): string => path.split(/[\\/]/).pop() ?? path;

const mediaTypeOf = (value: unknown): BookMediaType | null =>
  typeof value === 'string' && isBookMediaType(value.toLowerCase())
    ? (value.toLowerCase() as BookMediaType)
    : null;

export const bookRejectionsOf = (resource: ChaptarrManualImportResource): string[] =>
  (resource.rejections ?? []).flatMap((rejection) => (rejection.reason ? [rejection.reason] : []));

/** Édition retenue par Chaptarr (celle de l'aperçu, sinon l'édition jointe). */
export const editionIdOf = (resource: ChaptarrManualImportResource): number | null =>
  positive(resource.editionId) ?? positive(resource.edition?.id);

/** Fichier entièrement identifié par Chaptarr, sans refus. */
export function isBookIdentified(resource: ChaptarrManualImportResource): boolean {
  return (
    typeof resource.path === 'string' &&
    resource.path !== '' &&
    positive(resource.author?.id) !== null &&
    positive(resource.book?.id) !== null &&
    editionIdOf(resource) !== null &&
    bookRejectionsOf(resource).length === 0
  );
}

/** Fichier de l'aperçu, pour l'affichage. */
export function normalizeBookPreview(resource: ChaptarrManualImportResource): BookManualImportFile {
  const path = resource.path ?? '';
  const authorId = positive(resource.author?.id);
  const bookId = positive(resource.book?.id);
  const release = resource.book?.releaseDate;
  return {
    path,
    name: resource.name ?? baseName(path),
    size: typeof resource.size === 'number' ? resource.size : 0,
    quality: resource.quality?.quality?.name ?? null,
    rejections: bookRejectionsOf(resource),
    author: authorId === null ? null : { id: authorId, name: resource.author?.authorName ?? '' },
    book:
      bookId === null
        ? null
        : {
            id: bookId,
            title: resource.book?.title ?? '',
            year: typeof release === 'string' ? Number(release.slice(0, 4)) || null : null,
            mediaType: mediaTypeOf(resource.book?.mediaType),
          },
    importable: isBookIdentified(resource),
  };
}

/** Fichier de la commande `ManualImport`, repris tel quel de l'aperçu de Chaptarr. */
export function bookImportFile(
  resource: ChaptarrManualImportResource,
  downloadId: string | null,
): Record<string, unknown> {
  return {
    path: resource.path,
    authorId: resource.author?.id,
    bookId: resource.book?.id,
    editionId: editionIdOf(resource),
    ...(resource.foreignEditionId ? { foreignEditionId: resource.foreignEditionId } : {}),
    quality: resource.quality,
    releaseGroup: resource.releaseGroup ?? null,
    indexerFlags: resource.indexerFlags ?? 0,
    downloadId: downloadId ?? resource.downloadId ?? null,
    disableReleaseSwitching: resource.disableReleaseSwitching ?? false,
  };
}
