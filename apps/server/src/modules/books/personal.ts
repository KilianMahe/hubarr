// SPDX-License-Identifier: AGPL-3.0-or-later
// Clés d'API personnelles des services de livres (BookOrbit #527,
// Audiobookshelf #619) : chaque compte Hubarr qui a au moins le niveau
// `personal` sur le service saisit la sienne dans son Profil, pour ses propres
// statistiques (onglet « Mon … » d'Activité, widget de l'accueil). Elle est
// gardée sur le compte, jamais renvoyée au navigateur, et n'est envoyée qu'au
// service configuré par l'admin. Les lectures faites avec elle sont gardées
// une minute par compte (`PersonalCache`).

import { eq } from 'drizzle-orm';
import type { Db, DbExecutor } from '../../db/client';
import { users } from '../../db/schema';
import type { AccessScope } from '../users/access-scope';
import { SharedTtlStore } from './library-store';

/** Services qui ont une clé personnelle, et sa colonne sur le compte. */
const COLUMNS = {
  bookorbit: users.bookorbitApiKey,
  audiobookshelf: users.audiobookshelfApiKey,
} as const;
export type PersonalKeyService = keyof typeof COLUMNS;

/** Clé personnelle du compte, `null` s'il n'en a pas. */
export function personalKey(
  db: DbExecutor,
  service: PersonalKeyService,
  userId: number,
): string | null {
  const row = db.select({ key: COLUMNS[service] }).from(users).where(eq(users.id, userId)).get();
  const key = row?.key ?? null;
  return key === null || key === '' ? null : key;
}

/** Enregistre (ou retire, avec `null`) la clé personnelle du compte. */
export function savePersonalKey(
  db: Db,
  service: PersonalKeyService,
  userId: number,
  key: string | null,
): void {
  const values = service === 'bookorbit' ? { bookorbitApiKey: key } : { audiobookshelfApiKey: key };
  db.update(users).set(values).where(eq(users.id, userId)).run();
}

/**
 * Onglet « Mon … » proposé au compte : service configuré et actif, niveau
 * `personal` au moins, et clé personnelle enregistrée.
 */
export function personalStatsAvailable(
  db: DbExecutor,
  service: PersonalKeyService,
  access: AccessScope,
  userId: number,
): boolean {
  return access.configured(service, 'personal') && personalKey(db, service, userId) !== null;
}

/** Entrées gardées par compte (périodes, années…) : au-delà, on vide celles du compte. */
const MAX_ENTRIES = 12;

/**
 * Lectures d'un compte avec sa clé personnelle, gardées une minute par compte
 * et par entrée (période, année…) ; une autre clé repart de zéro.
 */
export class PersonalCache<T> {
  readonly #users = new Map<number, { key: string; entries: Map<string, SharedTtlStore<T>> }>();

  constructor(private readonly now: () => number) {}

  get(userId: number, key: string, entry: string, load: () => Promise<T>): Promise<T> {
    let user = this.#users.get(userId);
    if (user?.key !== key) {
      user = { key, entries: new Map() };
      this.#users.set(userId, user);
    }
    let store = user.entries.get(entry);
    if (store === undefined) {
      if (user.entries.size >= MAX_ENTRIES) user.entries.clear();
      store = new SharedTtlStore(load, this.now);
      user.entries.set(entry, store);
    }
    return store.get();
  }

  forget(userId: number): void {
    this.#users.delete(userId);
  }
}
