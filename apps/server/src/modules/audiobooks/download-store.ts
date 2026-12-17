// SPDX-License-Identifier: AGPL-3.0-or-later
// Téléchargements de la chaîne « Livres audio » en base (#531), table
// `audiobook_download` : une ligne par version envoyée (ou dont l'envoi a
// échoué). Le dernier téléchargement d'un livre (ASIN, marché) est son état,
// montré à chaque compte qui le suit. L'import dans BookOrbit (#511) lit le
// téléchargement chez le client par son identifiant, puis y consigne le livre
// créé dans BookOrbit, ou le motif de son échec.

import {
  isAudiobookClient,
  isAudiobookDownloadState,
  isAudiobookImportError,
  type AudiobookClient,
  type AudiobookDownload,
  type AudiobookDownloadState,
  type AudiobookImportError,
} from '@hubarr/shared';
import { and, desc, eq, inArray } from 'drizzle-orm';
import type { DbExecutor } from '../../db/client';
import { audiobookDownloads } from '../../db/schema';

export interface DownloadRow {
  id: number;
  asin: string;
  market: string;
  userId: number | null;
  guid: string;
  release: string;
  indexerId: number | null;
  indexer: string;
  protocol: string;
  size: number;
  client: AudiobookClient;
  category: string;
  downloadId: string | null;
  state: AudiobookDownloadState;
  error: string | null;
  bookorbitBookId: number | null;
  importedFiles: number | null;
  importError: AudiobookImportError | null;
  createdAt: Date;
  updatedAt: Date;
}

export type NewDownload = Omit<
  DownloadRow,
  'id' | 'createdAt' | 'updatedAt' | 'bookorbitBookId' | 'importedFiles' | 'importError'
>;

function toRow(row: typeof audiobookDownloads.$inferSelect): DownloadRow | null {
  if (!isAudiobookClient(row.client) || !isAudiobookDownloadState(row.state)) return null;
  const importError =
    row.importError !== null && isAudiobookImportError(row.importError) ? row.importError : null;
  return { ...row, client: row.client, state: row.state, importError };
}

/** Clé d'un livre : marché et ASIN. */
export function bookKey(market: string, asin: string): string {
  return `${market}:${asin}`;
}

export function insertDownload(db: DbExecutor, download: NewDownload): DownloadRow {
  const now = new Date();
  const row = db
    .insert(audiobookDownloads)
    .values({ ...download, createdAt: now, updatedAt: now })
    .returning()
    .get();
  const parsed = toRow(row);
  if (parsed === null) throw new Error('audiobook download: invalid row');
  return parsed;
}

/**
 * « Effacer l'échec » d'un tome (#582) : supprime ses téléchargements en
 * échec ; le précédent qui ne l'est pas, s'il y en a, redevient son état.
 * Renvoie le dernier téléchargement effacé (journal), `null` s'il n'y en
 * avait aucun.
 */
export function dismissFailedDownloads(
  db: DbExecutor,
  market: string,
  asin: string,
): DownloadRow | null {
  const rows = db
    .delete(audiobookDownloads)
    .where(
      and(
        eq(audiobookDownloads.market, market),
        eq(audiobookDownloads.asin, asin),
        eq(audiobookDownloads.state, 'failed'),
      ),
    )
    .returning()
    .all();
  const last = rows.sort((a, b) => b.id - a.id)[0];
  return last === undefined ? null : toRow(last);
}

/** Met à jour un téléchargement (état, import) ; `updatedAt` suit. */
export function updateDownload(
  db: DbExecutor,
  id: number,
  patch: Partial<
    Pick<DownloadRow, 'state' | 'error' | 'bookorbitBookId' | 'importedFiles' | 'importError'>
  >,
): DownloadRow | null {
  const [row] = db
    .update(audiobookDownloads)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(audiobookDownloads.id, id))
    .returning()
    .all();
  return row === undefined ? null : toRow(row);
}

/** Dernier téléchargement d'un livre, `null` s'il n'y en a pas. */
export function latestDownload(db: DbExecutor, market: string, asin: string): DownloadRow | null {
  const row = db
    .select()
    .from(audiobookDownloads)
    .where(and(eq(audiobookDownloads.market, market), eq(audiobookDownloads.asin, asin)))
    .orderBy(desc(audiobookDownloads.id))
    .limit(1)
    .get();
  return row === undefined ? null : toRow(row);
}

/** Dernier téléchargement de chacun des livres donnés, par `bookKey`. */
export function latestDownloads(
  db: DbExecutor,
  books: readonly { market: string; asin: string }[],
): Map<string, DownloadRow> {
  const out = new Map<string, DownloadRow>();
  const asins = [...new Set(books.map((book) => book.asin))];
  if (asins.length === 0) return out;
  const wanted = new Set(books.map((book) => bookKey(book.market, book.asin)));
  // Du plus récent au plus ancien : la première ligne vue d'un livre est la bonne.
  for (const raw of db
    .select()
    .from(audiobookDownloads)
    .where(inArray(audiobookDownloads.asin, asins))
    .orderBy(desc(audiobookDownloads.id))
    .all()) {
    const key = bookKey(raw.market, raw.asin);
    if (!wanted.has(key) || out.has(key)) continue;
    const row = toRow(raw);
    if (row !== null) out.set(key, row);
  }
  return out;
}

/** Forme renvoyée au navigateur : ni identifiant chez le client, ni compte. */
export function toApiDownload(row: DownloadRow): AudiobookDownload {
  return {
    id: row.id,
    state: row.state,
    client: row.client,
    release: row.release,
    indexer: row.indexer,
    size: row.size,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    error: row.error,
    importError: row.importError,
    importedFiles: row.importedFiles,
  };
}
