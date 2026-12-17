// SPDX-License-Identifier: AGPL-3.0-or-later
// Livre de Chaptarr retrouvé dans BookOrbit (#528), pour la puce « Dans
// BookOrbit » de sa fiche. Aucune route de BookOrbit ne cherche par
// identifiant : on cherche par titre (recherche de BookOrbit, quelques
// candidats), puis on compare dans l'ordre :
//   1. l'ASIN Audible (sur la fiche BookOrbit seulement : lue pour les
//      quelques livres audio candidats quand Chaptarr connaît l'ASIN) ;
//   2. l'ISBN (ISBN-10 ramené à l'ISBN-13) ;
//   3. le titre et un auteur normalisés (accents, casse, ponctuation,
//      sous-titre et ordre des prénoms ignorés), du même type de livre ; un
//      auteur est aussi reconnu dans un nom qui en regroupe plusieurs
//      (« nobody103 & Domagoj Kurmaic », voir `sameAuthor`).
// Le résultat (trouvé ou non) est gardé dix minutes par livre de Chaptarr ;
// un échec de BookOrbit n'est jamais gardé.

import type { BookMediaType, BookorbitMatch, BookorbitMatchMethod } from '@hubarr/shared';
import type { BookorbitClient } from '../../integrations/bookorbit/client';
import type { BookorbitCandidate } from '../../integrations/bookorbit/library';

/** Candidats demandés à la recherche de BookOrbit. */
export const MATCH_CANDIDATES = 10;
/** Fiches lues au plus pour connaître l'ASIN des candidats. */
export const MATCH_DETAILS = 5;
export const MATCH_TTL_MS = 10 * 60_000;
/** Livres gardés au plus (les plus anciens sortent d'abord). */
export const MATCH_CACHE_SIZE = 500;

/** Livre de Chaptarr à retrouver. */
export interface MatchTarget {
  title: string;
  authors: string[];
  kind: BookMediaType | null;
  asin: string | null;
  isbns: string[];
}

const fold = (value: string): string => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/**
 * Titre sans sous-titre (après « : » ou « ; »), ni précision entre
 * parenthèses ou crochets (« (Saga des côtes #1) »).
 */
export function searchTerm(title: string): string {
  const main = title.split(/[:;]/)[0] ?? title;
  const bare = main
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return bare === '' ? title.trim() : bare;
}

/** Clé de comparaison d'un titre : sans accent, ponctuation ni sous-titre. */
export function titleKey(title: string): string {
  return fold(searchTerm(title))
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** Mots d'un nom d'auteur, sans accent ni ponctuation (« Wells, H. G. » → h, g, wells). */
export function authorWords(name: string): string[] {
  return fold(name)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== '');
}

/**
 * Même auteur : tous les mots de l'un se retrouvent dans l'autre, dans
 * n'importe quel ordre (« H. G. Wells » = « Wells, H.G. »). BookOrbit
 * regroupe souvent plusieurs auteurs dans un seul nom (« Shirtaloon, Travis
 * Deverell », « FUSE & Mitz Vah ») : chacun y est reconnu.
 */
export function sameAuthor(a: readonly string[], b: readonly string[]): boolean {
  if (a.length === 0 || b.length === 0) return false;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  const words = new Set(long);
  return short.every((word) => words.has(word));
}

/** Un auteur commun aux deux listes (mots de chaque nom, voir `authorWords`). */
export function shareAuthor(
  a: readonly (readonly string[])[],
  b: readonly (readonly string[])[],
): boolean {
  return a.some((left) => b.some((right) => sameAuthor(left, right)));
}

