// SPDX-License-Identifier: AGPL-3.0-or-later
// Import d'une saison d'animés AniList dans Sonarr (#608) : aperçu de la
// saison (séries TV d'AniList, chacune rapprochée d'une série TVDB), puis
// import des lignes choisies avec `seriesType: anime`, et compte rendu.
//
// Statut d'une ligne :
// - `new` : nouvelle série, trouvée sur TVDB et absente de la bibliothèque ;
// - `existing` : déjà dans la bibliothèque de l'instance ;
// - `sequel` : suite d'une série (saison TVDB > 1, décalage d'épisodes, ou
//   relation `PREQUEL` sur AniList), écartée ;
// - `review` : « à vérifier », sans correspondance sûre ; les candidats de la
//   recherche Sonarr sont proposés pour un choix manuel, qui peut être
//   mémorisé (correspondance AniList → TVDB reprise aux aperçus suivants).

import { z } from 'zod';

import { SERIES_ADD_MONITOR } from './series-library';

export const ANIME_SEASONS = ['WINTER', 'SPRING', 'SUMMER', 'FALL'] as const;
export type AnimeSeason = (typeof ANIME_SEASONS)[number];

/** Années proposées : la première saison d'AniList, et quelques années d'avance. */
export const ANIME_SEASON_MIN_YEAR = 1940;
export const ANIME_SEASON_MAX_YEAR = 2100;

/** Nom de fichier d'une affiche d'AniList (`bx21-ELSYx3yMPcKM.jpg`), servie par le proxy de Hubarr. */
export const ANILIST_COVER_FILE = /^[A-Za-z0-9_-]{1,100}\.(?:jpe?g|png|webp|gif)$/;

/** Page publique d'un animé sur AniList. */
export function anilistAnimeUrl(id: number): string {
  return `https://anilist.co/anime/${String(id)}`;
}

export const animeSeasonQuerySchema = z.object({
  season: z.enum(ANIME_SEASONS),
  year: z.coerce.number().int().min(ANIME_SEASON_MIN_YEAR).max(ANIME_SEASON_MAX_YEAR),
});
export type AnimeSeasonQuery = z.infer<typeof animeSeasonQuerySchema>;

export const ANIME_SEASON_ROW_STATUSES = ['new', 'existing', 'sequel', 'review'] as const;
export type AnimeSeasonRowStatus = (typeof ANIME_SEASON_ROW_STATUSES)[number];

/** Série TVDB proposée par la recherche Sonarr. */
export const animeSeasonCandidateSchema = z.object({
  tvdbId: z.number().int().positive(),
  title: z.string(),
  year: z.number().int().nullable(),
  /** Première diffusion (`AAAA-MM-JJ`), si TVDB la connaît. */
  firstAired: z.string().nullable(),
  /** Affiche sur le CDN public de TheTVDB (autorisé par la CSP). */
  poster: z.string().nullable(),
  /** Série de la bibliothèque si le candidat y est déjà (l'importer ne l'ajoute pas). */
  seriesId: z.number().int().nullable(),
});
export type AnimeSeasonCandidate = z.infer<typeof animeSeasonCandidateSchema>;

/**
 * Correspondance retenue : mémorisée à la main (`manual`), indice de la table
 * d'ids vérifié (`mapping`), ou titre et première diffusion concordants dans
 * la recherche Sonarr (`title`).
 */
export const animeSeasonMatchSchema = z.object({
  tvdbId: z.number().int().positive(),
  source: z.enum(['manual', 'mapping', 'title']),
  /** Id de la série dans la bibliothèque (statut `existing`). */
  seriesId: z.number().int().nullable(),
});
export type AnimeSeasonMatch = z.infer<typeof animeSeasonMatchSchema>;

export const animeSeasonRowSchema = z.object({
  anilistId: z.number().int().positive(),
  /** Titre affiché : anglais, sinon romaji. */
  title: z.string(),
  titleRomaji: z.string().nullable(),
  titleEnglish: z.string().nullable(),
  titleNative: z.string().nullable(),
  year: z.number().int().nullable(),
  /** Date de première diffusion (`AAAA-MM-JJ`, `AAAA-MM` ou `AAAA`), si connue. */
  startDate: z.string().nullable(),
  episodes: z.number().int().nullable(),
  genres: z.array(z.string()),
  studio: z.string().nullable(),
  /** Fichier de l'affiche, servi par `GET /api/decouverte/animes/cover/:file`. */
  cover: z.string().nullable(),
  url: z.string(),
  status: z.enum(ANIME_SEASON_ROW_STATUSES),
  /** Raison de l'écart d'une suite. */
  sequelReason: z.enum(['mapping', 'prequel']).nullable(),
  /**
   * Série d'origine d'une suite déjà dans l'instance (ids de la table ou des
   * animés précédents) ; `null` hors suite ou ids inconnus.
   */
  sequelFollowed: z.boolean().nullable(),
  match: animeSeasonMatchSchema.nullable(),
  /** Candidats d'une ligne « à vérifier ». */
  candidates: z.array(animeSeasonCandidateSchema),
  /** Ligne « à vérifier » parce que la recherche Sonarr a échoué (délai, erreur) : réessayer plus tard. */
  lookupFailed: z.boolean(),
});
export type AnimeSeasonRow = z.infer<typeof animeSeasonRowSchema>;

