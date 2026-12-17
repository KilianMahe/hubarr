// SPDX-License-Identifier: AGPL-3.0-or-later
// Présence des tomes Audible dans BookOrbit (#533), pour le statut « présent »
// d'un tome. BookOrbit ne cherche pas par identifiant et ses cartes de liste
// n'ont pas l'ASIN : Hubarr garde un index des livres audio présents de
// BookOrbit (clé de l'administration, toutes les bibliothèques), relu au plus
// toutes les `PRESENCE_TTL_MS` quand une page en a besoin (et aussitôt après
// « Vérifier » sur la page Audible), et compare dans
// l'ordre :
//   1. l'ASIN Audible, lu sur la fiche de chaque livre ; les fiches se lisent
//      petit à petit (`PRESENCE_DETAILS` par relecture) et l'ASIN d'un livre
//      reste en mémoire tant que le livre est dans l'index ;
//   2. la série et le numéro du tome (carte de liste de BookOrbit), avec un
//      auteur commun (reconnu aussi dans un nom qui regroupe plusieurs
//      auteurs, « Shirtaloon, Travis Deverell » : `sameAuthor`) : Audible titre souvent mal les tomes d'une série
//      (« The Primal Hunter » pour le tome 1, « Primal Hunter 4 ») ;
//   3. le titre et un auteur communs.
// Les règles se cumulent en un score, et un livre de BookOrbit ne correspond
// qu'à un seul tome d'un suivi, celui au meilleur score (`matchAll`).
// Titres et séries sont comparés normalisés (règles de la correspondance des
// livres de Chaptarr, `books/bookorbit-match.ts`), sans article en tête ni
// sous-titre après « : », « ; » ou un tiret entouré d'espaces. Les fiches lues
// en premier pour l'ASIN sont celles des livres sans série, que la règle 2 ne
// peut pas reconnaître.
// Une relecture à la fois ; un échec garde l'index précédent (journalisé), ou
// laisse la présence inconnue s'il n'y en a pas encore.

import { BOOKORBIT_PAGE_SIZE, audibleSequenceKey } from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import type { BookorbitClient } from '../../integrations/bookorbit/client';
import { authorWords, shareAuthor, titleKey } from '../books/bookorbit-match';

export const PRESENCE_TTL_MS = 15 * 60_000;
/** Pages de `BOOKORBIT_PAGE_SIZE` livres lues au plus (environ 4 800 livres audio). */
export const PRESENCE_MAX_PAGES = 100;
/** Fiches lues au plus par relecture, pour connaître l'ASIN des livres. */
export const PRESENCE_DETAILS = 25;
/** Requêtes simultanées vers BookOrbit pendant une relecture. */
const PRESENCE_CONCURRENCY = 4;

/** Livre audio présent dans BookOrbit, réduit à ce que la comparaison utilise. */
export interface PresenceEntry {
  id: number;
  title: string;
  authors: readonly string[];
  /** ASIN de la fiche ; `undefined` : fiche pas encore lue. */
  asin?: string | null | undefined;
  /** Série et numéro dans la série (« 4 », « 2.5 »), `null` hors série. */
  series?: string | null | undefined;
  seriesIndex?: string | null | undefined;
}

/** Tome Audible à retrouver. */
export interface PresenceTarget {
  asin: string;
  title: string;
  /** Auteurs séparés par des virgules (catalogue Audible). */
  authors: string;
  /** Série suivie et numéro du tome ; `null` : livre suivi seul ou sans numéro. */
  series?: { name: string; sequence: string } | null | undefined;
}

/** Articles retirés en tête d'un titre ou d'une série. */
const LEADING_ARTICLE = /^(the|a|an|le|la|les|l|un|une|der|die|das|el|los|las|il|lo|gli)\s+/;

/**
 * Clé souple d'un titre ou d'une série : sans sous-titre (après « : », « ; »
 * ou « - » entouré d'espaces), ni accent, ponctuation ou article en tête.
 */
export function looseKey(title: string): string {
  const main = title.split(/\s[-–—]\s/)[0] ?? title;
  return titleKey(main).replace(LEADING_ARTICLE, '');
}

/** Numéro de tome comparable (« 4 », « 04 », « Book 4 » → 4), `null` s'il n'y en a pas. */
function sequenceKey(sequence: string | null | undefined): number | null {
  const key = audibleSequenceKey(sequence);
  return key >= 1e9 ? null : key;
}

/** Poids de chaque règle dans le score d'un livre de BookOrbit pour un tome. */
const ASIN_SCORE = 4;
const TITLE_SCORE = 2;
const SERIES_SCORE = 1;

