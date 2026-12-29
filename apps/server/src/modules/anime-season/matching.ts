// SPDX-License-Identifier: AGPL-3.0-or-later
// Rapprochement d'un animé AniList et d'une série TVDB (#608, refondu en #610
// sur le modèle de Shoko Server) : les ids de la table ne sont que des indices,
// vérifiés avant d'être retenus, et un rapprochement par titre exige aussi une
// date de première diffusion concordante. De la règle la plus sûre à la moins
// sûre :
// 0. correspondance mémorisée à la main : retenue telle quelle ;
// 1. suite écartée : la table place l'animé en saison TVDB > 1, ou AniList lui
//    connaît un animé précédent (relation `PREQUEL`) ;
// 2. indice de la table présent dans la bibliothèque de l'instance (id TVDB,
//    IMDb ou TMDB) : la série de la bibliothèque ;
// 3. indice TVDB de la table confirmé par sa fiche (recherche Sonarr
//    `tvdb:<id>`) : titre proche, ou première diffusion à quelques jours ;
// 4. recherche Sonarr par titres (anglais, romaji, synonymes en lettres
//    latines, puis variantes sans suffixe de suite ni sous-titre, enfin les
//    synonymes restants si rien n'est retenu) : retenue si
//    le titre concorde (identique ou variante) **et** la première diffusion est
//    à quelques jours ; dates inconnues : titre identique et même année ;
// 5. sinon « à vérifier », avec les candidats classés (titre, puis date), la
//    fiche de l'indice écarté comprise.
// Le statut `existing` vient ensuite de la bibliothèque de l'instance (id
// TVDB, ou id IMDb ou TMDB de la série retenue). Une suite garde les ids de sa
// série d'origine (table, animés précédents, correspondances mémorisées) pour
// dire si l'instance la suit déjà (`sequelFollowed`) ; son id TVDB devient la
// correspondance de la suite, importable si la série n'est pas suivie. Sans id
// TVDB connu, la recherche par titres propose des candidats, à choisir comme
// pour une ligne « à vérifier ».

import type { AnimeSeasonCandidate, AnimeSeasonMatch, AnimeSeasonRow } from '@hubarr/shared';
import { anilistAnimeUrl } from '@hubarr/shared';
import type { AnimeIds } from '../../integrations/anilist/anime-ids';
import type { AnilistMedia } from '../../integrations/anilist/client';
import { seriesImage } from '../../integrations/sonarr/normalize';
import type { SonarrSeriesResource } from '../../integrations/sonarr/types';

/**
 * Titres complets cherchés d'abord dans Sonarr pour un animé ; les suivants
 * (autres synonymes) ne le sont que si ceux-ci et leurs variantes ne donnent rien.
 */
export const FIRST_LOOKUP_TITLES = 4;
/** Variantes (sans suffixe de suite, sans sous-titre) cherchées au plus. */
export const MAX_VARIANT_TITLES = 2;
/** Candidats proposés au plus pour une ligne « à vérifier ». */
export const MAX_CANDIDATES = 6;
/**
 * Écart maximal entre les premières diffusions d'AniList et de TVDB, en jours :
 * fuseaux horaires, avant-première ou diffusion décalée d'une plateforme.
 */
export const ALIGNED_DAYS = 7;

/**
 * Titre comparable : minuscules, sans accents ni ponctuation ni espaces
 * (« Sousou no Frieren: Part 2 » → `sousounofrierenpart2`). Les lettres
 * d'autres écritures (kana, kanji) sont gardées.
 */
export function normalizeTitle(title: string): string {
  return title
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^\p{L}\p{N}]/gu, '');
}

/** Au moins une lettre latine : « わたカタ » n'en a aucune, « Re:Zero 3 » si. */
const LATIN = /\p{Script=Latin}/u;

