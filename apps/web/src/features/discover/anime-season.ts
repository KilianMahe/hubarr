// SPDX-License-Identifier: AGPL-3.0-or-later
// Onglet « Saison d'animés » de Découvrir (#610) : appels de l'API livrée par
// #608 (`/api/decouverte/animes/…`) et logique de l'écran, sans rendu :
// saison courante, sélection par défaut (nouvelles séries cochées, lignes « à
// vérifier » décochées jusqu'au choix d'un candidat, gardée d'un aperçu à
// l'autre de la même saison), requête d'import, correspondances mémorisées,
// rapprochement manuel (#633 : séries trouvées dans Sonarr ou TMDB, ajoutées
// aux candidats de la ligne).

import {
  ANIME_MATCH_ID_MAX,
  ANIME_SEASONS,
  ANIME_SEASON_MAX_YEAR,
  ANIME_SEASON_MIN_YEAR,
  animeMappingListSchema,
  animeMatchResultsSchema,
  animeMappingSchema,
  animeSeasonImportReportSchema,
  okResponseSchema,
  type AnimeMapping,
  type AnimeMappingSave,
  type AnimeMatchIdType,
  type AnimeMatchQuery,
  type AnimeMatchResult,
  type AnimeMatchSource,
  type AnimeSeasonCandidate,
  animeSeasonPreviewSchema,
  type AnimeSeason,
  type AnimeSeasonImportRequest,
  type AnimeSeasonOutcome,
  type AnimeSeasonPreview,
  type AnimeSeasonProgress,
  type AnimeSeasonRow,
  type AnimeSeasonRowStatus,
} from '@hubarr/shared';
import { api } from '../../app/api/client';
import { appUrl } from '../../app/base-path';

const encode = (value: string) => encodeURIComponent(value);
const base = (slug: string) => `/api/decouverte/animes/${encode(slug)}`;

export const animeSeasonKeys = {
  /** Aperçus de toutes les instances (une correspondance mémorisée les change tous). */
  all: ['anime-season'] as const,
  preview: (slug: string, season: AnimeSeason, year: number) =>
    ['anime-season', slug, season, year] as const,
  /** Correspondances mémorisées : globales, quelle que soit l'instance qui les lit. */
  mappings: ['anime-season-mappings'] as const,
  /** Recherche du rapprochement manuel. */
  match: (slug: string, query: AnimeMatchQuery) => ['anime-season-match', slug, query] as const,
};

export const animeSeasonApi = {
  preview: (slug: string, season: AnimeSeason, year: number, signal?: AbortSignal) =>
    api.get(
      `${base(slug)}?season=${season}&year=${String(year)}`,
      animeSeasonPreviewSchema,
      signal,
    ),
  import: (slug: string, body: AnimeSeasonImportRequest) =>
    api.post(`${base(slug)}/import`, body, animeSeasonImportReportSchema),
  mappings: (slug: string, signal?: AbortSignal) =>
    api.get(`${base(slug)}/mappings`, animeMappingListSchema, signal),
  saveMapping: (slug: string, body: AnimeMappingSave) =>
    api.post(`${base(slug)}/mappings`, body, animeMappingSchema),
  forgetMapping: (slug: string, anilistId: number) =>
    api.post(`${base(slug)}/mappings/${String(anilistId)}/delete`, undefined, okResponseSchema),
  match: (slug: string, query: AnimeMatchQuery, signal?: AbortSignal) => {
    const params = new URLSearchParams({ source: query.source });
    if (query.q !== undefined) params.set('q', query.q);
    if (query.tvdbId !== undefined) params.set('tvdbId', String(query.tvdbId));
    if (query.tmdbId !== undefined) params.set('tmdbId', String(query.tmdbId));
    return api.get(`${base(slug)}/match?${params.toString()}`, animeMatchResultsSchema, signal);
  },
};

/** Identifiant TVDB ou TMDB saisi : entier positif, sinon `null`. */
export function parseMatchId(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d{1,10}$/.test(trimmed)) return null;
  const id = Number(trimmed);
  return id > 0 && id <= ANIME_MATCH_ID_MAX ? id : null;
}

/**
 * Critère de recherche du rapprochement manuel : titre, ou identifiant du
 * type choisi ; `null` si la saisie est vide ou invalide.
 */
export function matchQuery(
  source: AnimeMatchSource,
  mode: 'title' | 'id',
  text: string,
  idType: AnimeMatchIdType,
): AnimeMatchQuery | null {
  if (mode === 'title') {
    const q = text.trim();
    return q === '' ? null : { source, q };
  }
  const id = parseMatchId(text);
  if (id === null) return null;
  return idType === 'tvdb' ? { source, tvdbId: id } : { source, tmdbId: id };
}