interface Candidate {
  id: number;
  /** Mots de chaque nom d'auteur (`authorWords`). */
  authors: string[][];
}

/** Index de comparaison : par ASIN, par série et numéro, par titre normalisé. */
export class PresenceIndex {
  readonly #byAsin = new Map<string, number>();
  readonly #bySeries = new Map<string, Candidate[]>();
  readonly #byTitle = new Map<string, Candidate[]>();

  constructor(entries: readonly PresenceEntry[]) {
    const add = (map: Map<string, Candidate[]>, key: string, candidate: Candidate) => {
      const list = map.get(key) ?? [];
      list.push(candidate);
      map.set(key, list);
    };
    for (const entry of entries) {
      if (typeof entry.asin === 'string' && entry.asin !== '') {
        this.#byAsin.set(entry.asin.toUpperCase(), entry.id);
      }
      const candidate = { id: entry.id, authors: entry.authors.map(authorWords) };
      const series = entry.series == null ? '' : looseKey(entry.series);
      const index = sequenceKey(entry.seriesIndex);
      if (series !== '' && index !== null)
        add(this.#bySeries, `${series}#${String(index)}`, candidate);
      const title = looseKey(entry.title);
      if (title !== '') add(this.#byTitle, title, candidate);
    }
  }

  /** Livre de BookOrbit d'un tome seul (voir `matchAll`). */
  match(target: PresenceTarget): number | null {
    return this.matchAll([target])[0] ?? null;
  }

  /**
   * Livre de BookOrbit de chaque tome d'un suivi, `null` s'il n'y en a pas.
   * Un livre de BookOrbit ne correspond qu'à un seul tome : celui qu'il
   * reconnaît le mieux (règles cumulées : ASIN 4, titre 2, série et numéro 1).
   * Ainsi le tome 1 de BookOrbit, de même titre que le tome 1 d'Audible, ne
   * marque pas aussi le tome 2 quand sa série ou son numéro est faux dans
   * BookOrbit (« Ready Player One » numéroté 2, par exemple).
   * Puis un tome resté sans livre reprend un livre déjà pris si celui-ci
   * peut passer à un autre tome qu'il reconnaît (chemin augmentant, #582) :
   * un livre titré « Book 6 » mais numéroté 9 marque le tome 9 quand un autre
   * livre de BookOrbit reconnaît le tome 6.
   */
  matchAll(targets: readonly PresenceTarget[]): (number | null)[] {
    const claims = targets.flatMap((target, position) =>
      [...this.#candidates(target)].map(([id, score]) => ({ position, id, score })),
    );
    // Meilleur score d'abord, puis ordre des tomes.
    claims.sort((a, b) => b.score - a.score || a.position - b.position);
    const result: (number | null)[] = targets.map(() => null);
    /** Tome qui a pris chaque livre de BookOrbit. */
    const owners = new Map<number, number>();
    /** Livres possibles de chaque tome, le mieux reconnu d'abord. */
    const options: number[][] = targets.map(() => []);
    for (const claim of claims) {
      options[claim.position]?.push(claim.id);
      if (result[claim.position] !== null || owners.has(claim.id)) continue;
      result[claim.position] = claim.id;
      owners.set(claim.id, claim.position);
    }
    // Un tome sans livre en prend un si son tome peut passer à un autre livre.
    const assign = (position: number, visited: Set<number>): boolean => {
      for (const id of options[position] ?? []) {
        if (visited.has(id)) continue;
        visited.add(id);
        const owner = owners.get(id);
        if (owner === undefined || assign(owner, visited)) {
          result[position] = id;
          owners.set(id, position);
          return true;
        }
      }
      return false;
    };
    result.forEach((id, position) => {
      if (id === null) assign(position, new Set());
    });
    return result;
  }

  /**
   * Livres de BookOrbit possibles pour un tome et leur score : même ASIN (4),
   * même titre (2), même série et même numéro (1), un auteur commun exigé
   * pour le titre et la série.
   */
  #candidates(target: PresenceTarget): Map<number, number> {
    const scores = new Map<number, number>();
    const add = (id: number, score: number) => scores.set(id, (scores.get(id) ?? 0) + score);
    const byAsin = this.#byAsin.get(target.asin.toUpperCase());
    if (byAsin !== undefined) add(byAsin, ASIN_SCORE);
    const authors = target.authors
      .split(',')
      .map(authorWords)
      .filter((words) => words.length > 0);
    if (authors.length === 0) return scores;
    const withAuthor = (candidates: readonly Candidate[] | undefined, score: number) => {
      for (const candidate of candidates ?? []) {
        if (shareAuthor(authors, candidate.authors)) add(candidate.id, score);
      }
    };
    const index = target.series == null ? null : sequenceKey(target.series.sequence);
    const series = target.series == null ? '' : looseKey(target.series.name);
    if (series !== '' && index !== null) {
      withAuthor(this.#bySeries.get(`${series}#${String(index)}`), SERIES_SCORE);
    }
    const title = looseKey(target.title);
    if (title !== '') withAuthor(this.#byTitle.get(title), TITLE_SCORE);
    return scores;
  }
}

/** Exécute `jobs` avec au plus `limit` en même temps. */
async function pooled<T>(jobs: readonly (() => Promise<T>)[], limit: number): Promise<T[]> {
  const results: T[] = new Array<T>(jobs.length);
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const index = next++;
      const job = jobs[index];
      if (job !== undefined) results[index] = await job();
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, jobs.length) }, worker));
  return results;
}