/**
 * Titres d'un animé à chercher dans Sonarr, sans doublon : l'anglais d'abord
 * (celui que TVDB retient le plus souvent), puis le romaji et les synonymes.
 * Les titres sans lettre latine (synonymes en kana ou kanji) sont écartés :
 * la recherche TVDB de Sonarr (SkyHook, en anglais) ne les trouve pas et peut
 * même échouer dessus (erreur 500 après une longue attente).
 */
export function lookupTitles(media: AnilistMedia): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const title of [media.titleEnglish, media.titleRomaji, ...media.synonyms]) {
    if (title === null || !LATIN.test(title)) continue;
    const key = normalizeTitle(title);
    if (key === '' || seen.has(key)) continue;
    seen.add(key);
    out.push(title);
  }
  return out;
}

/** Suffixe de suite en fin de titre : « 2nd Season », « Season 2 », « Part 2 », « II »… */
const SEQUEL_SUFFIX =
  /[\s:,-]+(?:\d+(?:st|nd|rd|th)\s+season|season\s+\d+|s\d+|part\s+\d+|\d+(?:st|nd|rd|th)?\s+cour|cour\s+\d+|[ivx]{1,4}|\d{1,2})$/i;
/** Séparateur de sous-titre : « : », ou « - », « – », « — » entourés d'espaces. */
const SUBTITLE = /\s*:\s*|\s[-–—]\s/;

/**
 * Variantes d'un titre : sans suffixe de suite, puis sans sous-titre
 * (« Girls und Panzer: Motto Love Love Sakusen Desu! » → « Girls und Panzer »).
 * Une variante trop courte (moins de trois lettres utiles) est écartée.
 */
export function titleVariants(title: string): string[] {
  const out: string[] = [];
  const add = (value: string) => {
    const trimmed = value.trim();
    if (normalizeTitle(trimmed).length >= 3 && !out.includes(trimmed) && trimmed !== title) {
      out.push(trimmed);
    }
  };
  const stripped = title.replace(SEQUEL_SUFFIX, '');
  add(stripped);
  const [head] = stripped.split(SUBTITLE);
  if (head !== undefined) add(head);
  return out;
}

/**
 * Titres d'un animé, sans doublon (normalisés) : premiers titres complets,
 * leurs variantes, et synonymes restants (dernier recours).
 */
export function searchTitles(media: AnilistMedia): {
  full: string[];
  variants: string[];
  others: string[];
} {
  const titles = lookupTitles(media);
  const full = titles.slice(0, FIRST_LOOKUP_TITLES);
  const others = titles.slice(FIRST_LOOKUP_TITLES);
  const seen = new Set(full.map(normalizeTitle));
  const variants: string[] = [];
  for (const title of full) {
    for (const variant of titleVariants(title)) {
      const key = normalizeTitle(variant);
      if (seen.has(key) || variants.length === MAX_VARIANT_TITLES) continue;
      seen.add(key);
      variants.push(variant);
    }
  }
  return { full, variants, others };
}

/** Jour (depuis l'époque) d'une date complète `AAAA-MM-JJ…`, sinon `null`. */
function dayOf(date: string | null | undefined): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date ?? '');
  if (match === null) return null;
  const time = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(time) ? null : Math.round(time / 86_400_000);
}

/** Écart en jours entre les premières diffusions d'AniList et de TVDB, `null` si l'une est inconnue. */
export function airGap(media: AnilistMedia, raw: SonarrSeriesResource): number | null {
  const anilist = dayOf(media.startDate);
  const tvdb = dayOf(raw.firstAired);
  return anilist === null || tvdb === null ? null : Math.abs(anilist - tvdb);
}

/** Année de première diffusion d'un résultat Sonarr. */
function yearOf(raw: SonarrSeriesResource): number | null {
  if (raw.year !== undefined && raw.year > 0) return raw.year;
  const year = /^(\d{4})/.exec(raw.firstAired ?? '')?.[1];
  return year === undefined ? null : Number(year);
}

