// SPDX-License-Identifier: AGPL-3.0-or-later
// Suivis Audible en base (#459) : tables `audible_follow` (suivi d'un compte),
// `audible_book` (tomes connus d'un suivi) et `audible_event` (historique des
// notifications d'un compte, 50 dernières lignes gardées). Un compte ne lit et
// ne modifie que ses propres suivis : chaque lecture par identifiant porte
// aussi le compte.

import {
  isAudibleKind,
  isAudibleMarket,
  type AudibleKind,
  type AudibleMarket,
} from '@hubarr/shared';
import { and, asc, count, eq, inArray } from 'drizzle-orm';
import type { DbExecutor } from '../../db/client';
import { audibleBook, audibleFollow } from '../../db/schema';
import type { KnownBook, SyncPlan } from './sync';

export interface FollowRow {
  id: number;
  userId: number;
  kind: AudibleKind;
  asin: string;
  market: AudibleMarket;
  title: string;
  authors: string;
  image: string | null;
  lastCheckedAt: Date | null;
  lastError: string | null;
  createdAt: Date;
}

function toFollow(row: typeof audibleFollow.$inferSelect): FollowRow | null {
  if (!isAudibleKind(row.kind) || !isAudibleMarket(row.market)) return null;
  return { ...row, kind: row.kind, market: row.market };
}

/** Clé d'un élément du catalogue : un relevé par élément et par passage. */
export function itemKey(row: Pick<FollowRow, 'kind' | 'asin' | 'market'>): string {
  return `${row.kind}:${row.market}:${row.asin}`;
}

export function listFollowRows(db: DbExecutor, userId?: number): FollowRow[] {
  const query = db.select().from(audibleFollow);
  return (userId === undefined ? query : query.where(eq(audibleFollow.userId, userId)))
    .orderBy(asc(audibleFollow.title), asc(audibleFollow.id))
    .all()
    .flatMap((row) => toFollow(row) ?? []);
}

export function findFollow(db: DbExecutor, userId: number, id: number): FollowRow | null {
  const row = db
    .select()
    .from(audibleFollow)
    .where(and(eq(audibleFollow.userId, userId), eq(audibleFollow.id, id)))
    .get();
  return row === undefined ? null : toFollow(row);
}

export function findFollowByItem(
  db: DbExecutor,
  userId: number,
  item: Pick<FollowRow, 'kind' | 'asin' | 'market'>,
): FollowRow | null {
  const row = db
    .select()
    .from(audibleFollow)
    .where(
      and(
        eq(audibleFollow.userId, userId),
        eq(audibleFollow.kind, item.kind),
        eq(audibleFollow.asin, item.asin),
        eq(audibleFollow.market, item.market),
      ),
    )
    .get();
  return row === undefined ? null : toFollow(row);
}

export function countFollows(db: DbExecutor, userId: number): number {
  return (
    db.select({ n: count() }).from(audibleFollow).where(eq(audibleFollow.userId, userId)).get()
      ?.n ?? 0
  );
}

export interface FollowMeta {
  title: string;
  authors: string;
  image: string | null;
}

export function insertFollow(
  db: DbExecutor,
  userId: number,
  item: Pick<FollowRow, 'kind' | 'asin' | 'market'>,
  meta: FollowMeta,
): number {
  return db
    .insert(audibleFollow)
    .values({ userId, ...item, ...meta })
    .returning({ id: audibleFollow.id })
    .get().id;
}

export function deleteFollow(db: DbExecutor, userId: number, id: number): boolean {
  return (
    db
      .delete(audibleFollow)
      .where(and(eq(audibleFollow.userId, userId), eq(audibleFollow.id, id)))
      .run().changes > 0
  );
}

/** Tomes connus de chaque suivi. */
export function booksOf(db: DbExecutor, followIds: readonly number[]): Map<number, KnownBook[]> {
  const out = new Map<number, KnownBook[]>();
  if (followIds.length === 0) return out;
  for (const row of db
    .select()
    .from(audibleBook)
    .where(inArray(audibleBook.followId, [...followIds]))
    .all()) {
    const list = out.get(row.followId) ?? [];
    list.push({
      asin: row.asin,
      title: row.title,
      subtitle: row.subtitle,
      sequence: row.sequence,
      releaseDate: row.releaseDate,
      image: row.image,
      authors: row.authors,
      releasedNotified: row.releasedNotified,
    });
    out.set(row.followId, list);
  }
  return out;
}

/** Enregistre un relevé réussi : tomes, informations du suivi, heure du relevé. */
export function applyPlan(
  db: DbExecutor,
  followId: number,
  plan: SyncPlan,
  meta: FollowMeta,
  checkedAt: Date,
): void {
  if (plan.removed.length > 0) {
    db.delete(audibleBook)
      .where(and(eq(audibleBook.followId, followId), inArray(audibleBook.asin, plan.removed)))
      .run();
  }
  for (const book of plan.upserts) {
    const values = {
      title: book.title,
      subtitle: book.subtitle,
      sequence: book.sequence,
      releaseDate: book.releaseDate,
      image: book.image,
      authors: book.authors,
      releasedNotified: book.releasedNotified,
    };
    db.insert(audibleBook)
      .values({ followId, asin: book.asin, ...values })
      .onConflictDoUpdate({ target: [audibleBook.followId, audibleBook.asin], set: values })
      .run();
  }
  db.update(audibleFollow)
    .set({ ...meta, lastCheckedAt: checkedAt, lastError: null })
    .where(eq(audibleFollow.id, followId))
    .run();
}

/** Relevé en échec : heure et motif, tomes inchangés. */
export function markFollowError(
  db: DbExecutor,
  followIds: readonly number[],
  code: string,
  checkedAt: Date,
): void {
  if (followIds.length === 0) return;
  db.update(audibleFollow)
    .set({ lastCheckedAt: checkedAt, lastError: code })
    .where(inArray(audibleFollow.id, [...followIds]))
    .run();
}
