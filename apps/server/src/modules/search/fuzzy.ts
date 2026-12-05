// SPDX-License-Identifier: AGPL-3.0-or-later
// Correspondance tolérante de la recherche globale (lot 37) : algorithme
// maison, sans dépendance, sur le texte normalisé de `ranker.ts` (sans
// accents, ni casse, ni ponctuation).
//
// Chaque titre candidat (titre, titre original, titre de tri, auteur…) reçoit
// la meilleure des correspondances suivantes, de la plus forte à la plus
// lâche :
// - `exact` : titre identique, espaces ignorés (« spiderman » = « Spider-Man ») ;
// - `prefix` : le titre commence par la requête ;
// - `words` : chaque mot de la requête commence un mot du titre, dans
//   n'importe quel ordre (« ring lord » → « The Lord of the Rings ») ;
// - `contains` : le titre contient la requête ;
// - `fuzzy` : chaque mot de la requête est à quelques fautes d'un mot du titre
//   (aucune jusqu'à 3 lettres, 1 jusqu'à 5, 2 jusqu'à 8, 3 au-delà), le
//   dernier pouvant être un début de mot mal tapé, avec une faute de moins
//   (« intersetl » → « Interstellar »). Moins de fautes, meilleur rang.
// Un titre court passe devant un titre long de même correspondance
// (« Dune » avant « Dune : Deuxième partie »).

import type { SearchMatch } from '@hubarr/shared';
import { levenshtein, normalize } from './ranker';

const BASE: Record<SearchMatch, number> = {
  exact: 1000,
  prefix: 800,
  words: 600,
  contains: 400,
  fuzzy: 300,
};
/** Points retirés à une correspondance sur un champ secondaire (auteur, cycle d'un livre). */
export const SECONDARY_COST = 150;
/** Points retirés par faute de frappe (une correspondance `fuzzy` reste sous `contains`). */
const TYPO_COST = 40;
/** Requête normalisée la plus courte pour laquelle les fautes sont tolérées. */
export const FUZZY_MIN_LENGTH = 4;

export interface Scored {
  match: SearchMatch;
  score: number;
}

/** Requête préparée une fois pour toutes les lignes. */
export interface PreparedQuery {
  text: string;
  compact: string;
  words: string[];
}

const len = (s: string) => Array.from(s).length;

export function prepareQuery(query: string): PreparedQuery {
  const text = normalize(query);
  return { text, compact: text.replace(/ /g, ''), words: text === '' ? [] : text.split(' ') };
}

/** Fautes tolérées pour un mot de la requête, selon sa longueur. */
export function tolerance(word: string): number {
  const l = len(word);
  return l <= 3 ? 0 : l <= 5 ? 1 : l <= 8 ? 2 : 3;
}

/**
 * Plus petit nombre de fautes entre un mot de la requête et un mot du titre,
 * `null` au-delà de la tolérance. `partial` : le mot peut n'être que le début
 * de celui du titre (dernier mot, encore en cours de frappe).
 */
function wordTypos(word: string, target: string, partial: boolean): number | null {
  if (word === target || (partial && target.startsWith(word))) return 0;
  const max = tolerance(word);
  if (max === 0) return null;
  const wl = len(word);
  const tl = len(target);
  let best: number | null = null;
  if (Math.abs(wl - tl) <= max) {
    const d = levenshtein(word, target);
    if (d <= max) best = d;
  }
  // Début du mot du titre mal tapé : une faute de moins tolérée, pour qu'un mot
  // court ne trouve pas tous ceux qui lui ressemblent (« dune » ≠ « Dunkerque »).
  const partialMax = max - 1;
  if (partial && partialMax > 0 && tl > wl) {
    const chars = Array.from(target);
    for (const cut of [wl, wl + 1]) {
      if (cut >= tl) continue;
      const d = levenshtein(word, chars.slice(0, cut).join(''));
      if (d <= partialMax && (best === null || d < best)) best = d;
    }
  }
  return best;
}

/** Fautes cumulées pour que chaque mot de la requête trouve un mot distinct du titre. */
function fuzzyTypos(query: PreparedQuery, titleWords: readonly string[]): number | null {
  if (len(query.text) < FUZZY_MIN_LENGTH || titleWords.length < query.words.length) return null;
  const used = new Set<number>();
  let typos = 0;
  for (const [i, word] of query.words.entries()) {
    const partial = i === query.words.length - 1;
    let best: { index: number; typos: number } | null = null;
    for (const [index, target] of titleWords.entries()) {
      if (used.has(index)) continue;
      const t = wordTypos(word, target, partial);
      if (t !== null && (best === null || t < best.typos)) best = { index, typos: t };
      if (best?.typos === 0) break;
    }
    if (best === null) return null;
    used.add(best.index);
    typos += best.typos;
  }
  return typos;
}

/** Correspondance d'un titre déjà normalisé, `null` s'il ne correspond pas. */
export function scoreTitle(query: PreparedQuery, title: string): Scored | null {
  if (query.text === '' || title === '') return null;
  // Écart de longueur : départage les titres d'une même correspondance.
  const extra = Math.min(50, Math.max(0, len(title) - len(query.text)));
  if (title === query.text || title.replace(/ /g, '') === query.compact) {
    return { match: 'exact', score: BASE.exact };
  }
  if (title.startsWith(query.text)) return { match: 'prefix', score: BASE.prefix - extra };
  const words = title.split(' ');
  if (query.words.every((w) => words.some((t) => t.startsWith(w)))) {
    return { match: 'words', score: BASE.words - extra };
  }
  if (title.includes(query.text)) return { match: 'contains', score: BASE.contains - extra };
  const typos = fuzzyTypos(query, words);
  if (typos !== null) return { match: 'fuzzy', score: BASE.fuzzy - typos * TYPO_COST - extra };
  return null;
}

/** Meilleure correspondance parmi les titres normalisés d'une ligne. */
export function bestScore(query: PreparedQuery, titles: readonly string[]): Scored | null {
  let best: Scored | null = null;
  for (const title of titles) {
    const scored = scoreTitle(query, title);
    if (scored !== null && (best === null || scored.score > best.score)) best = scored;
  }
  return best;
}

export interface Rankable {
  /** Titres normalisés (`normalize`) cherchés. */
  keys: readonly string[];
  /** Champs secondaires normalisés (auteur, cycle), classés après les titres. */
  secondary?: readonly string[];
  /** Titre affiché, départage alphabétique. */
  title: string;
}

/** Lignes qui correspondent, de la meilleure à la moins bonne. */
export function fuzzyRank<T extends Rankable>(
  rows: readonly T[],
  query: string,
): (T & { scored: Scored })[] {
  const prepared = prepareQuery(query);
  const out: (T & { scored: Scored })[] = [];
  for (const row of rows) {
    let scored = bestScore(prepared, row.keys);
    const other = row.secondary === undefined ? null : bestScore(prepared, row.secondary);
    if (other !== null && (scored === null || other.score - SECONDARY_COST > scored.score)) {
      scored = { match: other.match, score: other.score - SECONDARY_COST };
    }
    if (scored !== null) out.push({ ...row, scored });
  }
  return out.sort(
    (a, b) =>
      b.scored.score - a.scored.score || a.title.toLowerCase().localeCompare(b.title.toLowerCase()),
  );
}