/** Résultat choisi → candidat de la ligne ; `null` sans id TVDB (non importable). */
export function matchCandidate(result: AnimeMatchResult): AnimeSeasonCandidate | null {
  if (result.tvdbId === null) return null;
  return {
    tvdbId: result.tvdbId,
    title: result.title,
    year: result.year,
    firstAired: result.firstAired,
    poster: result.poster,
    seriesId: result.seriesId,
  };
}

/** Candidat de la ligne, affiché comme un résultat du rapprochement manuel. */
export function candidateResult(candidate: AnimeSeasonCandidate): AnimeMatchResult {
  return { ...candidate, tmdbId: null, originalTitle: null };
}

/** Ajoute le candidat d'un rapprochement manuel à une ligne (sans doublon d'id TVDB). */
export function addManualCandidate(
  extras: ReadonlyMap<number, readonly AnimeSeasonCandidate[]>,
  anilistId: number,
  candidate: AnimeSeasonCandidate,
): Map<number, AnimeSeasonCandidate[]> {
  const next = new Map([...extras].map(([id, list]) => [id, [...list]]));
  const list = next.get(anilistId) ?? [];
  if (!list.some((entry) => entry.tvdbId === candidate.tvdbId)) list.push(candidate);
  next.set(anilistId, list);
  return next;
}

/**
 * Aperçu avec les candidats ajoutés à la main : ceux qui ne sont pas déjà
 * proposés s'ajoutent à la fin de la liste de leur ligne.
 */
export function withManualCandidates(
  preview: AnimeSeasonPreview,
  extras: ReadonlyMap<number, readonly AnimeSeasonCandidate[]>,
): AnimeSeasonPreview {
  if (extras.size === 0) return preview;
  return {
    ...preview,
    rows: preview.rows.map((row) => {
      const added = (extras.get(row.anilistId) ?? []).filter(
        (extra) => !row.candidates.some((candidate) => candidate.tvdbId === extra.tvdbId),
      );
      return added.length === 0 ? row : { ...row, candidates: [...row.candidates, ...added] };
    }),
  };
}

/** Titre d'une série avec son année : « Hoshizora Kitchen (2027) ». */
export function titleWithYear(title: string, year: number | null): string {
  return year === null ? title : `${title} (${String(year)})`;
}

/**
 * Candidat d'une ligne « à vérifier » : titre et première diffusion
 * (« Hoshizora Kitchen · 20 janv. 2027 »), sinon titre et année.
 */
export function candidateLabel(
  candidate: { title: string; year: number | null; firstAired: string | null },
  locale: string,
): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(candidate.firstAired ?? '');
  if (match === null) return titleWithYear(candidate.title, candidate.year);
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  const aired = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(
    date,
  );
  return `${candidate.title} · ${aired}`;
}

/** Correspondance à mémoriser pour le candidat choisi d'une ligne « à vérifier ». */
export function mappingToSave(
  row: AnimeSeasonRow,
  tvdbId: number,
  season: AnimeSeason,
  year: number,
): AnimeMappingSave | null {
  const candidate = row.candidates.find((entry) => entry.tvdbId === tvdbId);
  if (candidate === undefined) return null;
  return {
    anilistId: row.anilistId,
    tvdbId,
    title: row.title,
    tvdbTitle: candidate.title,
    tvdbYear: candidate.year,
    season,
    year,
  };
}

/** Correspondances mémorisées par id AniList. */
export function mappingsById(items: readonly AnimeMapping[]): Map<number, AnimeMapping> {
  return new Map(items.map((item) => [item.anilistId, item]));
}

/** Affiche d'AniList, servie par le proxy de Hubarr (préfixe de chemin compris). */
export function animeCoverUrl(file: string | null): string | null {
  return file === null ? null : appUrl(`/api/decouverte/animes/cover/${encode(file)}`);
}

/** Saison d'AniList d'une date : hiver de janvier à mars, printemps d'avril à juin… */
export function seasonOf(date: Date): { season: AnimeSeason; year: number } {
  const season = ANIME_SEASONS[Math.floor(date.getMonth() / 3)] ?? 'WINTER';
  return { season, year: date.getFullYear() };
}

/**
 * Mois de début et de fin d'une saison d'AniList (index 0 à 11) : hiver de
 * janvier à mars, printemps d'avril à juin, été de juillet à septembre,
 * automne d'octobre à décembre.
 */