/** Titre principal et titres alternatifs d'un résultat Sonarr, normalisés. */
function titlesOf(raw: SonarrSeriesResource): string[] {
  const titles = [raw.title ?? '', ...(raw.alternateTitles ?? []).map((alt) => alt.title ?? '')];
  return [...new Set(titles.map(normalizeTitle).filter((title) => title !== ''))];
}

/**
 * Concordance des titres : `exact` (un titre de l'animé), `close` (une
 * variante de l'animé, ou le titre du résultat sans son sous-titre), `none`.
 */
export type TitleScore = 'exact' | 'close' | 'none';

export function titleScore(media: AnilistMedia, raw: SonarrSeriesResource): TitleScore {
  const { full, variants, others } = searchTitles(media);
  const exact = new Set([...full, ...others].map(normalizeTitle));
  const titles = titlesOf(raw);
  if (titles.some((title) => exact.has(title))) return 'exact';
  const close = new Set([...exact, ...variants.map(normalizeTitle)]);
  if (titles.some((title) => close.has(title))) return 'close';
  const heads = titleVariants(raw.title ?? '').map(normalizeTitle);
  return heads.some((head) => close.has(head)) ? 'close' : 'none';
}

/** Résultat de recherche jugé : concordance du titre et de la date, retenu ou non. */
export interface Judged {
  raw: SonarrSeriesResource;
  title: TitleScore;
  /** Écart des premières diffusions en jours, `null` si une date manque. */
  gap: number | null;
  taken: boolean;
  /** Classement des candidats : plus haut d'abord. */
  rank: number;
}

/**
 * Juge un résultat : retenu si le titre concorde et que les premières
 * diffusions sont à `ALIGNED_DAYS` jours au plus ; sans date d'un côté, un
 * titre identique et la même année suffisent.
 */
export function judge(media: AnilistMedia, raw: SonarrSeriesResource): Judged {
  const title = titleScore(media, raw);
  const gap = airGap(media, raw);
  const sameYear = media.year !== null && yearOf(raw) === media.year;
  const aligned = gap !== null && gap <= ALIGNED_DAYS;
  const taken = title !== 'none' && (aligned || (gap === null && title === 'exact' && sameYear));
  const titleRank = title === 'exact' ? 20 : title === 'close' ? 10 : 0;
  const dateRank = gap !== null ? Math.max(0, 10 - gap / 30) : sameYear ? 3 : 0;
  return { raw, title, gap, taken, rank: (taken ? 100 : 0) + titleRank + dateRank };
}

/**
 * Fiche TVDB d'un indice de la table confirmée : titre proche, ou première
 * diffusion à `ALIGNED_DAYS` jours au plus. Une fiche obsolète, fusionnée ou
 * d'un autre animé est écartée.
 */
export function hintConfirmed(media: AnilistMedia, raw: SonarrSeriesResource): boolean {
  const gap = airGap(media, raw);
  return titleScore(media, raw) !== 'none' || (gap !== null && gap <= ALIGNED_DAYS);
}

/** Résultat brut de la recherche Sonarr → candidat (`null` sans id TVDB). */
export function candidateOf(raw: SonarrSeriesResource): AnimeSeasonCandidate | null {
  const tvdbId = raw.tvdbId ?? 0;
  if (tvdbId <= 0) return null;
  return {
    tvdbId,
    title: raw.title ?? '—',
    year: yearOf(raw),
    firstAired: dayOf(raw.firstAired) === null ? null : (raw.firstAired ?? '').slice(0, 10),
    poster: seriesImage(raw, 'poster'),
    seriesId: null,
  };
}

/** Correspondance retenue, avec les autres ids de la série pour la bibliothèque. */
export type ResolvedMatch = Omit<AnimeSeasonMatch, 'seriesId'> & {
  imdbId?: string | null | undefined;
  tmdbId?: number | null | undefined;
};

/** Ids de la série d'origine d'une suite, à chercher dans la bibliothèque. */
export interface OriginIds {
  tvdbIds: number[];
  imdbIds: string[];
  tmdbIds: number[];
}

