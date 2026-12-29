// SPDX-License-Identifier: AGPL-3.0-or-later
// Import d'une saison d'animés AniList dans Sonarr (#608) : aperçu et import.
//
// Caches (mémoire) :
// - la saison lue sur AniList, une heure (commune à toutes les instances) ;
// - le rapprochement de chaque animé avec TVDB, 30 minutes par instance (les
//   recherches, fiches `tvdb:` comprises, passent par Sonarr ; une même
//   recherche n'est faite qu'une fois par rapprochement de saison) ;
// - la table d'ids des animés de Fribb, 24 h (`AnimeIdsTable`).
// L'avancement d'un rapprochement est suivi pendant son calcul (`progress.ts`).
// Règles du rapprochement : `matching.ts`. Le statut « déjà présent » est
// relu dans la bibliothèque à chaque aperçu (id TVDB, IMDb ou TMDB).
//
// Correspondances mémorisées (table `anime_mapping`, globale) : choix manuels
// d'une ligne « à vérifier », appliqués avant tout autre rapprochement ; les
// mémoriser ou les oublier vide le cache des rapprochements.
//
// L'import recalcule l'aperçu (en cache) : seules les lignes de la saison sont
// importées, jamais une suite ; une ligne « à vérifier » l'est avec le
// candidat choisi. Les ajouts se font un par un, et le compte rendu reprend
// toutes les lignes de la saison.