export function seasonMonths(season: AnimeSeason): [number, number] {
  const start = ANIME_SEASONS.indexOf(season) * 3;
  return [start, start + 2];
}

/** Noms des mois de début et de fin d'une saison, dans la langue de l'interface. */
export function seasonPeriod(
  season: AnimeSeason,
  year: number,
  locale: string,
): { start: string; end: string } {
  const format = new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' });
  const [start, end] = seasonMonths(season).map((month) =>
    format.format(new Date(Date.UTC(year, month, 15))),
  );
  const first = start ?? '';
  return {
    start: first.charAt(0).toLocaleUpperCase(locale) + first.slice(1),
    end: end ?? '',
  };
}

export function isAnimeSeason(value: unknown): value is AnimeSeason {
  return typeof value === 'string' && (ANIME_SEASONS as readonly string[]).includes(value);
}

/** Année lue dans l'URL, si elle est dans les bornes de l'API. */
export function parseSeasonYear(value: unknown): number | null {
  if (typeof value !== 'string' || !/^\d{4}$/.test(value)) return null;
  const year = Number(value);
  return year >= ANIME_SEASON_MIN_YEAR && year <= ANIME_SEASON_MAX_YEAR ? year : null;
}

/** Années proposées : de l'an prochain à quinze ans en arrière. */
export function seasonYears(current: number): number[] {
  const first = Math.min(current + 1, ANIME_SEASON_MAX_YEAR);
  return Array.from({ length: 16 }, (_, index) => first - index).filter(
    (year) => year >= ANIME_SEASON_MIN_YEAR,
  );
}

/** Étapes du chargement d'une saison, dans l'ordre d'affichage. */
export const PROGRESS_STEPS = ['anilist', 'library', 'mapping', 'match'] as const;
export type ProgressStep = (typeof PROGRESS_STEPS)[number];
export type ProgressState = 'done' | 'running' | 'waiting';

/**
 * État de chaque étape : les trois premières se font en même temps, le
 * rapprochement ne commence qu'ensuite (`total` connu).
 */
export function progressSteps(
  progress: AnimeSeasonProgress,
): { name: ProgressStep; state: ProgressState }[] {
  return PROGRESS_STEPS.map((name) => {
    if (name !== 'match') return { name, state: progress[name] ? 'done' : 'running' };
    if (progress.total === null) return { name, state: 'waiting' };
    return { name, state: progress.matched >= progress.total ? 'done' : 'running' };
  });
}

/** Étape à annoncer : la première en cours, `loading` sans avancement connu. */
export function progressPhase(progress: AnimeSeasonProgress | null): ProgressStep | 'loading' {
  if (progress === null) return 'loading';
  return progressSteps(progress).find((step) => step.state === 'running')?.name ?? 'match';
}

/** Groupes de la liste, dans l'ordre d'affichage. */
export const ROW_GROUPS: readonly AnimeSeasonRowStatus[] = ['new', 'review', 'existing', 'sequel'];

export function rowsByStatus(
  rows: readonly AnimeSeasonRow[],
): Record<AnimeSeasonRowStatus, AnimeSeasonRow[]> {
  const groups: Record<AnimeSeasonRowStatus, AnimeSeasonRow[]> = {
    new: [],
    review: [],
    existing: [],
    sequel: [],
  };
  for (const row of rows) groups[row.status].push(row);
  return groups;
}

/**
 * Groupes affichés : « Masquer ce qui est déjà dans Sonarr » vide le groupe
 * « Déjà dans Sonarr » et retire les suites d'une série déjà suivie.
 */
export function visibleGroups(
  groups: Record<AnimeSeasonRowStatus, AnimeSeasonRow[]>,
  hideExisting: boolean,
): Record<AnimeSeasonRowStatus, AnimeSeasonRow[]> {
  if (!hideExisting) return groups;
  return {
    ...groups,
    existing: [],
    sequel: groups.sequel.filter((row) => row.sequelFollowed !== true),
  };
}

/** Ligne importable : nouvelle série, ou ligne « à vérifier » avec des candidats. */
export function isSelectable(row: AnimeSeasonRow): boolean {
  if (row.status === 'new') return true;
  if (row.status === 'review') return row.candidates.length > 0;
  return isImportableSequel(row);
}

/** Suite d'une série absente de Sonarr (ou inconnue) : sa série d'origine, ou un candidat. */
export function isImportableSequel(row: AnimeSeasonRow): boolean {
  return (
    row.status === 'sequel' &&
    row.sequelFollowed !== true &&
    (row.match !== null || row.candidates.length > 0)
  );
}

