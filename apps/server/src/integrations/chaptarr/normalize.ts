// SPDX-License-Identifier: AGPL-3.0-or-later
// Normalisation des ressources Chaptarr (API v1) vers les contrats de la page
// Livres (`@hubarr/shared`, `schemas/books.ts`) : champs absents ramenés à
// `null` ou à zéro, type de média validé, images réduites à un nom de fichier
// servi par le proxy de Hubarr (jamais l'URL de l'instance ni celle d'un site
// tiers).

import {
  BOOK_IMAGE_FILE,
  isBookMediaType,
  type Book,
  type BookAuthor,
  type BookCandidate,
  type BookFile,
  type BookLookupItem,
  type BookMediaType,
  type BookQueueItem,
} from '@hubarr/shared';
import type {
  ChaptarrAuthorResource,
  ChaptarrBookFileResource,
  ChaptarrBookResource,
  ChaptarrMediaCover,
  ChaptarrProviderAmbiguityResource,
  ChaptarrQueueResource,
} from './types';

const text = (value: string | null | undefined): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value : null;
const count = (value: number | null | undefined): number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
const mediaTypeOf = (value: unknown): BookMediaType | null =>
  typeof value === 'string' && isBookMediaType(value.toLowerCase())
    ? (value.toLowerCase() as BookMediaType)
    : null;

/**
 * Nom de fichier local de la première image d'un des types demandés
 * (`/MediaCover/Books/12/cover.jpg?lastWrite=…` → `cover.jpg`, taille retirée :
 * `poster-250.jpg` → `poster.jpg`) ; `null` si
 * l'instance ne l'a pas en cache ou si le nom n'est pas de la forme attendue
 * par le proxy.
 */
export function coverFile(
  images: readonly ChaptarrMediaCover[] | null | undefined,
  coverTypes: readonly NonNullable<ChaptarrMediaCover['coverType']>[],
): string | null {
  for (const coverType of coverTypes) {
    for (const image of images ?? []) {
      if (image.coverType !== coverType || typeof image.url !== 'string') continue;
      const file = image.url.split('?')[0]?.split('/').pop() ?? '';
      // Nom de base, sans la taille éventuelle (`poster-250.jpg` → `poster.jpg`) :
      // `bookImagePath` y ajoute la variante voulue.
      return BOOK_IMAGE_FILE.test(file) ? file.replace(/-(?:250|500)(?=\.[a-z]+$)/, '') : null;
    }
  }
  return null;
}

/** Livre ; `authorNames` complète le nom de l'auteur quand la ressource ne l'inclut pas. */
export function normalizeBook(
  raw: ChaptarrBookResource,
  authorNames?: ReadonlyMap<number, string>,
): Book {
  const stats = raw.statistics;
  const authorId = raw.authorId ?? 0;
  return {
    id: raw.id ?? 0,
    authorId,
    authorName: text(raw.author?.authorName) ?? authorNames?.get(authorId) ?? null,
    title: raw.title ?? '',
    seriesTitle: text(raw.seriesTitle),
    disambiguation: text(raw.disambiguation),
    overview: text(raw.overview),
    mediaType: mediaTypeOf(raw.mediaType),
    monitored: raw.monitored ?? false,
    releaseDate: text(raw.releaseDate),
    added: text(raw.added),
    genres: (raw.genres ?? []).filter((genre) => genre !== ''),
    pageCount: count(raw.pageCount),
    durationMinutes: Math.round(count(raw.durationMinutes)),
    narrator: text(raw.narrator),
    cover: coverFile(raw.images, ['cover', 'poster']),
    foreignBookId: text(raw.foreignBookId),
    asin: text(raw.audibleASIN) ?? text(raw.asin),
    bookFileCount: count(stats?.bookFileCount),
    sizeOnDisk: count(stats?.sizeOnDisk),
    grabbed: raw.grabbed ?? false,
  };
}

/** Identifiants d'un livre pour le retrouver ailleurs (#528 : BookOrbit). */
export interface BookIdentifiers {
  asin: string | null;
  isbns: string[];
}

/**
 * ASIN et ISBN d'un livre : ceux du livre, puis ceux de ses éditions
 * (l'édition suivie d'abord), sans doublon.
 */
export function bookIdentifiers(raw: ChaptarrBookResource): BookIdentifiers {
  const editions = [...(raw.editions ?? [])].sort(
    (a, b) => Number(b.monitored ?? false) - Number(a.monitored ?? false),
  );
  const asins = [
    text(raw.audibleASIN),
    text(raw.asin),
    ...editions.flatMap((edition) => [text(edition.audibleASIN), text(edition.asin)]),
  ];
  const isbns = editions.flatMap((edition) =>
    [text(edition.isbn13), text(edition.isbn10)].flatMap((value) =>
      value === null ? [] : [value],
    ),
  );
  return {
    asin: asins.find((value) => value !== null) ?? null,
    isbns: [...new Set(isbns)],
  };
}

