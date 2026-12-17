// SPDX-License-Identifier: AGPL-3.0-or-later
// Normalisation des réponses de BookOrbit (#507), API v3.12 relevée sur une
// instance de test : les réponses ne sont pas décrites par la spécification
// et l'API n'est pas déclarée stable. Lecture tolérante (champs inconnus
// ignorés, champs absents par défaut) ; une forme vraiment inattendue (pas de
// liste de livres) lève `invalid_response`.

import { isBookorbitAudioFormat, type BookorbitBook, type BookorbitStats } from '@hubarr/shared';
import { UpstreamError } from '../http';

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const text = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : null;

export const num = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

export function invalid(path: string): UpstreamError {
  return new UpstreamError('invalid_response', {
    service: 'bookorbit',
    path,
    message: 'unexpected BookOrbit response',
  });
}

/** Format du fichier principal d'une carte de livre (`files[role=primary]`). */
export function primaryFormat(files: unknown): string | null {
  if (!Array.isArray(files)) return null;
  const records = files.filter(isRecord);
  const primary = records.find((file) => file.role === 'primary') ?? records[0];
  const format = primary === undefined ? null : text(primary.format);
  return format === null ? null : format.toLowerCase();
}

export function progressOf(value: unknown): number | null {
  const progress = num(value);
  return progress === null ? null : Math.min(100, Math.max(0, progress));
}

/**
 * Carte de livre d'un rayon (`BookCard`) ; `null` si elle est inutilisable
 * (sans identifiant) ou si le livre a disparu du disque (`status: missing`).
 */
export function normalizeBookCard(raw: unknown): BookorbitBook | null {
  if (!isRecord(raw)) return null;
  const id = num(raw.id);
  if (id === null || !Number.isInteger(id)) return null;
  const status = text(raw.status);
  if (status !== null && status !== 'present') return null;
  const format = primaryFormat(raw.files);
  const readStatus = isRecord(raw.readStatus) ? raw.readStatus : null;
  return {
    id,
    title: text(raw.title) ?? `#${String(id)}`,
    authors: Array.isArray(raw.authors)
      ? raw.authors.flatMap((author) => {
          const name = text(author);
          return name === null ? [] : [name];
        })
      : [],
    format,
    kind: isBookorbitAudioFormat(format) ? 'audiobook' : 'ebook',
    progress: progressOf(raw.readingProgress),
    hasCover: raw.hasCover === true,
    coverVersion: text(raw.coverVersion) ?? '',
    addedAt: text(raw.addedAt),
    readAt: readStatus === null ? null : text(readStatus.updatedAt),
  };
}

/** Rayon du tableau de bord (`{ books, total }`) en livres normalisés. */
export function normalizeScroller(raw: unknown, path: string): BookorbitBook[] {
  if (!isRecord(raw) || !Array.isArray(raw.books)) throw invalid(path);
  return raw.books.flatMap((book) => {
    const normalized = normalizeBookCard(book);
    return normalized === null ? [] : [normalized];
  });
}

/**
 * Lectures et écoutes en cours réunies, la plus récemment lue d'abord, sans
 * doublon (un livre à la fois lu et écouté n'apparaît qu'une fois).
 */
export function mergeReading<T extends BookorbitBook>(
  reading: readonly T[],
  listening: readonly T[],
  limit: number,
): T[] {
  const seen = new Set<number>();
  const merged: T[] = [];
  for (const book of [...reading, ...listening]) {
    if (seen.has(book.id)) continue;
    seen.add(book.id);
    merged.push(book);
  }
  merged.sort((a, b) => (b.readAt ?? '').localeCompare(a.readAt ?? ''));
  return merged.slice(0, limit);
}

/** Identifiants des bibliothèques visibles (`GET /libraries`). */
export function libraryIds(raw: unknown, path: string): number[] {
  if (!Array.isArray(raw)) throw invalid(path);
  return raw.flatMap((library) => {
    const id = isRecord(library) ? num(library.id) : null;
    return id === null ? [] : [id];
  });
}

export interface LibraryStats {
  totalBooks: number;
  totalSizeBytes: number;
  /** Livres par format de leur fichier principal. */
  formatCounts: Record<string, number>;
}

/** Statistiques d'une bibliothèque (`GET /libraries/{id}/stats`). */
export function normalizeLibraryStats(raw: unknown, path: string): LibraryStats {
  if (!isRecord(raw)) throw invalid(path);
  const formatCounts: Record<string, number> = {};
  if (isRecord(raw.formatCounts)) {
    for (const [format, count] of Object.entries(raw.formatCounts)) {
      const value = num(count);
      if (value !== null) formatCounts[format.toLowerCase()] = value;
    }
  }
  return {
    totalBooks: num(raw.totalBooks) ?? 0,
    totalSizeBytes: num(raw.totalSizeBytes) ?? 0,
    formatCounts,
  };
}

/** Chiffres des bibliothèques réunis : les livres audio d'après leur format principal. */
export function sumStats(stats: readonly LibraryStats[]): BookorbitStats {
  let books = 0;
  let audiobooks = 0;
  let sizeBytes = 0;
  for (const library of stats) {
    books += library.totalBooks;
    sizeBytes += library.totalSizeBytes;
    for (const [format, count] of Object.entries(library.formatCounts)) {
      if (isBookorbitAudioFormat(format)) audiobooks += count;
    }
  }
  audiobooks = Math.min(audiobooks, books);
  return {
    libraries: stats.length,
    books,
    ebooks: books - audiobooks,
    audiobooks,
    sizeBytes,
  };
}

/** Version installée (`GET /app-info`, `v3.12.0`), `null` si elle manque. */
export function versionOf(raw: unknown): string | null {
  return isRecord(raw) ? text(raw.version) : null;
}
