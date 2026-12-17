// SPDX-License-Identifier: AGPL-3.0-or-later
// Classement des versions d'un livre audio trouvées par Prowlarr (#510), sans
// appel réseau (testé seul). Chaque version reçoit un score et, s'il y a lieu,
// des motifs de rejet affichés à côté d'elle :
// - titre : tous les mots du titre dans le nom (+40), ou les trois quarts pour
//   un titre de plusieurs mots (+25) ; sinon rejet `title` ;
// - auteur : nom de famille d'un des auteurs dans le nom (+20) ;
// - tome : numéro (« Book 3 », « Tome 03 », « T3 », « #3 », « Vol. 3 »)
//   identique à celui du livre (+10), différent : rejet `sequence` ;
// - format : m4b (+15), m4a ou aac (+10), mp3, flac, opus ou ogg (+5) ; livre
//   numérique seul (epub, pdf…) : rejet `ebook` ;
// - intégrale (`unabridged`, `intégrale`, `ungekürzt`) : +5 ; mot exclu
//   (`sample`, `abridged`, `extrait`…) : rejet `excluded` ;
// - taille : moins de 20 Mo ou plus de 10 Go, rejet ; inconnue : rien ;
// - sources : torrent sans source, rejet ; sinon jusqu'à +10 (50 sources) ;
//   usenet : +5 ;
// - langue : reconnue dans le nom, sinon celle de l'indexeur ; hors des
//   langues acceptées (si la liste n'est pas vide) : rejet `language` ;
// - protocole : torrent pour un client usenet, ou l'inverse : rejet `protocol`
//   (le client choisi ne pourrait pas la recevoir, #531).
// Le narrateur n'est pas connu des suivis Audible : il n'entre pas en compte.

import type {
  AudiobookFormat,
  AudiobookLanguage,
  AudiobookRejection,
  AudiobookRelease,
  ProwlarrRelease,
} from '@hubarr/shared';
import { normalizeTitle } from '../audible/chaptarr-match';

export const MIN_SIZE = 20 * 1024 * 1024;
export const MAX_SIZE = 10 * 1024 * 1024 * 1024;

/** Livre cherché : titre, numéro dans la série, auteurs (« A, B »). */
export interface AudiobookTarget {
  title: string;
  sequence: string | null;
  authors: string;
}

export interface RankOptions {
  /** Langues acceptées ; vide : toutes. */
  languages: readonly AudiobookLanguage[];
  /** Langue de chaque indexeur (`fr-FR`), par identifiant. */
  indexerLanguages: ReadonlyMap<number, string | null>;
  /** Protocole du client choisi ; absent : pas de contrôle. */
  protocol?: 'torrent' | 'usenet' | undefined;
}