/**
 * Suivi d'un format de l'auteur : la valeur propre au format si Chaptarr la
 * donne, sinon `null` (format non configuré).
 */
function formatMonitored(value: boolean | null | undefined): boolean | null {
  return typeof value === 'boolean' ? value : null;
}

export function normalizeAuthor(raw: ChaptarrAuthorResource): BookAuthor {
  const stats = raw.statistics;
  const name = raw.authorName ?? '';
  return {
    id: raw.id ?? 0,
    name,
    sortName: text(raw.sortName) ?? name.toLowerCase(),
    disambiguation: text(raw.disambiguation),
    status: text(raw.status),
    ebookMonitored: formatMonitored(raw.ebookMonitored),
    audiobookMonitored: formatMonitored(raw.audiobookMonitored),
    overview: text(raw.overview),
    genres: (raw.genres ?? []).filter((genre) => genre !== ''),
    path: text(raw.path),
    poster: coverFile(raw.images, ['poster', 'headshot']),
    foreignAuthorId: text(raw.foreignAuthorId),
    added: text(raw.added),
    bookCount: count(stats?.bookCount),
    bookFileCount: count(stats?.bookFileCount),
    sizeOnDisk: count(stats?.sizeOnDisk),
    links: (raw.links ?? []).flatMap((link) =>
      typeof link.url === 'string' && link.url.startsWith('https://')
        ? [{ name: link.name ?? '', url: link.url }]
        : [],
    ),
  };
}

export function normalizeBookFile(raw: ChaptarrBookFileResource): BookFile {
  return {
    id: raw.id ?? 0,
    path: text(raw.path),
    size: count(raw.size),
    quality: text(raw.quality?.quality?.name),
    mediaType: mediaTypeOf(raw.mediaType),
    narrator: text(raw.narrator),
    dateAdded: text(raw.dateAdded),
  };
}

/**
 * Résultat de recherche ; un exemplaire déjà présent porte son `id` local
 * (`libraryId`). Sans identifiant fournisseur, le résultat est inutilisable.
 */
export function normalizeLookup(raw: ChaptarrBookResource): BookLookupItem | null {
  const foreignBookId = text(raw.foreignBookId);
  if (foreignBookId === null) return null;
  return {
    foreignBookId,
    title: raw.title ?? '',
    authorName: text(raw.author?.authorName),
    foreignAuthorId: text(raw.author?.foreignAuthorId),
    seriesTitle: text(raw.seriesTitle),
    releaseDate: text(raw.releaseDate),
    overview: text(raw.overview),
    pageCount: count(raw.pageCount),
    mediaType: (raw.id ?? 0) > 0 ? mediaTypeOf(raw.mediaType) : null,
    narrator: text(raw.narrator),
    libraryId: (raw.id ?? 0) > 0 ? (raw.id ?? null) : null,
  };
}

export function normalizeCandidates(raw: ChaptarrProviderAmbiguityResource): BookCandidate[] {
  return (raw.candidates ?? []).flatMap((candidate) =>
    typeof candidate.id === 'number' && candidate.id > 0
      ? [
          {
            id: candidate.id,
            entityType: text(candidate.entityType),
            title: candidate.title ?? '',
            authorName: text(candidate.authorName),
            mediaType: mediaTypeOf(candidate.mediaType),
            narrator: text(candidate.narrator),
            disambiguation: text(candidate.disambiguation),
            monitored: candidate.monitored ?? null,
            hasFiles: candidate.hasFiles ?? null,
          },
        ]
      : [],
  );
}

export function normalizeQueueRecord(raw: ChaptarrQueueResource): BookQueueItem {
  const size = count(raw.size);
  const left = count(raw.sizeleft);
  return {
    id: raw.id ?? 0,
    authorId: raw.authorId ?? null,
    bookId: raw.bookId ?? null,
    authorName: text(raw.author?.authorName),
    bookTitle: text(raw.book?.title),
    mediaType: mediaTypeOf(raw.book?.mediaType),
    title: raw.title ?? '',
    status: raw.status ?? 'unknown',
    trackedDownloadState: text(raw.trackedDownloadState),
    trackedDownloadStatus: text(raw.trackedDownloadStatus),
    awaitingImportConfirmation: raw.awaitingImportConfirmation ?? false,
    size,
    sizeleft: left,
    progress: size > 0 ? Math.round(((size - Math.min(left, size)) / size) * 1000) / 10 : 0,
    timeleft: text(raw.timeleft),
    estimatedCompletionTime: text(raw.estimatedCompletionTime),
    protocol: text(raw.protocol),
    downloadClient: text(raw.downloadClient),
    quality: text(raw.quality?.quality?.name),
    errorMessage: text(raw.errorMessage),
    statusMessages: (raw.statusMessages ?? []).flatMap((message) => {
      const title = text(message.title);
      return [...(title === null ? [] : [title]), ...(message.messages ?? []).filter(Boolean)];
    }),
    downloadId: text(raw.downloadId),
  };
}
