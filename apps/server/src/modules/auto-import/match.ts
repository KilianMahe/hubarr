// SPDX-License-Identifier: AGPL-3.0-or-later
// Import automatique (lot 12) : décision fichier par fichier, en fonctions
// pures testées seules. Les faits (aperçu de l'import manuel, historique du
// grab, analyseur de noms, bibliothèque) sont lus par `planner.ts`.
//
// Correspondance du film ou de la série, première réponse retenue parmi :
//   1. l'application elle-même (aperçu de l'import manuel) ;
//   2. ce pour quoi la release a été récupérée (historique `grabbed`) ;
//   3. l'analyseur de noms de l'application (`/parse`, nom du fichier puis de la release) ;
//   4. le titre exact d'un élément de la bibliothèque (titres alternatifs compris),
//      et l'année pour un film.
// Toutes les sources sont consultées : si deux d'entre elles désignent des
// éléments différents, le fichier est ignoré (`conflict`). Un film doit aussi
// correspondre sur l'année de la release quand elle est connue.
//
// Lidarr (lot 35d) : règle plus stricte, sans analyseur ni titre — un fichier
// n'est importé que si Lidarr l'a identifié lui-même (album, édition et
// pistes, sans refus) et que cet album est celui du grab (`decideMusicDownload`).
// Chaptarr (lot 36d) : même règle, livre et édition au lieu de l'album et des
// pistes (`decideBookDownload`).
//
// Épisodes (Sonarr) : ceux de l'aperçu, sinon ceux reconnus par l'analyseur,
// sinon saison et épisode, numérotation absolue ou date de diffusion,
// rapprochés des épisodes de la série ; en dernier recours, ceux du grab pour
// un téléchargement d'un seul fichier.

import type { ArrKind, AutoImportSkipReason, AutoImportSource } from '@hubarr/shared';

/** Film ou série de la bibliothèque, avec ses titres normalisés. */
export interface LibraryTitle {
  id: number;
  title: string;
  year: number | null;
  /** Années acceptées pour un film (année et année secondaire). */
  years: number[];
  /** Titres normalisés (`normalizeTitle`) : titre, titre original, titres alternatifs. */
  titles: string[];
}

/** Résultat de l'analyseur de noms de l'application. */
export interface ParsedName {
  /** Film ou série reconnu par l'application, `null` sinon. */
  matchId: number | null;
  titles: string[];
  year: number | null;
  seasonNumber: number | null;
  episodeNumbers: number[];
  absoluteEpisodeNumbers: number[];
  /** Date de diffusion (`AAAA-MM-JJ`), séries quotidiennes. */
  airDate: string | null;
  /** Épisodes reconnus par l'application (série connue). */
  episodeIds: number[];
}

export interface SeriesEpisode {
  id: number;
  seasonNumber: number;
  episodeNumber: number;
  absoluteEpisodeNumber: number | null;
  airDate: string | null;
}

export interface FileFacts {
  path: string;
  name: string;
  size: number;
  /** Film, série ou album (Lidarr) proposé par l'aperçu de l'application. */
  appId: number | null;
  /** Épisodes (Sonarr) ou pistes (Lidarr) proposés par l'aperçu. */
  appEpisodeIds: number[];
  /** Lidarr : édition de l'album identifiée (`albumReleaseId`) ; Chaptarr : édition du livre. */
  appReleaseId?: number | null;
  rejections: string[];
  /** Analyse du nom du fichier. */
  parse: ParsedName | null;
}

export interface DownloadFacts {
  downloadId: string;
  title: string;
  message: string | null;
  /** Films ou séries visés par le grab (historique et élément de la file). */
  grabIds: number[];
  grabEpisodeIds: number[];
  /** Analyse du nom de la release. */
  releaseParse: ParsedName | null;
  files: FileFacts[];
}

export interface FileDecision {
  file: FileFacts;
  import: boolean;
  source: AutoImportSource | null;
  reason: AutoImportSkipReason | null;
  rejections: string[];
  targetId: number | null;
  episodeIds: number[];
}

/** Titre comparable : sans accents, casse, ponctuation ni espaces ; « & » vaut « and ». */
export function normalizeTitle(title: string): string {
  return title
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^\p{L}\p{N}]/gu, '');
}

const baseName = (path: string): string => path.split(/[\\/]/).pop() ?? path;