/** Ligne de l'aperçu, avant le statut tiré de la bibliothèque. */
export interface ResolvedAnime {
  media: AnilistMedia;
  sequelReason: 'mapping' | 'prequel' | null;
  /** Ids de la série d'origine d'une suite ; `null` : aucun connu. */
  origin: OriginIds | null;
  match: ResolvedMatch | null;
  candidates: AnimeSeasonCandidate[];
  /** Recherche Sonarr en échec, sans aucun résultat. */
  lookupFailed: boolean;
}

/** Index de la bibliothèque : id TVDB → id de série, IMDb et TMDB → id TVDB. */
export interface LibraryIndex {
  byTvdb: Map<number, number>;
  byImdb: Map<string, number>;
  byTmdb: Map<number, number>;
}

/** Série de la bibliothèque, telle que lue dans Sonarr. */
export interface LibrarySeriesInput {
  id: number | null;
  tvdbId: number | null;
  imdbId?: string | null | undefined;
  tmdbId?: number | null | undefined;
}

export function libraryIndex(series: readonly LibrarySeriesInput[]): LibraryIndex {
  const index: LibraryIndex = { byTvdb: new Map(), byImdb: new Map(), byTmdb: new Map() };
  for (const entry of series) {
    if (entry.tvdbId === null || entry.tvdbId <= 0 || entry.id === null) continue;
    index.byTvdb.set(entry.tvdbId, entry.id);
    if (entry.imdbId) index.byImdb.set(entry.imdbId, entry.tvdbId);
    if (entry.tmdbId) index.byTmdb.set(entry.tmdbId, entry.tvdbId);
  }
  return index;
}

/** Id TVDB de la série de la bibliothèque désignée par des ids (TVDB, IMDb, TMDB), sinon `null`. */
export function libraryTvdbId(
  library: LibraryIndex,
  ids: { tvdbId?: number | null; imdbIds?: readonly string[]; tmdbId?: number | null },
): number | null {
  if (ids.tvdbId != null && library.byTvdb.has(ids.tvdbId)) return ids.tvdbId;
  for (const imdbId of ids.imdbIds ?? []) {
    const tvdbId = library.byImdb.get(imdbId);
    if (tvdbId !== undefined) return tvdbId;
  }
  return ids.tmdbId == null ? null : (library.byTmdb.get(ids.tmdbId) ?? null);
}

/** Recherche Sonarr ; `null` si elle a échoué (délai, erreur de Sonarr). */
export type SonarrLookup = (term: string) => Promise<SonarrSeriesResource[] | null>;

export interface ResolveDeps {
  /** Ids de la table pour l'animé. */
  ids: AnimeIds | undefined;
  /** Id TVDB mémorisé à la main. */
  manual: number | undefined;
  /** Ids de la table et correspondance mémorisée des animés précédents (relation `PREQUEL`). */
  prequels?: readonly { ids?: AnimeIds | undefined; manual?: number | undefined }[];
  library: LibraryIndex;
  lookup: SonarrLookup;
}

const resolved = (
  media: AnilistMedia,
  fields: Partial<Omit<ResolvedAnime, 'media'>> = {},
): ResolvedAnime => ({
  media,
  sequelReason: null,
  origin: null,
  match: null,
  candidates: [],
  lookupFailed: false,
  ...fields,
});

/** Candidats classés, sans doublon, `MAX_CANDIDATES` au plus. */
function rankedCandidates(judged: readonly Judged[]): AnimeSeasonCandidate[] {
  const seen = new Set<number>();
  const out: AnimeSeasonCandidate[] = [];
  for (const entry of [...judged].sort((a, b) => b.rank - a.rank)) {
    const candidate = candidateOf(entry.raw);
    if (candidate === null || seen.has(candidate.tvdbId)) continue;
    seen.add(candidate.tvdbId);
    out.push(candidate);
    if (out.length === MAX_CANDIDATES) break;
  }
  return out;
}

