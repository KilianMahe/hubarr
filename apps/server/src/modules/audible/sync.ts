// SPDX-License-Identifier: AGPL-3.0-or-later
// Règles du relevé d'un suivi Audible (#459), reprises d'audible-notify et
// gardées pures (testées sans base ni réseau) :
//
// - fiches fantômes : Audible garde parfois une ancienne fiche sans date à côté
//   de la vraie édition d'un tome ; une fiche sans date connue est écartée quand
//   une fiche datée existe pour le même numéro ;
// - premier relevé (ajout du suivi) : état initial, aucune notification ; un
//   tome déjà sorti est marqué « sortie notifiée » ;
// - ensuite, pour chaque tome :
//   - nouvel ASIN → `announced` (ou `released` s'il est déjà sorti) ;
//   - tome à venir dont la date connue change → `date_changed` ;
//   - date atteinte → `released`, une seule fois (`releasedNotified`) ;
// - un tome qui disparaît de la série est oublié ;
// - suivi par tome (#533) : un tome déjà connu garde son suivi ; un nouveau
//   tome est suivi ou non selon l'option « suivre les nouveaux tomes » du
//   suivi ;
// - ajout en deux étapes (#544) : au premier relevé, les tomes sont suivis
//   selon le choix du formulaire (tous, à venir seulement, aucun).

import {
  audibleDateKnown,
  audibleReleased,
  type AudibleAddMonitor,
  type AudibleEventVariant,
  type AudibleProduct,
} from '@hubarr/shared';

/** Tome relevé dans le catalogue (numéro `null` pour un livre suivi seul). */
export interface FetchedBook {
  asin: string;
  title: string;
  subtitle: string | null;
  sequence: string | null;
  releaseDate: string | null;
  image: string | null;
  authors: string;
}

/** Tome déjà connu du suivi. */
export interface KnownBook extends FetchedBook {
  releasedNotified: boolean;
  /** Tome suivi (#533). */
  monitored: boolean;
}

export interface SyncEvent {
  variant: AudibleEventVariant;
  book: FetchedBook;
  /** Ancienne date (`date_changed`). */
  previousDate: string | null;
}

export interface SyncPlan {
  /** Tomes à enregistrer (nouveaux ou mis à jour), avec leur état de notification. */
  upserts: KnownBook[];
  /** ASIN des tomes disparus. */
  removed: string[];
  events: SyncEvent[];
}

export function fetchedFrom(product: AudibleProduct, sequence: string | null): FetchedBook {
  return {
    asin: product.asin,
    title: product.title,
    subtitle: product.subtitle,
    sequence,
    releaseDate: product.releaseDate,
    image: product.image,
    authors: product.authors,
  };
}

/** Écarte les fiches sans date d'un numéro qui a une fiche datée. */
export function dropPlaceholders<T extends Pick<FetchedBook, 'sequence' | 'releaseDate'>>(
  books: readonly T[],
): T[] {
  const dated = new Set(
    books
      .filter((book) => book.sequence !== null && audibleDateKnown(book.releaseDate))
      .map((book) => book.sequence),
  );
  return books.filter(
    (book) =>
      audibleDateKnown(book.releaseDate) || book.sequence === null || !dated.has(book.sequence),
  );
}

/**
 * Suivi d'un tome à l'ajout du suivi (#544) : tous, à venir seulement (pas
 * encore sorti, date inconnue comprise), aucun.
 */
export function addMonitored(
  mode: AudibleAddMonitor,
  releaseDate: string | null,
  today: string,
): boolean {
  if (mode === 'all') return true;
  return mode === 'upcoming' && !audibleReleased(releaseDate, today);
}

/**
 * Compare les tomes relevés aux tomes connus. `initial` : premier relevé,
 * sans notification. `today` au format `AAAA-MM-JJ`. `monitorNew` : suivi
 * donné aux nouveaux tomes.
 */
export function planSync(
  known: readonly KnownBook[],
  fetched: readonly FetchedBook[],
  today: string,
  initial: boolean,
  monitorNew = true,
): SyncPlan {
  const byAsin = new Map(known.map((book) => [book.asin, book]));
  const kept = new Set(fetched.map((book) => book.asin));
  const upserts: KnownBook[] = [];
  const events: SyncEvent[] = [];
  for (const book of fetched) {
    const released = audibleReleased(book.releaseDate, today);
    const old = byAsin.get(book.asin);
    if (old === undefined) {
      upserts.push({ ...book, releasedNotified: released, monitored: monitorNew });
      if (!initial) {
        events.push({ variant: released ? 'released' : 'announced', book, previousDate: null });
      }
      continue;
    }
    if (
      !initial &&
      !released &&
      old.releaseDate !== book.releaseDate &&
      audibleDateKnown(book.releaseDate)
    ) {
      events.push({ variant: 'date_changed', book, previousDate: old.releaseDate });
    }
    let releasedNotified = old.releasedNotified;
    if (released && !old.releasedNotified) {
      if (!initial) events.push({ variant: 'released', book, previousDate: null });
      releasedNotified = true;
    }
    upserts.push({ ...book, releasedNotified, monitored: old.monitored });
  }
  const removed = known.map((book) => book.asin).filter((asin) => !kept.has(asin));
  return { upserts, removed, events };
}

/** Prochain tome annoncé : date connue à venir la plus proche. */
export function nextAnnounced<T extends Pick<FetchedBook, 'asin' | 'releaseDate'>>(
  books: readonly T[],
  today: string,
): T | null {
  return (
    books
      .filter(
        (book) => audibleDateKnown(book.releaseDate) && !audibleReleased(book.releaseDate, today),
      )
      .sort((a, b) => (a.releaseDate ?? '').localeCompare(b.releaseDate ?? ''))[0] ?? null
  );
}
