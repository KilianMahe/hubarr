// SPDX-License-Identifier: AGPL-3.0-or-later
// Éléments suivis pour leurs imports (#458), table `media_follow` : un compte
// suit un film, une série, un artiste, un album ou un livre depuis sa page
// (« Me notifier des sorties »). Un compte ne voit et ne modifie que ses suivis.

import {
  IMPORT_FOLLOW_KINDS,
  IMPORT_FOLLOW_LIMIT,
  IMPORT_FOLLOW_SERVICE,
  importFollowPath,
  importSourceId,
  type ImportFollow,
  type ImportFollowCreate,
  type ImportFollowKind,
  type ImportFollowRef,
} from '@hubarr/shared';
import { and, asc, count, eq, inArray, notInArray } from 'drizzle-orm';
import type { DbExecutor } from '../../db/client';
import { mediaFollow } from '../../db/schema';

type Row = typeof mediaFollow.$inferSelect;

/** Saisie refusée : `profile.follows.error.<reason>`. */
export class FollowError extends Error {
  override readonly name = 'FollowError';
  constructor(readonly reason: 'limit') {
    super(reason);
  }
}

const isKind = (value: string): value is ImportFollowKind =>
  (IMPORT_FOLLOW_KINDS as readonly string[]).includes(value);

/** Source d'un élément (clé de droit de son instance). */
export function followSource(ref: Pick<ImportFollowRef, 'kind' | 'slug'>): string {
  const service = IMPORT_FOLLOW_SERVICE[ref.kind];
  return importSourceId(service, service === 'chaptarr' ? null : ref.slug);
}

function toFollow(row: Row): ImportFollow | null {
  if (!isKind(row.kind)) return null;
  const ref: ImportFollowRef = { kind: row.kind, slug: row.slug, itemId: row.itemId };
  return {
    ...ref,
    id: row.id,
    title: row.title,
    path: importFollowPath(ref),
    createdAt: row.createdAt.toISOString(),
  };
}

const sameItem = (userId: number, ref: ImportFollowRef) =>
  and(
    eq(mediaFollow.userId, userId),
    eq(mediaFollow.kind, ref.kind),
    eq(mediaFollow.source, followSource(ref)),
    eq(mediaFollow.itemId, ref.itemId),
  );

/** Suivis du compte, du plus récent au plus ancien. */
export function listFollows(db: DbExecutor, userId: number): ImportFollow[] {
  return db
    .select()
    .from(mediaFollow)
    .where(eq(mediaFollow.userId, userId))
    .orderBy(asc(mediaFollow.createdAt), asc(mediaFollow.id))
    .all()
    .flatMap((row) => toFollow(row) ?? [])
    .reverse();
}

export function isFollowing(db: DbExecutor, userId: number, ref: ImportFollowRef): boolean {
  return (
    db.select({ id: mediaFollow.id }).from(mediaFollow).where(sameItem(userId, ref)).get() !==
    undefined
  );
}

/** Suit un élément ; déjà suivi : titre mis à jour. */
export function addFollow(db: DbExecutor, userId: number, input: ImportFollowCreate): void {
  const ref: ImportFollowRef = {
    kind: input.kind,
    slug: IMPORT_FOLLOW_SERVICE[input.kind] === 'chaptarr' ? null : input.slug,
    itemId: input.itemId,
  };
  const existing = db
    .select({ id: mediaFollow.id })
    .from(mediaFollow)
    .where(sameItem(userId, ref))
    .get();
  if (existing !== undefined) {
    db.update(mediaFollow).set({ title: input.title }).where(eq(mediaFollow.id, existing.id)).run();
    return;
  }
  const total =
    db.select({ n: count() }).from(mediaFollow).where(eq(mediaFollow.userId, userId)).get()?.n ?? 0;
  if (total >= IMPORT_FOLLOW_LIMIT) throw new FollowError('limit');
  db.insert(mediaFollow)
    .values({
      userId,
      kind: ref.kind,
      source: followSource(ref),
      slug: ref.slug,
      itemId: ref.itemId,
      title: input.title,
    })
    .run();
}

export function removeFollow(db: DbExecutor, userId: number, ref: ImportFollowRef): void {
  db.delete(mediaFollow).where(sameItem(userId, ref)).run();
}

export function removeFollowById(db: DbExecutor, userId: number, id: number): boolean {
  return (
    db
      .delete(mediaFollow)
      .where(and(eq(mediaFollow.userId, userId), eq(mediaFollow.id, id)))
      .run().changes > 0
  );
}

/** Comptes qui suivent l'un des éléments d'une source (`kind` + identifiants). */
export function followersOf(
  db: DbExecutor,
  source: string,
  targets: readonly { kind: ImportFollowKind; itemId: number }[],
): Set<number> {
  const users = new Set<number>();
  for (const kind of IMPORT_FOLLOW_KINDS) {
    const ids = targets.filter((target) => target.kind === kind).map((target) => target.itemId);
    if (ids.length === 0) continue;
    for (const row of db
      .select({ userId: mediaFollow.userId })
      .from(mediaFollow)
      .where(
        and(
          eq(mediaFollow.source, source),
          eq(mediaFollow.kind, kind),
          inArray(mediaFollow.itemId, ids),
        ),
      )
      .all()) {
      users.add(row.userId);
    }
  }
  return users;
}

/** Suivis de toutes les sources (nettoyage quotidien). */
export function allFollows(db: DbExecutor): Row[] {
  return db.select().from(mediaFollow).all();
}

/** Supprime les suivis des sources qui n'existent plus ; renvoie le nombre supprimé. */
export function dropFollowsOutside(db: DbExecutor, sources: readonly string[]): number {
  const query = db.delete(mediaFollow);
  return (
    sources.length === 0 ? query : query.where(notInArray(mediaFollow.source, [...sources]))
  ).run().changes;
}

/** Supprime les suivis d'un élément disparu de son instance. */
export function dropFollowsOf(
  db: DbExecutor,
  source: string,
  kind: ImportFollowKind,
  itemId: number,
): number {
  return db
    .delete(mediaFollow)
    .where(
      and(
        eq(mediaFollow.source, source),
        eq(mediaFollow.kind, kind),
        eq(mediaFollow.itemId, itemId),
      ),
    )
    .run().changes;
}