/** Échantillon : `sample` en mot isolé dans le nom du fichier, ou refus de l'application. */
export function isSample(file: FileFacts): boolean {
  if (/(^|[^a-z0-9])sample([^a-z0-9]|$)/i.test(baseName(file.path))) return true;
  return file.rejections.some((reason) => /\bsample\b/i.test(reason));
}

/** Élément de la bibliothèque au titre exact (un seul), sur l'année pour un film. */
export function titleMatch(
  kind: ArrKind,
  library: readonly LibraryTitle[],
  parses: readonly (ParsedName | null)[],
): number | null {
  for (const parsed of parses) {
    if (parsed === null) continue;
    const year = parsed.year;
    // Un film sans année n'est pas rapproché par son seul titre.
    if (kind === 'radarr' && year === null) continue;
    const wanted = new Set(parsed.titles.map(normalizeTitle).filter((title) => title !== ''));
    if (wanted.size === 0) continue;
    const found = library.filter(
      (entry) =>
        entry.titles.some((title) => wanted.has(title)) &&
        (year === null || entry.years.length === 0 || entry.years.includes(year)),
    );
    if (found.length === 1) return found[0]?.id ?? null;
  }
  return null;
}

interface Candidate {
  source: AutoImportSource;
  id: number;
}

/** Réponses des sources, dans l'ordre d'essai (sans doublon de source). */
export function candidatesOf(
  kind: ArrKind,
  file: FileFacts,
  download: DownloadFacts,
  library: readonly LibraryTitle[],
): Candidate[] {
  const result: Candidate[] = [];
  if (file.appId !== null) result.push({ source: 'app', id: file.appId });
  for (const id of new Set(download.grabIds)) result.push({ source: 'grab', id });
  for (const parsed of [file.parse, download.releaseParse]) {
    if (parsed?.matchId != null) result.push({ source: 'parse', id: parsed.matchId });
  }
  const byTitle = titleMatch(kind, library, [file.parse, download.releaseParse]);
  if (byTitle !== null) result.push({ source: 'title', id: byTitle });
  return result;
}

const skip = (
  file: FileFacts,
  reason: AutoImportSkipReason,
  partial: Partial<Pick<FileDecision, 'source' | 'targetId' | 'episodeIds' | 'rejections'>> = {},
): FileDecision => ({
  file,
  import: false,
  source: partial.source ?? null,
  reason,
  rejections: partial.rejections ?? [],
  targetId: partial.targetId ?? null,
  episodeIds: partial.episodeIds ?? [],
});

/** Épisodes d'un fichier rapprochés par numéros ou date ; vide si l'un manque. */
export function episodesByNumbers(
  parsed: ParsedName | null,
  episodes: readonly SeriesEpisode[],
): number[] {
  if (parsed === null) return [];
  if (parsed.airDate !== null) {
    return episodes.filter((episode) => episode.airDate === parsed.airDate).map((e) => e.id);
  }
  const pick = (numbers: readonly number[], find: (n: number) => SeriesEpisode | undefined) => {
    const found = numbers.map(find).filter((episode) => episode !== undefined);
    return found.length === numbers.length ? found.map((episode) => episode.id) : [];
  };
  if (parsed.seasonNumber !== null && parsed.episodeNumbers.length > 0) {
    return pick(parsed.episodeNumbers, (n) =>
      episodes.find((e) => e.seasonNumber === parsed.seasonNumber && e.episodeNumber === n),
    );
  }
  if (parsed.absoluteEpisodeNumbers.length > 0) {
    return pick(parsed.absoluteEpisodeNumbers, (n) =>
      episodes.find((e) => e.absoluteEpisodeNumber === n),
    );
  }
  return [];
}

const sameSet = (a: readonly number[], b: readonly number[]): boolean =>
  a.length === b.length && new Set([...a, ...b]).size === new Set(a).size;

/**
 * Épisodes d'un fichier de la série retenue : aperçu, analyseur (épisodes
 * reconnus, puis numéros), grab d'un téléchargement d'un seul fichier.
 * `null` si l'aperçu et l'analyseur se contredisent.
 */