/** Texte envoyé à Prowlarr : le titre seul, ponctuation retirée (le classement trie ensuite). */
export function searchQuery(target: Pick<AudiobookTarget, 'title'>): string {
  return target.title
    .replace(/[^\p{L}\p{N}'’]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const words = (value: string): string[] =>
  normalizeTitle(value)
    .split(' ')
    .filter((word) => word.length > 1);

/** Part des mots du titre présents dans le nom (0 à 1). */
export function titleCoverage(title: string, release: ReadonlySet<string>): number {
  const needed = words(title);
  if (needed.length === 0) return 0;
  return needed.filter((word) => release.has(word)).length / needed.length;
}

/** Nom de famille d'un des auteurs présent dans le nom. */
export function authorMatches(authors: string, release: ReadonlySet<string>): boolean {
  return authors
    .split(/,|&| and /)
    .map((name) => words(name).at(-1))
    .some((last) => last !== undefined && last.length >= 3 && release.has(last));
}

const SEQUENCE_RE =
  /(?:\bbook|\btome|\bvol(?:ume)?|\bband|\blibro|\blivre|\bpart(?:ie)?|#|\bt)[\s._-]*0*(\d{1,3}(?:[.,]5)?)(?![\d])/gi;

/** Numéros de tome trouvés dans le nom (`"3"`, `"2.5"`). */
export function releaseSequences(title: string): string[] {
  const found = new Set<string>();
  for (const match of title.matchAll(SEQUENCE_RE)) {
    if (match[1] !== undefined) found.add(String(Number(match[1].replace(',', '.'))));
  }
  return [...found];
}

/** Numéro du livre (« 3 », « 2.5 », « Livre 3 ») ramené à sa forme courte. */
export function bookSequence(sequence: string | null): string | null {
  const match = /\d+(?:[.,]\d+)?/.exec(sequence ?? '');
  return match === null ? null : String(Number(match[0].replace(',', '.')));
}

const FORMAT_SCORES: Record<AudiobookFormat, number> = {
  m4b: 15,
  m4a: 10,
  aac: 10,
  mp3: 5,
  flac: 5,
  opus: 5,
  ogg: 5,
};
const FORMAT_ORDER = Object.keys(FORMAT_SCORES) as AudiobookFormat[];
const EBOOK_WORDS = new Set(['epub', 'pdf', 'mobi', 'azw', 'azw3', 'cbz', 'cbr']);

/** Format audio le mieux noté du nom, `null` s'il n'en cite aucun. */
export function releaseFormat(release: ReadonlySet<string>): AudiobookFormat | null {
  return FORMAT_ORDER.find((format) => release.has(format)) ?? null;
}

const EXCLUDED_RE = /\b(sample|abridged|excerpt|extrait|preview|teaser|leseprobe)\b/i;
const UNABRIDGED_RE = /\b(unabridged|integrale?|ungekurzt)\b/;

/** Mots de langue reconnus dans un nom (codes courts trop ambigus évités, sauf `fr` et `vf`). */
const LANGUAGE_WORDS: Record<string, AudiobookLanguage> = {
  english: 'en',
  eng: 'en',
  french: 'fr',
  francais: 'fr',
  fr: 'fr',
  vf: 'fr',
  vff: 'fr',
  german: 'de',
  deutsch: 'de',
  ger: 'de',
  spanish: 'es',
  espanol: 'es',
  castellano: 'es',
  italian: 'it',
  italiano: 'it',
  ita: 'it',
  dutch: 'nl',
  nederlands: 'nl',
  portuguese: 'pt',
  portugues: 'pt',
  swedish: 'sv',
  svenska: 'sv',
  polish: 'pl',
  polski: 'pl',
  japanese: 'ja',
};

/** Langues citées dans le nom, dans l'ordre. */
export function releaseLanguages(release: readonly string[]): AudiobookLanguage[] {
  const found: AudiobookLanguage[] = [];
  for (const word of release) {
    const language = LANGUAGE_WORDS[word];
    if (language !== undefined && !found.includes(language)) found.push(language);
  }
  return found;
}

/** Langue d'un indexeur (`fr-FR` → `fr`), `null` si absente. */
export function indexerLanguage(value: string | null | undefined): string | null {
  const code = value?.split(/[-_]/)[0]?.toLowerCase();
  return code === undefined || code === '' ? null : code;
}

export function rankRelease(
  release: ProwlarrRelease,
  target: AudiobookTarget,
  options: RankOptions,
): AudiobookRelease {
  const tokens = normalizeTitle(release.title).split(' ');
  const set = new Set(tokens);
  const rejections: AudiobookRejection[] = [];
  let score = 0;

  const coverage = titleCoverage(target.title, set);
  if (coverage === 1) score += 40;
  else if (coverage >= 0.75 && words(target.title).length > 1) score += 25;
  else rejections.push('title');

  const authorMatch = authorMatches(target.authors, set);
  if (authorMatch) score += 20;

  const wanted = bookSequence(target.sequence);
  const sequences = releaseSequences(release.title);
  if (wanted !== null && sequences.length > 0) {
    if (sequences.includes(wanted)) score += 10;
    else rejections.push('sequence');
  }

  const format = releaseFormat(set);
  if (format !== null) score += FORMAT_SCORES[format];
  else if (tokens.some((token) => EBOOK_WORDS.has(token))) rejections.push('ebook');

  const unabridged = UNABRIDGED_RE.test(tokens.join(' '));
  if (unabridged) score += 5;
  const excluded = EXCLUDED_RE.exec(tokens.join(' '));
  if (excluded !== null) rejections.push('excluded');

  if (release.size > 0 && release.size < MIN_SIZE) rejections.push('size_small');
  if (release.size > MAX_SIZE) rejections.push('size_large');

  if (release.protocol === 'torrent') {
    if (release.seeders === 0) rejections.push('no_seeders');
    else score += Math.min(release.seeders ?? 0, 50) / 5;
  } else if (release.protocol === 'usenet') {
    score += 5;
  }

  const named = releaseLanguages(tokens);
  const language =
    named[0] ??
    (release.indexerId === null
      ? null
      : indexerLanguage(options.indexerLanguages.get(release.indexerId)));
  if (options.languages.length > 0 && language !== null) {
    const accepted = (code: string) => (options.languages as readonly string[]).includes(code);
    const ok = named.length > 0 ? named.some(accepted) : accepted(language);
    if (!ok) rejections.push('language');
  }

  if (options.protocol !== undefined && release.protocol !== options.protocol) {
    rejections.push('protocol');
  }

  return {
    guid: release.guid,
    title: release.title,
    indexerId: release.indexerId,
    indexer: release.indexer,
    protocol: release.protocol,
    size: release.size,
    ageHours: release.ageHours,
    seeders: release.seeders,
    leechers: release.leechers,
    format,
    language,
    authorMatch,
    unabridged,
    score: Math.round(score),
    rejections,
    excludedWord: excluded?.[1] ?? null,
  };
}

/** Versions classées : acceptées d'abord, meilleur score, puis plus de sources, puis plus récentes. */
export function rankReleases(
  releases: readonly ProwlarrRelease[],
  target: AudiobookTarget,
  options: RankOptions,
): AudiobookRelease[] {
  return releases
    .map((release) => rankRelease(release, target, options))
    .sort(
      (a, b) =>
        Number(a.rejections.length > 0) - Number(b.rejections.length > 0) ||
        b.score - a.score ||
        (b.seeders ?? 0) - (a.seeders ?? 0) ||
        a.ageHours - b.ageHours,
    );
}