export const animeSeasonPreviewSchema = z.object({
  season: z.enum(ANIME_SEASONS),
  year: z.number().int(),
  rows: z.array(animeSeasonRowSchema),
  /** Table d'ids des animés chargée (sinon : recherche par titres seule). */
  mapping: z.boolean(),
});
export type AnimeSeasonPreview = z.infer<typeof animeSeasonPreviewSchema>;

/**
 * Avancement du chargement d'une saison, poussé par le flux temps réel (sujet
 * `animeSeasonTopic`) ; `null` quand aucun chargement n'est en cours.
 */
export const animeSeasonProgressSchema = z.object({
  /** Saison lue sur AniList. */
  anilist: z.boolean(),
  /** Table d'ids des animés lue (ou indisponible). */
  mapping: z.boolean(),
  /** Bibliothèque de l'instance Sonarr lue. */
  library: z.boolean(),
  /** Animés rapprochés, sur `total` (`null` tant que la préparation n'est pas finie). */
  matched: z.number().int().nonnegative(),
  total: z.number().int().nonnegative().nullable(),
  /** Dernier animé dont le rapprochement a commencé. */
  title: z.string().nullable(),
});
export type AnimeSeasonProgress = z.infer<typeof animeSeasonProgressSchema>;

/** Sujet du flux temps réel : avancement d'une saison (`animes.anime.winter-2027`). */
export function animeSeasonTopic(slug: string, season: AnimeSeason, year: number): string {
  return `animes.${slug}.${season.toLowerCase()}-${String(year)}`;
}

/** Saison et année de la fin d'un sujet (`winter-2027`), sinon `null`. */
export function parseAnimeSeasonTopic(value: string): AnimeSeasonQuery | null {
  const [season, year] = value.split('-');
  const parsed = animeSeasonQuerySchema.safeParse({ season: season?.toUpperCase(), year });
  return parsed.success ? parsed.data : null;
}

/** Lignes importées au plus par appel (une saison compte rarement plus de 100 séries TV). */
export const ANIME_SEASON_IMPORT_MAX = 200;

export const animeSeasonImportRequestSchema = z.object({
  season: z.enum(ANIME_SEASONS),
  year: z.number().int().min(ANIME_SEASON_MIN_YEAR).max(ANIME_SEASON_MAX_YEAR),
  /** Lignes cochées ; `tvdbId` : la correspondance, ou le candidat choisi d'une ligne « à vérifier ». */
  items: z
    .array(
      z.object({
        anilistId: z.number().int().positive(),
        tvdbId: z.number().int().positive(),
      }),
    )
    .min(1)
    .max(ANIME_SEASON_IMPORT_MAX),
  /** 0 : profil par défaut de l'instance. */
  qualityProfileId: z.number().int().nonnegative().default(0),
  rootFolderPath: z
    .string()
    .trim()
    .min(1, { error: 'media.series.add.pick_root_folder' })
    .max(4096),
  monitor: z.enum(SERIES_ADD_MONITOR).default('all'),
  seasonFolder: z.boolean().default(true),
  searchForMissing: z.boolean().default(false),
});
export type AnimeSeasonImportRequest = z.input<typeof animeSeasonImportRequestSchema>;

export const ANIME_SEASON_OUTCOMES = [
  'added',
  'existing',
  'sequel',
  'review',
  'skipped',
  'failed',
] as const;
export type AnimeSeasonOutcome = (typeof ANIME_SEASON_OUTCOMES)[number];

export const animeSeasonImportResultSchema = z.object({
  anilistId: z.number().int().positive(),
  title: z.string(),
  outcome: z.enum(ANIME_SEASON_OUTCOMES),
  tvdbId: z.number().int().nullable(),
  /** Série de la bibliothèque (`added`, `existing`). */
  seriesId: z.number().int().nullable(),
  /** Code d'erreur d'un échec (`NOT_FOUND`, `UPSTREAM_ERROR`, `NOT_IN_SEASON`…). */
  error: z.string().nullable(),
});
export type AnimeSeasonImportResult = z.infer<typeof animeSeasonImportResultSchema>;

/**
 * Compte rendu : une ligne par série de la saison. Les lignes non cochées
 * gardent leur statut (`existing`, `sequel`, `review`) ou passent à `skipped`.
 */
