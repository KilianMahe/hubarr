// SPDX-License-Identifier: AGPL-3.0-or-later
// Normalisation des réponses d'Audiobookshelf pour les widgets de l'accueil
// (#617), relevées sur Audiobookshelf 2.39 : bibliothèques (`/api/libraries`),
// livres d'une bibliothèque (`/api/libraries/{id}/items`, format réduit),
// écoutes en cours (`/api/me/items-in-progress`) et progression du compte de
// la clé (`mediaProgress` de `/api/me`). Seuls les livres audio comptent : les
// bibliothèques de podcasts, les livres sans fichier audio (ebook seul) et
// ceux dont les fichiers manquent sont écartés. Aucun chemin du serveur
// (`path`, `relPath`, `coverPath`) n'en sort. Fonctions pures, testées seules.
// Les pages de la famille Livres (#618) s'appuient sur les mêmes fonctions
// (`library.ts`).

import type { AudiobookshelfBook } from '@hubarr/shared';
import { UpstreamError } from '../http';

/** Livres gardés par widget (comme les rangées de BookOrbit). */
export const AUDIOBOOKSHELF_SHELF_LIMIT = 20;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

export function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** Date ISO d'un horodatage en millisecondes, `null` sans date lisible. */
export function isoOf(ms: unknown): string | null {
  const value = num(ms);
  return value === null || value <= 0 ? null : new Date(value).toISOString();
}

export function invalid(path: string): UpstreamError {
  return new UpstreamError('invalid_response', {
    service: 'audiobookshelf',
    path,
    message: 'unexpected Audiobookshelf response',
  });
}

/** Identifiant accepté par le contrat (placé ensuite dans le chemin de la couverture). */
export const ID = /^[A-Za-z0-9_-]{1,64}$/;

/** Bibliothèque de livres visible par la clé. */
export interface AudiobookshelfLibraryInfo {
  id: string;
  name: string;
  /** Couvertures carrées (`settings.coverAspectRatio` à 1), sinon en portrait. */
  squareCovers: boolean;
}

/**
 * Bibliothèques de livres (`mediaType: book`) de `GET /api/libraries` ; celles
 * de podcasts sont ignorées. Audiobookshelf répond `{ libraries: […] }`, les
 * versions anciennes une liste nue.
 */
export function bookLibraries(raw: unknown, path: string): AudiobookshelfLibraryInfo[] {
  const list = isRecord(raw) ? raw.libraries : raw;
  if (!Array.isArray(list)) throw invalid(path);
  return list.flatMap((library) => {
    if (!isRecord(library) || library.mediaType !== 'book') return [];
    const id = text(library.id);
    if (id === null || !ID.test(id)) return [];
    const settings = isRecord(library.settings) ? library.settings : {};
    return [{ id, name: text(library.name) ?? id, squareCovers: settings.coverAspectRatio === 1 }];
  });
}

/** Progression d'un livre pour l'utilisateur de la clé (`mediaProgress` de `/api/me`). */
export interface ItemProgress {
  /** Avancement 0-1. */
  progress: number;
  finished: boolean;
  /** Position d'écoute, en secondes. */
  currentTime: number | null;
  lastUpdate: number | null;
  startedAt: number | null;
  finishedAt: number | null;
}

/**
 * Livre audio d'une réponse d'Audiobookshelf (format réduit ou complet),
 * `null` pour un podcast, un livre sans fichier audio, un livre dont les
 * fichiers manquent ou une entrée illisible.
 */
