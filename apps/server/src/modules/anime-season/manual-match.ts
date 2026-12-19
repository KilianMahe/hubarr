// SPDX-License-Identifier: AGPL-3.0-or-later
// Rapprochement manuel d'une ligne « à vérifier » de la saison d'animés
// (#633) : recherche d'une série par titre ou par identifiant, dans Sonarr
// (fiches TVDB, `tvdb:<id>`) ou dans TMDB. L'import Sonarr se fait par id
// TVDB : une série TMDB est convertie par ses `external_ids` ; sans id TVDB,
// elle est rendue avec `tvdbId: null` (affichée, non importable).
//
// - Sonarr, titre : recherche Sonarr ;
// - Sonarr, id TVDB : recherche `tvdb:<id>` ;
// - Sonarr, id TMDB : fiche TMDB → id TVDB → recherche `tvdb:<id>` ;
// - TMDB, titre : `/search/tv`, puis la fiche des premiers résultats (ids externes) ;
// - TMDB, id TMDB : la fiche ;
// - TMDB, id TVDB : `/find` → fiche.
// Un identifiant introuvable donne une liste vide. Les affiches pointent vers
// les CDN publics de TheTVDB et de TMDB (autorisés par la CSP), jamais vers
// une instance.

import type { AnimeMatchResult } from '@hubarr/shared';
import type { SonarrSeriesResource } from '../../integrations/sonarr/types';
import { resultsOf, tmdbImage, type TmdbRaw } from '../../integrations/tmdb/client';
import { candidateOf, libraryTvdbId, type LibraryIndex } from './matching';

/** Résultats rendus au plus par recherche. */
export const MANUAL_MATCH_MAX_RESULTS = 10;

export interface ManualMatchCriteria {
  source: 'sonarr' | 'tmdb';
  q?: string | undefined;
  tvdbId?: number | undefined;
  tmdbId?: number | undefined;
}

export interface ManualMatchDeps {
  /** Recherche Sonarr (`term` libre ou `tvdb:<id>`). */
  lookup: (term: string) => Promise<SonarrSeriesResource[]>;
  /** Fiche TMDB d'une série (`external_ids` compris) ; objet vide si inconnue. */
  tmdbTv: (id: number) => Promise<TmdbRaw>;
  /** Recherche TMDB de séries. */
  tmdbSearch: (query: string) => Promise<TmdbRaw>;
  /** Id TMDB d'une série d'après son id TVDB. */
  tmdbFind: (tvdbId: number) => Promise<number | null>;
  library: LibraryIndex;
}

const positive = (value: unknown): number | null =>
  typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null;
const text = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value : null;

/** Date complète `AAAA-MM-JJ`, sinon `null`. */
function fullDate(value: unknown): string | null {
  const date = text(value)?.slice(0, 10) ?? null;
  return date !== null && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
}

/** Résultat Sonarr → résultat du rapprochement (`null` sans id TVDB). */
export function sonarrMatchResult(
  raw: SonarrSeriesResource,
  library: LibraryIndex,
): AnimeMatchResult | null {
  const candidate = candidateOf(raw);
  if (candidate === null) return null;
  return {
    tvdbId: candidate.tvdbId,
    tmdbId: positive(raw.tmdbId),
    title: candidate.title,
    originalTitle: null,
    year: candidate.year,
    firstAired: candidate.firstAired,
    poster: candidate.poster,
    seriesId: library.byTvdb.get(candidate.tvdbId) ?? null,
  };
}

/** Fiche (ou résultat de recherche) TMDB → résultat du rapprochement ; `null` sans id. */
export function tmdbMatchResult(raw: TmdbRaw, library: LibraryIndex): AnimeMatchResult | null {
  const tmdbId = positive(raw.id);
  if (tmdbId === null) return null;
  const externalIds = raw.external_ids;
  const tvdbId =
    externalIds !== null && typeof externalIds === 'object'
      ? positive((externalIds as TmdbRaw).tvdb_id)
      : null;
  const title = text(raw.name) ?? text(raw.original_name) ?? '—';
  const original = text(raw.original_name);
  const firstAired = fullDate(raw.first_air_date);
  const year = /^(\d{4})/.exec(text(raw.first_air_date) ?? '')?.[1];
  const inLibrary = libraryTvdbId(library, { tvdbId, tmdbId });
  return {
    tvdbId: tvdbId ?? inLibrary,
    tmdbId,
    title,
    originalTitle: original !== null && original !== title ? original : null,
    year: year === undefined ? null : Number(year),
    firstAired,
    poster: tmdbImage(raw.poster_path, 'w185'),
    seriesId: inLibrary === null ? null : (library.byTvdb.get(inLibrary) ?? null),
  };
}

/** Résultats Sonarr sans doublon d'id TVDB, limités. */
function fromSonarr(raws: readonly SonarrSeriesResource[], library: LibraryIndex) {
  const seen = new Set<number>();
  const out: AnimeMatchResult[] = [];
  for (const raw of raws) {
    const result = sonarrMatchResult(raw, library);
    if (result?.tvdbId == null || seen.has(result.tvdbId)) continue;
    seen.add(result.tvdbId);
    out.push(result);
    if (out.length === MANUAL_MATCH_MAX_RESULTS) break;
  }
  return out;
}

async function tmdbDetail(id: number, deps: ManualMatchDeps): Promise<AnimeMatchResult[]> {
  const result = tmdbMatchResult(await deps.tmdbTv(id), deps.library);
  return result === null ? [] : [result];
}

/** Recherche du rapprochement manuel, selon la source et le critère. */
export async function searchManualMatch(
  criteria: ManualMatchCriteria,
  deps: ManualMatchDeps,
): Promise<AnimeMatchResult[]> {
  const { library } = deps;
  if (criteria.source === 'sonarr') {
    if (criteria.q !== undefined) return fromSonarr(await deps.lookup(criteria.q), library);
    if (criteria.tvdbId !== undefined) {
      return fromSonarr(await deps.lookup(`tvdb:${String(criteria.tvdbId)}`), library);
    }
    if (criteria.tmdbId === undefined) return [];
    // Id TMDB : sa fiche donne l'id TVDB, cherché ensuite dans Sonarr.
    const [tmdb] = await tmdbDetail(criteria.tmdbId, deps);
    if (tmdb === undefined) return [];
    if (tmdb.tvdbId === null) return [tmdb];
    const found = fromSonarr(await deps.lookup(`tvdb:${String(tmdb.tvdbId)}`), library);
    return found.length > 0 ? found : [tmdb];
  }

  if (criteria.tmdbId !== undefined) return tmdbDetail(criteria.tmdbId, deps);
  if (criteria.tvdbId !== undefined) {
    const tmdbId = await deps.tmdbFind(criteria.tvdbId);
    return tmdbId === null ? [] : tmdbDetail(tmdbId, deps);
  }
  if (criteria.q === undefined) return [];
  const hits = resultsOf(await deps.tmdbSearch(criteria.q)).slice(0, MANUAL_MATCH_MAX_RESULTS);
  // La recherche ne donne pas les ids externes : la fiche de chaque résultat
  // (en cache six heures) ; une fiche en échec garde le résultat, sans id TVDB.
  const details = await Promise.all(
    hits.map(async (hit) => {
      const id = positive(hit.id);
      if (id === null) return null;
      const detail = await deps.tmdbTv(id);
      return tmdbMatchResult(positive(detail.id) === null ? hit : detail, library);
    }),
  );
  return details.filter((result): result is AnimeMatchResult => result !== null);
}
