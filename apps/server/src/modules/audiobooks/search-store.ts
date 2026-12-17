// SPDX-License-Identifier: AGPL-3.0-or-later
// Recherches automatiques restées sans téléchargement (#512), table
// `audiobook_search` : une ligne par livre (ASIN, marché). Calendrier des
// nouveaux essais (`nextAttemptAfter`, pur) : 6 h après le premier essai,
// 24 h après le deuxième, puis une fois par jour ; plus aucun essai 30 jours
// après le premier (`nextAttemptAt` à `null`). Une version envoyée au client
// efface la ligne ; « Chercher les manquants » aussi, pour un nouveau départ.

import {
  isAudiobookSearchFailure,
  type AudiobookAutoSearch,
  type AudiobookSearchFailure,
} from '@hubarr/shared';
import { and, eq, inArray } from 'drizzle-orm';
import type { DbExecutor } from '../../db/client';
import { audiobookSearches } from '../../db/schema';
import { bookKey } from './download-store';

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;
/** Délai avant le deuxième essai, puis entre les suivants. */
export const SEARCH_RETRY_FIRST_MS = 6 * HOUR;
export const SEARCH_RETRY_NEXT_MS = DAY;
/** Plus d'essai automatique au-delà de cette durée après le premier. */
export const SEARCH_RETRY_WINDOW_MS = 30 * DAY;

export interface SearchRow {
  id: number;
  asin: string;
  market: string;
  attempts: number;
  reason: AudiobookSearchFailure;
  firstAttemptAt: Date;
  lastAttemptAt: Date;
  nextAttemptAt: Date | null;
}

/**
 * Prochain essai après `attempts` essais sans téléchargement (le dernier à
 * `now`), `null` quand il tomberait au-delà de la fenêtre de 30 jours.
 */
export function nextAttemptAfter(attempts: number, firstAt: number, now: number): number | null {
  const next = now + (attempts <= 1 ? SEARCH_RETRY_FIRST_MS : SEARCH_RETRY_NEXT_MS);
  return next - firstAt > SEARCH_RETRY_WINDOW_MS ? null : next;
}

function toRow(row: typeof audiobookSearches.$inferSelect): SearchRow {
  return {
    ...row,
    // Motif inconnu (version plus récente) : lu comme « aucune version acceptable ».
    reason: isAudiobookSearchFailure(row.reason) ? row.reason : 'no_acceptable',
  };
}

export function findSearch(db: DbExecutor, market: string, asin: string): SearchRow | null {
  const row = db
    .select()
    .from(audiobookSearches)
    .where(and(eq(audiobookSearches.market, market), eq(audiobookSearches.asin, asin)))
    .get();
  return row === undefined ? null : toRow(row);
}

/** Recherches des livres donnés, par `bookKey`. */
export function searchesOf(
  db: DbExecutor,
  books: readonly { market: string; asin: string }[],
): Map<string, SearchRow> {
  const out = new Map<string, SearchRow>();
  const asins = [...new Set(books.map((book) => book.asin))];
  if (asins.length === 0) return out;
  const wanted = new Set(books.map((book) => bookKey(book.market, book.asin)));
  for (const raw of db
    .select()
    .from(audiobookSearches)
    .where(inArray(audiobookSearches.asin, asins))
    .all()) {
    const key = bookKey(raw.market, raw.asin);
    if (wanted.has(key)) out.set(key, toRow(raw));
  }
  return out;
}

/** Consigne un essai sans téléchargement ; renvoie la ligne à jour. */
export function recordSearchFailure(
  db: DbExecutor,
  book: { market: string; asin: string },
  reason: AudiobookSearchFailure,
  now: number,
): SearchRow {
  const current = findSearch(db, book.market, book.asin);
  const attempts = (current?.attempts ?? 0) + 1;
  const firstAt = current?.firstAttemptAt.getTime() ?? now;
  const next = nextAttemptAfter(attempts, firstAt, now);
  const values = {
    attempts,
    reason,
    firstAttemptAt: new Date(firstAt),
    lastAttemptAt: new Date(now),
    nextAttemptAt: next === null ? null : new Date(next),
  };
  const row = db
    .insert(audiobookSearches)
    .values({ asin: book.asin, market: book.market, ...values })
    .onConflictDoUpdate({
      target: [audiobookSearches.asin, audiobookSearches.market],
      set: values,
    })
    .returning()
    .get();
  return toRow(row);
}

/** Efface la recherche des livres donnés (version envoyée, ou nouveau départ). */
export function clearSearches(
  db: DbExecutor,
  books: readonly { market: string; asin: string }[],
): void {
  for (const book of books) {
    db.delete(audiobookSearches)
      .where(and(eq(audiobookSearches.market, book.market), eq(audiobookSearches.asin, book.asin)))
      .run();
  }
}

/** Forme renvoyée au navigateur. */
export function toApiSearch(row: SearchRow): AudiobookAutoSearch {
  return {
    attempts: row.attempts,
    reason: row.reason,
    lastAttemptAt: row.lastAttemptAt.toISOString(),
    nextAttemptAt: row.nextAttemptAt?.toISOString() ?? null,
  };
}