/** Ligne sans correspondance où l'on choisit la série parmi les candidats. */
export function needsChoice(row: AnimeSeasonRow): boolean {
  return (
    row.match === null &&
    (row.status === 'review' || (row.status === 'sequel' && row.sequelFollowed !== true))
  );
}

/** Série TVDB visée par une ligne : sa correspondance, ou le candidat choisi. */
export function targetTvdbId(
  row: AnimeSeasonRow,
  choices: ReadonlyMap<number, number>,
): number | null {
  if (row.status === 'existing') return null;
  return row.match?.tvdbId ?? choices.get(row.anilistId) ?? null;
}

/** Sélection par défaut : les nouvelles séries ; rien d'incertain. */
export function defaultSelection(preview: AnimeSeasonPreview): Set<number> {
  return new Set(
    preview.rows
      .filter((row) => row.status === 'new' && row.match !== null)
      .map((row) => row.anilistId),
  );
}

/**
 * Sélection et choix après un nouvel aperçu de la même saison (correspondance
 * mémorisée ou oubliée, import) : une ligne au même statut garde son état ;
 * une ligne devenue nouvelle (correspondance mémorisée) est cochée ; un choix
 * n'est gardé que si son candidat est encore proposé.
 */
export function carrySelection(
  previous: AnimeSeasonPreview,
  next: AnimeSeasonPreview,
  selected: ReadonlySet<number>,
  choices: ReadonlyMap<number, number>,
): { selected: Set<number>; choices: Map<number, number> } {
  const before = new Map(previous.rows.map((row) => [row.anilistId, row.status]));
  const keptChoices = new Map<number, number>();
  const keptSelected = new Set<number>();
  for (const row of next.rows) {
    const chosen = choices.get(row.anilistId);
    if (
      needsChoice(row) &&
      chosen !== undefined &&
      row.candidates.some((candidate) => candidate.tvdbId === chosen)
    ) {
      keptChoices.set(row.anilistId, chosen);
    }
    if (!isSelectable(row)) continue;
    const unchanged = before.get(row.anilistId) === row.status;
    if (row.match !== null) {
      if (unchanged ? selected.has(row.anilistId) : row.status === 'new')
        keptSelected.add(row.anilistId);
    } else if (unchanged && selected.has(row.anilistId) && keptChoices.has(row.anilistId)) {
      keptSelected.add(row.anilistId);
    }
  }
  return { selected: keptSelected, choices: keptChoices };
}

/** Lignes cochées et résolues, prêtes pour l'import. */
export function importItems(
  rows: readonly AnimeSeasonRow[],
  selected: ReadonlySet<number>,
  choices: ReadonlyMap<number, number>,
): { anilistId: number; tvdbId: number }[] {
  return rows.flatMap((row) => {
    if (!selected.has(row.anilistId) || !isSelectable(row)) return [];
    const tvdbId = targetTvdbId(row, choices);
    return tvdbId === null ? [] : [{ anilistId: row.anilistId, tvdbId }];
  });
}

/** Ordre et couleur des issues du compte rendu. */
export const OUTCOME_ORDER: readonly AnimeSeasonOutcome[] = [
  'added',
  'failed',
  'review',
  'existing',
  'sequel',
  'skipped',
];

export const OUTCOME_COLORS: Record<AnimeSeasonOutcome, string | undefined> = {
  added: 'success',
  failed: 'error',
  review: 'warning',
  existing: 'info',
  sequel: undefined,
  skipped: undefined,
};

export const STATUS_COLORS: Record<AnimeSeasonRowStatus, string | undefined> = {
  new: 'success',
  review: 'warning',
  existing: 'info',
  sequel: undefined,
};

/** Raison traduite d'un ajout en échec (code d'erreur du compte rendu). */
export function failureKey(code: string | null): string {
  switch (code) {
    case 'NOT_FOUND':
      return 'decouverte.anime_season.failure.not_found';
    case 'SERVICE_UNREACHABLE':
      return 'decouverte.anime_season.failure.unreachable';
    case 'UPSTREAM_ERROR':
      return 'decouverte.anime_season.failure.upstream';
    case 'NOT_IN_SEASON':
      return 'decouverte.anime_season.failure.not_in_season';
    default:
      return 'decouverte.anime_season.failure.other';
  }
}

/** Méta d'une ligne : année et studio (vides ignorés) ; les épisodes sont traduits par l'écran. */
export function rowMeta(row: AnimeSeasonRow): (string | number)[] {
  return [row.year, row.studio].filter((value): value is string | number => value !== null);
}