/** Lit tous les livres audio présents de BookOrbit (au plus `PRESENCE_MAX_PAGES` pages). */
export async function readAudiobooks(client: BookorbitClient): Promise<PresenceEntry[]> {
  const query = { q: '', kind: 'audiobook', status: 'all', sort: 'title' } as const;
  const first = await client.books({ ...query, page: 1 });
  const pages = Math.min(PRESENCE_MAX_PAGES, Math.ceil(first.total / BOOKORBIT_PAGE_SIZE));
  const rest = await pooled(
    Array.from(
      { length: Math.max(0, pages - 1) },
      (_, index) => () => client.books({ ...query, page: index + 2 }),
    ),
    PRESENCE_CONCURRENCY,
  );
  return [first, ...rest].flatMap((page) =>
    page.items.map((book) => ({
      id: book.id,
      title: book.title,
      authors: book.authors,
      series: book.seriesName,
      seriesIndex: book.seriesIndex,
    })),
  );
}

export class BookorbitPresence {
  readonly #client: () => BookorbitClient;
  readonly #now: () => number;
  readonly #log: FastifyInstance['log'];
  /** ASIN lus sur les fiches, par livre de BookOrbit (`null` : la fiche n'en a pas). */
  readonly #asins = new Map<number, string | null>();
  #index: { at: number; value: PresenceIndex } | null = null;
  #loading: Promise<PresenceIndex | null> | null = null;

  constructor(options: {
    client: () => BookorbitClient;
    log: FastifyInstance['log'];
    now?: () => number;
  }) {
    this.#client = options.client;
    this.#log = options.log;
    this.#now = options.now ?? Date.now;
  }

  /** Index à jour (relu s'il a plus de `PRESENCE_TTL_MS`), `null` si BookOrbit n'a jamais répondu. */
  async index(): Promise<PresenceIndex | null> {
    const cached = this.#index;
    if (cached !== null && this.#now() - cached.at < PRESENCE_TTL_MS) return cached.value;
    this.#loading ??= this.#load().finally(() => {
      this.#loading = null;
    });
    return this.#loading;
  }

  /** Oublie l'index : relu à la prochaine demande (« Vérifier » de la page Audible). */
  invalidate(): void {
    this.#index = null;
  }

  async #load(): Promise<PresenceIndex | null> {
    const client = this.#client();
    try {
      const books = await readAudiobooks(client);
      const kept = new Set(books.map((book) => book.id));
      for (const id of this.#asins.keys()) if (!kept.has(id)) this.#asins.delete(id);
      // Livres sans série d'abord : la série et le numéro reconnaissent déjà les autres.
      const unread = books
        .filter((book) => !this.#asins.has(book.id))
        .sort((a, b) => Number(a.series != null) - Number(b.series != null))
        .slice(0, PRESENCE_DETAILS);
      await pooled(
        unread.map((book) => async () => {
          try {
            this.#asins.set(book.id, (await client.identifiers(book.id)).asin ?? null);
          } catch (error) {
            // Fiche illisible : retentée à la prochaine relecture.
            this.#log.debug({ err: error, book: book.id }, 'audible : fiche BookOrbit illisible');
          }
        }),
        PRESENCE_CONCURRENCY,
      );
      const value = new PresenceIndex(
        books.map((book) => ({ ...book, asin: this.#asins.get(book.id) })),
      );
      this.#index = { at: this.#now(), value };
      return value;
    } catch (error) {
      this.#log.warn({ err: error }, 'audible : bibliothèque BookOrbit illisible');
      return this.#index?.value ?? null;
    }
  }
}