export function normalizeItem(
  raw: unknown,
  progress: ReadonlyMap<string, ItemProgress> = new Map(),
): AudiobookshelfBook | null {
  if (!isRecord(raw) || raw.mediaType !== 'book' || raw.isMissing === true) return null;
  const id = text(raw.id);
  const media = raw.media;
  if (id === null || !ID.test(id) || !isRecord(media)) return null;
  // Réponse réduite : `numAudioFiles` ; complète : la liste `audioFiles`.
  const audioFiles =
    num(media.numAudioFiles) ?? (Array.isArray(media.audioFiles) ? media.audioFiles.length : 0);
  if (audioFiles === 0) return null;
  const metadata = isRecord(media.metadata) ? media.metadata : {};
  const updatedAt = num(raw.updatedAt);
  const entry = progress.get(id);
  return {
    id,
    title: text(metadata.title) ?? id,
    author: text(metadata.authorName),
    progress: percentOf(entry),
    hasCover: text(media.coverPath) !== null,
    coverVersion: updatedAt === null ? '' : String(Math.trunc(updatedAt)),
    addedAt: isoOf(raw.addedAt),
    listenedAt: isoOf(raw.progressLastUpdate) ?? isoOf(entry?.lastUpdate),
  };
}

/** Avancement 0-100 (un livre terminé l'est à 100 %), `null` sans progression. */
export function percentOf(entry: ItemProgress | undefined): number | null {
  if (entry === undefined) return null;
  if (entry.finished) return 100;
  return Math.round(Math.min(Math.max(entry.progress, 0), 1) * 1000) / 10;
}

/** Page de `GET /api/libraries/{id}/items` : livres audio et nombre total d'entrées. */
export function normalizeItemsPage(
  raw: unknown,
  path: string,
): { books: AudiobookshelfBook[]; total: number } {
  if (!isRecord(raw) || !Array.isArray(raw.results)) throw invalid(path);
  const books = raw.results.flatMap((item) => {
    const book = normalizeItem(item);
    return book === null ? [] : [book];
  });
  return { books, total: num(raw.total) ?? books.length };
}

/** Progression d'une entrée de `mediaProgress` (ou de `userMediaProgress` d'un livre). */
export function itemProgressOf(entry: unknown): ItemProgress | null {
  if (!isRecord(entry) || text(entry.episodeId) !== null) return null;
  const value = num(entry.progress);
  const finished = entry.isFinished === true;
  if (value === null && !finished) return null;
  return {
    progress: value ?? 0,
    finished,
    currentTime: num(entry.currentTime),
    lastUpdate: num(entry.lastUpdate),
    startedAt: num(entry.startedAt),
    finishedAt: num(entry.finishedAt),
  };
}

/**
 * Progression par livre du compte de la clé, d'après `mediaProgress` de
 * `GET /api/me` ; les épisodes de podcast sont ignorés.
 */
export function progressByItem(me: unknown): Map<string, ItemProgress> {
  const progress = new Map<string, ItemProgress>();
  if (!isRecord(me) || !Array.isArray(me.mediaProgress)) return progress;
  for (const entry of me.mediaProgress) {
    const id = isRecord(entry) ? text(entry.libraryItemId) : null;
    const value = itemProgressOf(entry);
    if (id !== null && value !== null) progress.set(id, value);
  }
  return progress;
}

/** Écoutes en cours de `GET /api/me/items-in-progress`, la plus récente d'abord. */
export function normalizeInProgress(
  raw: unknown,
  progress: ReadonlyMap<string, ItemProgress>,
  path: string,
  limit = AUDIOBOOKSHELF_SHELF_LIMIT,
): AudiobookshelfBook[] {
  if (!isRecord(raw) || !Array.isArray(raw.libraryItems)) throw invalid(path);
  const books = raw.libraryItems.flatMap((item) => {
    const book = normalizeItem(item, progress);
    return book === null ? [] : [book];
  });
  books.sort((a, b) => (b.listenedAt ?? '').localeCompare(a.listenedAt ?? ''));
  return books.slice(0, limit);
}

/** Livres récents de plusieurs bibliothèques réunis, le plus récent d'abord. */
export function mergeRecent(
  pages: readonly (readonly AudiobookshelfBook[])[],
  limit = AUDIOBOOKSHELF_SHELF_LIMIT,
): AudiobookshelfBook[] {
  return pages
    .flat()
    .sort((a, b) => (b.addedAt ?? '').localeCompare(a.addedAt ?? ''))
    .slice(0, limit);
}