const matchOf = (raw: SonarrSeriesResource, source: 'mapping' | 'title'): ResolvedMatch => ({
  tvdbId: raw.tvdbId ?? 0,
  source,
  imdbId: raw.imdbId ?? null,
  tmdbId: raw.tmdbId ?? null,
});

/**
 * Ids de la série d'origine d'une suite : ceux de la table pour l'animé (la
 * table range ses saisons sous l'id TVDB de la série), puis ceux de ses animés
 * précédents (table ou correspondance mémorisée). `null` si aucun n'est connu.
 */
export function originIds(
  ids: AnimeIds | undefined,
  prequels: ResolveDeps['prequels'] = [],
): OriginIds | null {
  const origin: OriginIds = { tvdbIds: [], imdbIds: [], tmdbIds: [] };
  for (const entry of [{ ids, manual: undefined }, ...prequels]) {
    if (entry.manual !== undefined) origin.tvdbIds.push(entry.manual);
    if (entry.ids === undefined) continue;
    if (entry.ids.tvdbId !== null) origin.tvdbIds.push(entry.ids.tvdbId);
    origin.imdbIds.push(...entry.ids.imdbIds);
    if (entry.ids.tmdbTvId !== null) origin.tmdbIds.push(entry.ids.tmdbTvId);
  }
  const known = origin.tvdbIds.length + origin.imdbIds.length + origin.tmdbIds.length;
  return known === 0 ? null : origin;
}

/** Série d'origine d'une suite dans la bibliothèque ; `null` si ses ids sont inconnus. */
export function originFollowed(origin: OriginIds | null, library: LibraryIndex): boolean | null {
  if (origin === null) return null;
  return (
    origin.tvdbIds.some((tvdbId) => library.byTvdb.has(tvdbId)) ||
    origin.imdbIds.some((imdbId) => library.byImdb.has(imdbId)) ||
    origin.tmdbIds.some((tmdbId) => library.byTmdb.has(tmdbId))
  );
}

/**
 * Suite : la série d'origine par son id TVDB ; sinon, candidats de la
 * recherche par titres (variantes sans suffixe de suite puis titres complets ;
 * synonymes restants si elle ne trouve rien), sans en retenir aucun (la
 * première diffusion d'une suite n'est pas celle de la série).
 */
async function resolveSequel(
  media: AnilistMedia,
  sequelReason: 'mapping' | 'prequel',
  origin: OriginIds | null,
  lookup: SonarrLookup,
): Promise<ResolvedAnime> {
  const tvdbId = origin?.tvdbIds[0];
  if (tvdbId !== undefined) {
    return resolved(media, { sequelReason, origin, match: { tvdbId, source: 'mapping' } });
  }
  const judged: Judged[] = [];
  let failed = false;
  const { full, variants, others } = searchTitles(media);
  const first = [...variants, ...full];
  for (const [index, title] of [...first, ...others].entries()) {
    // Synonymes restants : seulement si les premiers titres n'ont rien donné.
    if (index >= first.length && judged.length > 0) break;
    const results = await lookup(title);
    if (results === null) failed = true;
    else judged.push(...results.map((raw) => judge(media, raw)));
  }
  const candidates = rankedCandidates(judged);
  return resolved(media, {
    sequelReason,
    origin,
    candidates,
    lookupFailed: failed && candidates.length === 0,
  });
}