/** ISBN en 13 chiffres (un ISBN-10 est converti), `null` s'il est invalide. */
export function isbnKey(value: string): string | null {
  const compact = value.replace(/[\s-]/g, '').toUpperCase();
  if (/^\d{13}$/.test(compact)) return compact;
  if (!/^\d{9}[\dX]$/.test(compact)) return null;
  const base = `978${compact.slice(0, 9)}`;
  let sum = 0;
  for (let index = 0; index < base.length; index += 1) {
    sum += Number(base.charAt(index)) * (index % 2 === 0 ? 1 : 3);
  }
  return `${base}${String((10 - (sum % 10)) % 10)}`;
}

const isbnKeys = (values: readonly string[]): Set<string> =>
  new Set(values.flatMap((value) => isbnKey(value) ?? []));

const sameAsin = (a: string | null | undefined, b: string | null): boolean =>
  b !== null && a?.toUpperCase() === b.toUpperCase();

/** Meilleur candidat et la méthode qui l'a reconnu, `null` sans correspondance sûre. */
export function pickMatch(
  target: MatchTarget,
  candidates: readonly BookorbitCandidate[],
): { candidate: BookorbitCandidate; method: BookorbitMatchMethod } | null {
  const byAsin = candidates.find((candidate) => sameAsin(candidate.asin, target.asin));
  if (byAsin !== undefined) return { candidate: byAsin, method: 'asin' };

  const wanted = isbnKeys(target.isbns);
  const byIsbn = candidates.find((candidate) =>
    [...isbnKeys(candidate.isbns)].some((isbn) => wanted.has(isbn)),
  );
  if (byIsbn !== undefined) return { candidate: byIsbn, method: 'isbn' };

  const title = titleKey(target.title);
  const authors = target.authors.map(authorWords).filter((words) => words.length > 0);
  if (title === '' || authors.length === 0) return null;
  const byTitle = candidates.find(
    ({ book }) =>
      (target.kind === null || book.kind === target.kind) &&
      titleKey(book.title) === title &&
      shareAuthor(authors, book.authors.map(authorWords)),
  );
  return byTitle === undefined ? null : { candidate: byTitle, method: 'title' };
}

/** Cherche le livre dans BookOrbit ; l'ASIN des candidats n'est lu que s'il peut servir. */
export async function findBookorbitMatch(
  client: BookorbitClient,
  target: MatchTarget,
): Promise<BookorbitMatch | null> {
  let candidates = await client.candidates(searchTerm(target.title), MATCH_CANDIDATES);
  if (target.asin !== null && pickMatch(target, candidates)?.method !== 'isbn') {
    const audio = candidates
      .filter(({ book }) => book.kind === 'audiobook')
      .slice(0, MATCH_DETAILS);
    const details = new Map(
      await Promise.all(
        audio.map(async ({ book }) => [book.id, await client.identifiers(book.id)] as const),
      ),
    );
    candidates = candidates.map((candidate) => {
      const detail = details.get(candidate.book.id);
      return detail === undefined ? candidate : { ...candidate, ...detail };
    });
  }
  const found = pickMatch(target, candidates);
  if (found === null) return null;
  const { book } = found.candidate;
  return {
    id: book.id,
    title: book.title,
    kind: book.kind,
    progress: book.progress,
    readStatus: book.readStatus,
    method: found.method,
  };
}

/** Correspondances gardées `MATCH_TTL_MS` par livre de Chaptarr. */
export class BookorbitMatchCache {
  #entries = new Map<number, { at: number; match: BookorbitMatch | null }>();

  constructor(readonly now: () => number = Date.now) {}

  async get(
    bookId: number,
    load: () => Promise<BookorbitMatch | null>,
  ): Promise<BookorbitMatch | null> {
    const cached = this.#entries.get(bookId);
    if (cached !== undefined && this.now() - cached.at < MATCH_TTL_MS) return cached.match;
    const match = await load();
    this.#entries.delete(bookId);
    this.#entries.set(bookId, { at: this.now(), match });
    while (this.#entries.size > MATCH_CACHE_SIZE) {
      const oldest = this.#entries.keys().next();
      if (oldest.done === true) break;
      this.#entries.delete(oldest.value);
    }
    return match;
  }
}