import {
  ANIME_SEASON_OUTCOMES,
  type AnimeMapping,
  type AnimeMatchResult,
  type AnimeMappingSave,
  type AnimeSeason,
  type AnimeSeasonImportReport,
  type AnimeSeasonImportResult,
  type AnimeSeasonOutcome,
  type AnimeSeasonPreview,
  type AnimeSeasonProgress,
  type SERIES_ADD_MONITOR,
  type Series,
} from '@hubarr/shared';
import { desc, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { animeMappings } from '../../db/schema';
import { ApiError } from '../../http/errors';
import { AnimeIdsTable } from '../../integrations/anilist/anime-ids';
import {
  AnilistClient,
  type AnilistImage,
  type AnilistMedia,
} from '../../integrations/anilist/client';
import { anilistApiBase, anilistCoverBase, animeIdsUrl } from '../../integrations/anilist/origin';
import { HttpClient, UpstreamError, isUpstreamError } from '../../integrations/http';
import { LIBRARY_TIMEOUT_MS, type SonarrClient } from '../../integrations/sonarr/client';
import type { SonarrSeriesResource } from '../../integrations/sonarr/types';
import type { InstanceRow } from '../instances/instances';
import { tmdbClient } from '../discover/tmdb';
import { addSeriesByTvdbId } from '../series/add';
import { sonarrClient } from '../services/clients';
import { searchManualMatch, type ManualMatchCriteria } from './manual-match';
import {
  displayTitle,
  libraryIndex,
  resolveAnime,
  rowOf,
  type LibraryIndex,
  type SonarrLookup,
  type ResolvedAnime,
} from './matching';

export const SEASON_TTL_MS = 3_600_000;
export const RESOLUTION_TTL_MS = 30 * 60_000;
/** Recherches Sonarr menées en parallèle. */
export const LOOKUP_CONCURRENCY = 4;
/**
 * Délai d'une recherche par titre : Sonarr interroge son serveur de
 * métadonnées, souvent plus lent que le délai ordinaire (8 s).
 */
export const LOOKUP_TIMEOUT_MS = 30_000;
/** Rapprochement dont une recherche a échoué : gardé une minute seulement, pour réessayer vite. */
export const FAILED_RESOLUTION_TTL_MS = 60_000;

interface Cached<T> {
  expiresAt: number;
  value: Promise<T>;
}

export interface AnimeSeasonImportOptions {
  season: AnimeSeason;
  year: number;
  items: { anilistId: number; tvdbId: number }[];
  qualityProfileId: number;
  rootFolderPath: string;
  monitor: (typeof SERIES_ADD_MONITOR)[number];
  seasonFolder: boolean;
  searchForMissing: boolean;
}

/** Exécute `run` sur chaque élément, `limit` à la fois, dans l'ordre des résultats. */
async function mapLimit<T, R>(
  items: readonly T[],
  limit: number,
  run: (item: T) => Promise<R>,
): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      out[index] = await run(items[index] as T);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

export interface AnimeSeasonServiceOptions {
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

export class AnimeSeasonService {
  readonly #app: FastifyInstance;
  readonly #now: () => number;
  readonly anilist: AnilistClient;
  readonly #ids: AnimeIdsTable;
  readonly #seasons = new Map<string, Cached<AnilistMedia[]>>();
  readonly #resolutions = new Map<string, Cached<ResolvedAnime[]>>();

  constructor(app: FastifyInstance, options: AnimeSeasonServiceOptions = {}) {
    this.#app = app;
    this.#now = options.now ?? Date.now;
    const http = (instance: string, baseUrl: string) =>
      new HttpClient({
        service: 'anilist',
        instance,
        baseUrl,
        health: app.upstream.health,
        logger: app.log,
        headers: { accept: 'application/json' },
        ...(app.upstream.dispatcher ? { dispatcher: app.upstream.dispatcher } : {}),
      });
    this.anilist = new AnilistClient({
      api: () => http('api', anilistApiBase()),
      covers: () => http('covers', anilistCoverBase()),
      now: this.#now,
      ...(options.sleep ? { sleep: options.sleep } : {}),
    });
    this.#ids = new AnimeIdsTable({
      source: () => {
        const url = new URL(animeIdsUrl());
        const file = url.pathname.split('/').pop() ?? '';
        const dir = url.pathname.slice(0, url.pathname.length - file.length);
        return { client: http('anime-ids', `${url.origin}${dir}`), path: `/${file}` };
      },
      now: this.#now,
      onError: (error) => {
        app.log.warn({ err: error }, 'anime-season: anime ids mapping unavailable');
      },
    });
  }

  /** Valeur en cache, ou calculée ; un échec n'est pas gardé. */
  #cached<T>(map: Map<string, Cached<T>>, key: string, ttl: number, load: () => Promise<T>) {
    const hit = map.get(key);
    if (hit !== undefined && this.#now() < hit.expiresAt) return hit.value;
    const value = load();
    map.set(key, { expiresAt: this.#now() + ttl, value });
    value.catch(() => {
      if (map.get(key)?.value === value) map.delete(key);
    });
    return value;
  }

  #season(season: AnimeSeason, year: number): Promise<AnilistMedia[]> {
    return this.#cached(this.#seasons, `${season}-${String(year)}`, SEASON_TTL_MS, () =>
      this.anilist.season(season, year),
    );
  }

  /**
   * Recherche Sonarr, une seule fois par terme pour un rapprochement de
   * saison. Une recherche en échec (délai, erreur de Sonarr) n'arrête ni les
   * autres, ni l'aperçu : `null`, et la ligne sans résultat est « à vérifier »
   * avec `lookupFailed`.
   */
  #lookups(sonarr: SonarrClient): SonarrLookup {
    const done = new Map<string, Promise<SonarrSeriesResource[] | null>>();
    return (term) => {
      const key = term.toLowerCase();
      let pending = done.get(key);
      if (pending === undefined) {
        pending = sonarr.rawLookup(term, LOOKUP_TIMEOUT_MS).catch((error: unknown) => {
          if (!isUpstreamError(error)) throw error;
          this.#app.log.warn({ err: error, term }, 'anime-season: Sonarr lookup failed');
          return null;
        });
        done.set(key, pending);
      }
      return pending;
    };
  }

  #resolve(instance: InstanceRow, season: AnimeSeason, year: number): Promise<ResolvedAnime[]> {
    const key = `${instance.slug}:${season}-${String(year)}`;
    const load = async (progress: AnimeSeasonProgress) => {
      const step = async <T>(name: 'anilist' | 'mapping' | 'library', value: Promise<T>) => {
        const result = await value;
        progress[name] = true;
        return result;
      };
      const [medias, ids, library] = await Promise.all([
        step('anilist', this.#season(season, year)),
        step('mapping', this.#ids.get()),
        step('library', this.#library(instance)),
      ]);
      progress.total = medias.length;
      const lookup = this.#lookups(sonarrClient(this.#app, instance));
      const manual = this.#manual();
      const resolved = await mapLimit(medias, LOOKUP_CONCURRENCY, async (media) => {
        progress.title = displayTitle(media);
        const result = await resolveAnime(media, {
          ids: ids?.get(media.id),
          manual: manual.get(media.id),
          prequels: media.prequels.map((prequel) => ({
            ids: ids?.get(prequel),
            manual: manual.get(prequel),
          })),
          library,
          lookup,
        });
        progress.matched += 1;
        return result;
      });
      const entry = this.#resolutions.get(key);
      if (entry !== undefined && resolved.some((item) => item.lookupFailed)) {
        entry.expiresAt = Math.min(entry.expiresAt, this.#now() + FAILED_RESOLUTION_TTL_MS);
      }
      return resolved;
    };
    return this.#cached(this.#resolutions, key, RESOLUTION_TTL_MS, () =>
      this.#app.animeSeasonProgress.track(instance.slug, season, year, load),
    );
  }

  /** Bibliothèque de l'instance : id TVDB → id de série, ids IMDb et TMDB → id TVDB. */
  async #library(instance: InstanceRow): Promise<LibraryIndex> {
    const series = await this.#app.cache.library.series<Series>(instance.slug, () =>
      sonarrClient(this.#app, instance).seriesList(LIBRARY_TIMEOUT_MS),
    );
    return libraryIndex(series);
  }

  async preview(
    instance: InstanceRow,
    season: AnimeSeason,
    year: number,
  ): Promise<AnimeSeasonPreview> {
    const [resolved, library, ids] = await Promise.all([
      this.#resolve(instance, season, year),
      this.#library(instance),
      this.#ids.get(),
    ]);
    return {
      season,
      year,
      rows: resolved.map((entry) => rowOf(entry, library)),
      mapping: ids !== null,
    };
  }

  async import(
    instance: InstanceRow,
    options: AnimeSeasonImportOptions,
  ): Promise<AnimeSeasonImportReport> {
    const { rows } = await this.preview(instance, options.season, options.year);
    const byId = new Map(rows.map((row) => [row.anilistId, row]));
    const chosen = new Map(options.items.map((item) => [item.anilistId, item.tvdbId]));
    const library = await this.#library(instance);
    const sonarr = sonarrClient(this.#app, instance);
    const results: AnimeSeasonImportResult[] = [];
    let added = false;

    for (const item of options.items) {
      if (!byId.has(item.anilistId)) {
        results.push({
          anilistId: item.anilistId,
          title: `#${String(item.anilistId)}`,
          outcome: 'failed',
          tvdbId: item.tvdbId,
          seriesId: null,
          error: 'NOT_IN_SEASON',
        });
      }
    }

    for (const row of rows) {
      const wanted = chosen.get(row.anilistId);
      const base = { anilistId: row.anilistId, title: row.title };
      const sequel = row.status === 'sequel';
      // Suite d'une série suivie, ou non cochée : écartée.
      if (sequel && (row.sequelFollowed === true || wanted === undefined)) {
        results.push({ ...base, outcome: 'sequel', tvdbId: null, seriesId: null, error: null });
        continue;
      }
      // Ligne sûre (ou suite) : la correspondance de l'aperçu ; sinon le candidat choisi.
      const tvdbId = row.match?.tvdbId ?? wanted ?? null;
      const seriesId = tvdbId === null ? null : (library.byTvdb.get(tvdbId) ?? null);
      if (seriesId !== null) {
        results.push({ ...base, outcome: 'existing', tvdbId, seriesId, error: null });
        continue;
      }
      if (wanted === undefined || tvdbId === null) {
        const outcome: AnimeSeasonOutcome = row.status === 'review' ? 'review' : 'skipped';
        results.push({ ...base, outcome, tvdbId, seriesId: null, error: null });
        continue;
      }
      // Suite : la série d'origine entière est ajoutée, toutes saisons surveillées.
      const addOptions = sequel ? { ...options, monitor: 'all' as const } : options;
      const outcome = await this.#add(sonarr, instance, tvdbId, addOptions);
      // Série ajoutée par cet import : déjà présente pour les lignes suivantes
      // (une suite et sa série d'origine visent la même fiche TVDB).
      if (outcome.seriesId !== null) library.byTvdb.set(tvdbId, outcome.seriesId);
      results.push({ ...base, ...outcome });
      added = true;
    }

    if (added) this.#app.cache.library.invalidate('sonarr', instance.slug);
    const counts = Object.fromEntries(
      ANIME_SEASON_OUTCOMES.map((outcome) => [outcome, 0]),
    ) as Record<AnimeSeasonOutcome, number>;
    for (const result of results) counts[result.outcome] += 1;
    return { results, counts };
  }

  async #add(
    sonarr: SonarrClient,
    instance: InstanceRow,
    tvdbId: number,
    options: AnimeSeasonImportOptions,
  ): Promise<Pick<AnimeSeasonImportResult, 'outcome' | 'tvdbId' | 'seriesId' | 'error'>> {
    try {
      const series = await addSeriesByTvdbId(sonarr, instance, {
        tvdbId,
        qualityProfileId: options.qualityProfileId,
        rootFolderPath: options.rootFolderPath,
        monitored: true,
        seasonFolder: options.seasonFolder,
        seriesType: 'anime',
        monitor: options.monitor,
        searchForMissing: options.searchForMissing,
      });
      return { outcome: 'added', tvdbId, seriesId: series.id, error: null };
    } catch (error) {
      if (error instanceof ApiError) {
        this.#app.log.warn({ err: error, tvdbId }, 'anime-season: series add failed');
        return { outcome: 'failed', tvdbId, seriesId: null, error: error.code };
      }
      if (isUpstreamError(error)) {
        this.#app.log.warn({ err: error, tvdbId }, 'anime-season: series add failed');
        return {
          outcome: 'failed',
          tvdbId,
          seriesId: null,
          error: error.unreachable ? 'SERVICE_UNREACHABLE' : 'UPSTREAM_ERROR',
        };
      }
      throw error;
    }
  }

  /** Correspondances mémorisées : id AniList → id TVDB. */
  #manual(): Map<number, number> {
    const rows = this.#app.db
      .select({ anilistId: animeMappings.anilistId, tvdbId: animeMappings.tvdbId })
      .from(animeMappings)
      .all();
    return new Map(rows.map((row) => [row.anilistId, row.tvdbId]));
  }

  /** Correspondances mémorisées, les plus récentes d'abord. */
  mappings(): AnimeMapping[] {
    return this.#app.db
      .select()
      .from(animeMappings)
      .orderBy(desc(animeMappings.createdAt))
      .all()
      .map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
  }

  /** Mémorise (ou remplace) la correspondance d'un animé. */
  saveMapping(body: AnimeMappingSave): AnimeMapping {
    const values = { ...body, createdAt: new Date(this.#now()) };
    const row = this.#app.db
      .insert(animeMappings)
      .values(values)
      .onConflictDoUpdate({ target: animeMappings.anilistId, set: values })
      .returning()
      .get();
    this.#resolutions.clear();
    return { ...row, createdAt: row.createdAt.toISOString() };
  }

  /** Oublie une correspondance ; `false` si elle n'existait pas. */
  forgetMapping(anilistId: number): boolean {
    const removed = this.#app.db
      .delete(animeMappings)
      .where(eq(animeMappings.anilistId, anilistId))
      .returning({ anilistId: animeMappings.anilistId })
      .all();
    this.#resolutions.clear();
    return removed.length > 0;
  }

  /**
   * Rapprochement manuel d'une ligne « à vérifier » (#633) : recherche dans
   * Sonarr ou TMDB (`manual-match.ts`). TMDB non configuré : `not_configured`
   * (409) dès qu'il est nécessaire.
   */
  async manualMatch(
    instance: InstanceRow,
    criteria: ManualMatchCriteria,
  ): Promise<AnimeMatchResult[]> {
    const sonarr = sonarrClient(this.#app, instance);
    const tmdb = tmdbClient(this.#app);
    const usesTmdb = criteria.source === 'tmdb' || criteria.tmdbId !== undefined;
    if (usesTmdb && !tmdb.configured) {
      throw new UpstreamError('not_configured', { service: 'tmdb' });
    }
    return searchManualMatch(criteria, {
      lookup: (term) => sonarr.rawLookup(term, LOOKUP_TIMEOUT_MS),
      tmdbTv: (id) => tmdb.tv(id),
      tmdbSearch: (query) => tmdb.searchTv(query),
      tmdbFind: (tvdbId) => tmdb.findTmdbIdByTvdbId(tvdbId),
      library: await this.#library(instance),
    });
  }

  /** Affiche d'AniList (proxy). */
  cover(file: string): Promise<AnilistImage | null> {
    return this.anilist.cover(file);
  }
}