export const animeSeasonImportReportSchema = z.object({
  results: z.array(animeSeasonImportResultSchema),
  counts: z.record(z.enum(ANIME_SEASON_OUTCOMES), z.number().int().nonnegative()),
});
export type AnimeSeasonImportReport = z.infer<typeof animeSeasonImportReportSchema>;

/**
 * Rapprochement manuel d'une ligne « à vérifier » (#633) : recherche d'une
 * série dans Sonarr (fiches TVDB) ou dans TMDB, par titre ou par identifiant
 * TVDB ou TMDB. Un seul critère par recherche : `q`, `tvdbId` ou `tmdbId`.
 */
export const ANIME_MATCH_SOURCES = ['sonarr', 'tmdb'] as const;
export type AnimeMatchSource = (typeof ANIME_MATCH_SOURCES)[number];

export const ANIME_MATCH_ID_TYPES = ['tvdb', 'tmdb'] as const;
export type AnimeMatchIdType = (typeof ANIME_MATCH_ID_TYPES)[number];

/** Longueur maximale d'une recherche par titre. */
export const ANIME_MATCH_QUERY_MAX = 200;
/** Plus grand identifiant TVDB ou TMDB accepté (entier signé sur 32 bits). */
export const ANIME_MATCH_ID_MAX = 2_147_483_647;

const matchId = z.coerce.number().int().positive().max(ANIME_MATCH_ID_MAX);

export const animeMatchQuerySchema = z
  .object({
    source: z.enum(ANIME_MATCH_SOURCES),
    q: z.string().trim().min(1).max(ANIME_MATCH_QUERY_MAX).optional(),
    tvdbId: matchId.optional(),
    tmdbId: matchId.optional(),
  })
  .refine(
    (query) =>
      [query.q, query.tvdbId, query.tmdbId].filter((value) => value !== undefined).length === 1,
    { error: 'decouverte.anime_season.manual.error.criteria', path: ['q'] },
  );
export type AnimeMatchQuery = z.infer<typeof animeMatchQuerySchema>;

/** Série trouvée par le rapprochement manuel. */
export const animeMatchResultSchema = z.object({
  /** Série TVDB visée par l'import ; `null` : série TMDB sans identifiant TVDB, non importable. */
  tvdbId: z.number().int().positive().nullable(),
  tmdbId: z.number().int().positive().nullable(),
  title: z.string(),
  /** Titre d'origine (TMDB), s'il diffère du titre affiché. */
  originalTitle: z.string().nullable(),
  year: z.number().int().nullable(),
  /** Première diffusion (`AAAA-MM-JJ`), si connue. */
  firstAired: z.string().nullable(),
  /** Affiche sur le CDN public de TheTVDB ou de TMDB (autorisés par la CSP). */
  poster: z.string().nullable(),
  /** Série de la bibliothèque si elle y est déjà. */
  seriesId: z.number().int().nullable(),
});
export type AnimeMatchResult = z.infer<typeof animeMatchResultSchema>;

export const animeMatchResultsSchema = z.object({ results: z.array(animeMatchResultSchema) });
export type AnimeMatchResults = z.infer<typeof animeMatchResultsSchema>;

const mappingTitle = z.string().trim().min(1).max(500);

/** Correspondance AniList → TVDB mémorisée (globale, toutes instances Sonarr). */
export const animeMappingSchema = z.object({
  anilistId: z.number().int().positive(),
  tvdbId: z.number().int().positive(),
  /** Titre affiché de l'animé sur AniList. */
  title: z.string(),
  tvdbTitle: z.string(),
  tvdbYear: z.number().int().nullable(),
  /** Saison d'AniList où la correspondance a été mémorisée. */
  season: z.enum(ANIME_SEASONS).nullable(),
  year: z.number().int().nullable(),
  createdAt: z.string(),
});
export type AnimeMapping = z.infer<typeof animeMappingSchema>;

export const animeMappingListSchema = z.object({ items: z.array(animeMappingSchema) });
export type AnimeMappingList = z.infer<typeof animeMappingListSchema>;

/** Mémorise (ou remplace) la correspondance d'un animé. */
export const animeMappingSaveSchema = z.object({
  anilistId: z.number().int().positive(),
  tvdbId: z.number().int().positive(),
  title: mappingTitle,
  tvdbTitle: mappingTitle,
  tvdbYear: z.number().int().min(1900).max(ANIME_SEASON_MAX_YEAR).nullable(),
  season: z.enum(ANIME_SEASONS),
  year: z.number().int().min(ANIME_SEASON_MIN_YEAR).max(ANIME_SEASON_MAX_YEAR),
});
export type AnimeMappingSave = z.infer<typeof animeMappingSaveSchema>;