export function resolveEpisodes(
  file: FileFacts,
  download: DownloadFacts,
  seriesId: number,
  episodes: readonly SeriesEpisode[],
): number[] | null {
  const fromApp = file.appId === seriesId ? file.appEpisodeIds : [];
  const single = download.files.length === 1;
  const parsed = file.parse ?? (single ? download.releaseParse : null);
  const recognized =
    parsed !== null && parsed.matchId === seriesId && parsed.episodeIds.length > 0
      ? parsed.episodeIds
      : [];
  const fromParse = recognized.length > 0 ? recognized : episodesByNumbers(parsed, episodes);
  if (fromApp.length > 0 && fromParse.length > 0 && !sameSet(fromApp, fromParse)) return null;
  if (fromApp.length > 0) return [...fromApp];
  if (fromParse.length > 0) return [...fromParse];
  if (single) {
    const known = new Set(episodes.map((episode) => episode.id));
    return download.grabEpisodeIds.filter((id) => known.has(id));
  }
  return [];
}

/**
 * Décision pour chaque fichier d'un téléchargement, avant la vérification
 * finale par l'application (`rejected`, faite par `planner.ts`).
 */
export function decideDownload(
  kind: ArrKind,
  download: DownloadFacts,
  library: readonly LibraryTitle[],
  episodesOf: (seriesId: number) => readonly SeriesEpisode[],
): FileDecision[] {
  const videos = download.files.filter((file) => !isSample(file));
  return download.files.map((file) => {
    if (isSample(file)) return skip(file, 'sample');
    if (kind === 'radarr' && videos.length > 1) return skip(file, 'multiple_videos');

    const candidates = candidatesOf(kind, file, download, library);
    const first = candidates[0];
    if (first === undefined) return skip(file, 'no_match');
    const base = { source: first.source, targetId: first.id };
    if (candidates.some((candidate) => candidate.id !== first.id)) {
      return skip(file, 'conflict', base);
    }
    const target = library.find((entry) => entry.id === first.id);
    if (target === undefined) return skip(file, 'no_match');

    if (kind === 'radarr') {
      const year = file.parse?.year ?? download.releaseParse?.year ?? null;
      if (year !== null && target.years.length > 0 && !target.years.includes(year)) {
        return skip(file, 'year_mismatch', base);
      }
      return { file, import: true, reason: null, rejections: [], episodeIds: [], ...base };
    }

    const episodeIds = resolveEpisodes(file, download, target.id, episodesOf(target.id));
    if (episodeIds === null) return skip(file, 'conflict', base);
    if (episodeIds.length === 0) return skip(file, 'no_episodes', base);
    return { file, import: true, reason: null, rejections: [], episodeIds, ...base };
  });
}

/**
 * Fichiers identifiés par l'application seule (Lidarr, Chaptarr) : importés
 * s'ils sont identifiés entièrement (`complete`, sinon `incomplete`), sans
 * refus, et visent l'un des éléments du grab.
 */
function decideIdentified(
  download: DownloadFacts,
  complete: (file: FileFacts) => boolean,
  incomplete: AutoImportSkipReason,
): FileDecision[] {
  const grabbed = new Set(download.grabIds);
  return download.files.map((file) => {
    if (isSample(file)) return skip(file, 'sample');
    if (file.appId === null) return skip(file, 'no_match', { rejections: file.rejections });
    const base = { source: 'app' as const, targetId: file.appId };
    if (file.rejections.length > 0) {
      return skip(file, 'rejected', { ...base, rejections: file.rejections });
    }
    if (!complete(file)) return skip(file, incomplete, base);
    if (grabbed.size === 0) return skip(file, 'no_grab', base);
    if (!grabbed.has(file.appId)) return skip(file, 'conflict', base);
    return {
      file,
      import: true,
      reason: null,
      rejections: [],
      episodeIds: [...file.appEpisodeIds],
      ...base,
    };
  });
}

/**
 * Lidarr (lot 35d) : fichier importé seulement s'il est identifié par Lidarr
 * (album, édition, pistes, sans refus) et si l'album est l'un de ceux du grab.
 * Les refus de l'aperçu ne sont pas passés outre, contrairement aux films et
 * séries, dont l'aperçu refuse justement ce que Hubarr vient corriger.
 */
export function decideMusicDownload(download: DownloadFacts): FileDecision[] {
  return decideIdentified(
    download,
    (file) => file.appEpisodeIds.length > 0 && (file.appReleaseId ?? null) !== null,
    'no_tracks',
  );
}

/**
 * Chaptarr (lot 36d) : fichier importé seulement s'il est identifié par
 * Chaptarr (livre et édition, sans refus) et si le livre est l'un de ceux du grab.
 */
export function decideBookDownload(download: DownloadFacts): FileDecision[] {
  return decideIdentified(download, (file) => (file.appReleaseId ?? null) !== null, 'no_edition');
}