/** Rapproche un animé (règles de l'en-tête). */
export async function resolveAnime(
  media: AnilistMedia,
  { ids, manual, prequels, library, lookup }: ResolveDeps,
): Promise<ResolvedAnime> {
  if (manual !== undefined) return resolved(media, { match: { tvdbId: manual, source: 'manual' } });
  if (ids?.tvdbSeason != null && ids.tvdbSeason > 1) {
    return resolveSequel(media, 'mapping', originIds(ids, prequels), lookup);
  }
  if (media.prequels.length > 0) {
    return resolveSequel(media, 'prequel', originIds(ids, prequels), lookup);
  }

  if (ids !== undefined) {
    const inLibrary = libraryTvdbId(library, {
      tvdbId: ids.tvdbId,
      imdbIds: ids.imdbIds,
      tmdbId: ids.tmdbTvId,
    });
    if (inLibrary !== null) {
      return resolved(media, { match: { tvdbId: inLibrary, source: 'mapping' } });
    }
  }

  const judged: Judged[] = [];
  let failed = false;
  // Indice TVDB de la table (hors spéciaux), vérifié par sa fiche.
  if (ids?.tvdbId != null && ids.tvdbSeason !== 0) {
    const hinted = ids.tvdbId;
    const results = await lookup(`tvdb:${String(hinted)}`);
    if (results === null) failed = true;
    const raw = results?.find((entry) => entry.tvdbId === hinted);
    if (raw !== undefined) {
      if (hintConfirmed(media, raw)) return resolved(media, { match: matchOf(raw, 'mapping') });
      judged.push(judge(media, raw));
    }
  }

  // Recherche par titres complets, par variantes, puis par les synonymes
  // restants, jusqu'à un résultat retenu.
  const { full, variants, others } = searchTitles(media);
  for (const title of [...full, ...variants, ...others]) {
    const results = await lookup(title);
    if (results === null) {
      failed = true;
      continue;
    }
    judged.push(...results.map((raw) => judge(media, raw)));
    const best = judged
      .filter((entry) => entry.taken && (entry.raw.tvdbId ?? 0) > 0)
      .sort((a, b) => b.rank - a.rank)[0];
    if (best !== undefined) return resolved(media, { match: matchOf(best.raw, 'title') });
  }

  const candidates = rankedCandidates(judged);
  return resolved(media, { candidates, lookupFailed: failed && candidates.length === 0 });
}

/** Titre affiché d'un animé : anglais, sinon romaji, sinon d'origine. */
export function displayTitle(media: AnilistMedia): string {
  return media.titleEnglish ?? media.titleRomaji ?? media.titleNative ?? `#${String(media.id)}`;
}

/**
 * Ligne de l'aperçu, avec le statut lu dans la bibliothèque : la série retenue
 * y est par son id TVDB, ou par son id IMDb ou TMDB (autre fiche TVDB de la
 * même série).
 */
export function rowOf(entry: ResolvedAnime, library: LibraryIndex): AnimeSeasonRow {
  const { media, sequelReason } = entry;
  let match: Omit<AnimeSeasonMatch, 'seriesId'> | null = null;
  if (entry.match !== null) {
    const { tvdbId, source, imdbId, tmdbId } = entry.match;
    const known =
      source === 'manual'
        ? null
        : libraryTvdbId(library, {
            tvdbId,
            imdbIds: imdbId ? [imdbId] : [],
            tmdbId: tmdbId ?? null,
          });
    match = { tvdbId: known ?? tvdbId, source };
  }
  const seriesId = match === null ? null : (library.byTvdb.get(match.tvdbId) ?? null);
  return {
    anilistId: media.id,
    title: displayTitle(media),
    titleRomaji: media.titleRomaji,
    titleEnglish: media.titleEnglish,
    titleNative: media.titleNative,
    year: media.year,
    startDate: media.startDate,
    episodes: media.episodes,
    genres: media.genres,
    studio: media.studio,
    cover: media.cover,
    url: anilistAnimeUrl(media.id),
    status:
      sequelReason !== null
        ? 'sequel'
        : match === null
          ? 'review'
          : seriesId === null
            ? 'new'
            : 'existing',
    sequelReason,
    sequelFollowed: sequelReason === null ? null : originFollowed(entry.origin, library),
    match: match === null ? null : { ...match, seriesId },
    // Candidats déjà dans la bibliothèque : signalés au choix manuel.
    candidates: entry.candidates.map((candidate) => ({
      ...candidate,
      seriesId: library.byTvdb.get(candidate.tvdbId) ?? null,
    })),
    lookupFailed: entry.lookupFailed,
  };
}
