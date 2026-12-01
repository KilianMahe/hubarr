// SPDX-License-Identifier: AGPL-3.0-or-later
// Règles des suggestions de nettoyage (lot 15), sans effet de bord.
//
// - « Jamais regardé » : aucune lecture depuis N mois, tous utilisateurs
//   confondus, et rien de récent dans le titre (ajout, ou épisode diffusé pour
//   une série : une nouvelle saison n'a pas encore eu le temps d'être vue).
// - « Vu par tous » : chaque compte choisi l'a vu en entier par l'une de ses
//   sources (film vu ; saison : tous les épisodes présents ; série : toutes ses
//   saisons présentes hors épisodes spéciaux). Un compte choisi sans source
//   reliée bloque la règle : on ne peut pas savoir ce qu'il a vu.
// - Séries : la série entière si elle répond à une règle, sinon chaque saison
//   « vue par tous » (le « jamais regardé » d'une saison seule n'est pas fiable :
//   Sonarr ne donne pas la date d'arrivée d'une saison).
// - Exclusions : étiquette Radarr/Sonarr, liste d'exclusion de Hubarr (une
//   série exclue l'est avec ses saisons), demande Seerr récente.

import type {
  CleanupReason,
  CleanupSettings,
  CleanupSuggestion,
  Movie,
  SeasonSummary,
  Series,
} from '@hubarr/shared';
import type { Owned } from '../media/library';
import { titleIds, type SeasonWatch, type TitleWatch, type WatchIndex } from './watch';

/** Demandes Seerr, par clé `movie_<tmdbId>`, `tv_<tmdbId>` ou `tvdb_<tvdbId>`. */
export interface SeerrRequests {
  /** Demandes faites depuis moins de `recentRequestDays` jours. */
  recent: Set<string>;
  /** Identifiants des demandes de chaque titre. */
  ids: Map<string, number[]>;
}

export interface RuleInput {
  now: number;
  settings: CleanupSettings;
  movies: readonly Owned<Movie>[];
  series: readonly Owned<Series>[];
  /** Libellés des étiquettes (en minuscules) par instance : slug → id → libellé. */
  tagLabels: ReadonlyMap<string, ReadonlyMap<number, string>>;
  watch: WatchIndex;
  /** Comptes choisis pour « vu par tous » → leurs identités (`plex:…`, `tracearr:…`). */
  watchers: readonly (readonly string[])[];
  /** Identité → nom affiché. */
  names: ReadonlyMap<string, string>;
  seerr: SeerrRequests | null;
}

/** Date d'il y a `months` mois (ms). */
export function monthsAgo(now: number, months: number): number {
  const date = new Date(now);
  date.setMonth(date.getMonth() - months);
  return date.getTime();
}

const time = (iso: string | null): number | null => {
  if (iso === null) return null;
  const at = Date.parse(iso);
  return Number.isNaN(at) ? null : at;
};

const iso = (at: number | null): string | null => (at === null ? null : new Date(at).toISOString());

/** Saisons présentes sur le disque (spéciaux compris). */
const presentSeasons = (series: Series): SeasonSummary[] =>
  series.seasons.filter((season) => season.episodeFileCount > 0 && season.sizeOnDisk > 0);

/** Une identité a-t-elle vu toute la saison (présente sur le disque) ? */
function seasonComplete(watch: SeasonWatch | undefined, identity: string, files: number): boolean {
  if (watch === undefined || files <= 0) return false;
  if (watch.complete.has(identity)) return true;
  return (watch.episodes.get(identity)?.size ?? 0) >= files;
}

/** Chaque compte choisi a-t-il tout vu, par l'une de ses identités ? */
function watchedByAll(
  watchers: RuleInput['watchers'],
  seen: (identity: string) => boolean,
): boolean {
  return watchers.length > 0 && watchers.every((ids) => ids.some(seen));
}

function viewerNames(watch: TitleWatch, names: RuleInput['names']): string[] {
  const out = new Set<string>();
  for (const identity of watch.viewers) out.add(names.get(identity) ?? identity);
  return [...out].sort((a, b) => a.localeCompare(b));
}

function isExcludedByTag(input: RuleInput, slug: string, tags: readonly number[]): boolean {
  if (input.settings.excludeTags.length === 0 || tags.length === 0) return false;
  const wanted = new Set(input.settings.excludeTags.map((tag) => tag.trim().toLowerCase()));
  const labels = input.tagLabels.get(slug);
  return tags.some((id) => {
    const label = labels?.get(id);
    return label !== undefined && wanted.has(label);
  });
}

function requestKeys(
  kind: 'movie' | 'tv',
  item: { tmdbId: number | null; tvdbId?: number | null },
) {
  const keys: string[] = [];
  if (item.tmdbId) keys.push(`${kind}_${item.tmdbId}`);
  if (kind === 'tv' && item.tvdbId) keys.push(`tvdb_${item.tvdbId}`);
  return keys;
}

function requestIds(seerr: SeerrRequests | null, keys: readonly string[]): number[] {
  if (seerr === null) return [];
  return [...new Set(keys.flatMap((key) => seerr.ids.get(key) ?? []))].sort((a, b) => a - b);
}

const recentlyRequested = (seerr: SeerrRequests | null, keys: readonly string[]) =>
  seerr !== null && keys.some((key) => seerr.recent.has(key));

export function computeSuggestions(input: RuleInput): CleanupSuggestion[] {
  const { settings } = input;
  const cutoff = monthsAgo(input.now, settings.unwatchedMonths);
  const excluded = new Set(settings.exclusions.map((entry) => entry.key));
  const out: CleanupSuggestion[] = [];

  for (const { item: movie, slug, instanceName } of input.movies) {
    if (movie.id === null || !movie.hasFile || movie.sizeOnDisk <= 0) continue;
    const key = `movie:${slug}:${movie.id}`;
    const keys = requestKeys('movie', movie);
    if (excluded.has(key) || isExcludedByTag(input, slug, movie.tags)) continue;
    if (recentlyRequested(input.seerr, keys)) continue;
    const watch = input.watch.movie(titleIds(movie));
    const reasons: CleanupReason[] = [];
    const added = time(movie.addedAt ?? movie.added);
    if (
      settings.unwatchedEnabled &&
      (watch.lastAt === null || watch.lastAt < cutoff) &&
      added !== null &&
      added < cutoff
    ) {
      reasons.push('unwatched');
    }
    if (
      settings.watchedByAllEnabled &&
      watchedByAll(input.watchers, (identity) => watch.complete.has(identity))
    ) {
      reasons.push('watched_by_all');
    }
    if (reasons.length === 0) continue;
    out.push({
      key,
      kind: 'movie',
      service: 'radarr',
      slug,
      instance: instanceName,
      id: movie.id,
      season: null,
      title: movie.title,
      year: movie.year,
      poster: movie.poster,
      sizeBytes: movie.sizeOnDisk,
      addedAt: iso(added),
      lastWatchedAt: iso(watch.lastAt),
      reasons,
      viewers: viewerNames(watch, input.names),
      seerrRequestIds: requestIds(input.seerr, keys),
      monitored: movie.monitored,
    });
  }

  for (const { item: series, slug, instanceName } of input.series) {
    if (series.id === null || series.sizeOnDisk <= 0) continue;
    const key = `series:${slug}:${series.id}`;
    const keys = requestKeys('tv', series);
    if (excluded.has(key) || isExcludedByTag(input, slug, series.tags)) continue;
    if (recentlyRequested(input.seerr, keys)) continue;
    const seasons = presentSeasons(series);
    if (seasons.length === 0) continue;
    const watch = input.watch.show(titleIds(series));
    const base = {
      service: 'sonarr' as const,
      slug,
      instance: instanceName,
      id: series.id,
      title: series.title,
      year: series.year,
      poster: series.poster,
      seerrRequestIds: requestIds(input.seerr, keys),
    };

    const reasons: CleanupReason[] = [];
    // Le plus récent de l'ajout et de la dernière diffusion.
    const fresh = Math.max(time(series.addedAt) ?? Infinity, time(series.previousAiring) ?? 0);
    if (
      settings.unwatchedEnabled &&
      (watch.lastAt === null || watch.lastAt < cutoff) &&
      fresh < cutoff
    ) {
      reasons.push('unwatched');
    }
    const regular = seasons.filter((season) => season.seasonNumber > 0);
    const seasonDone = (season: SeasonSummary, identity: string) =>
      seasonComplete(watch.seasons.get(season.seasonNumber), identity, season.episodeFileCount);
    if (
      settings.watchedByAllEnabled &&
      regular.length > 0 &&
      watchedByAll(input.watchers, (identity) =>
        regular.every((season) => seasonDone(season, identity)),
      )
    ) {
      reasons.push('watched_by_all');
    }
    if (reasons.length > 0) {
      out.push({
        ...base,
        key,
        kind: 'series',
        season: null,
        sizeBytes: series.sizeOnDisk,
        addedAt: iso(time(series.addedAt)),
        lastWatchedAt: iso(watch.lastAt),
        reasons,
        viewers: viewerNames(watch, input.names),
        monitored: series.monitored,
      });
      continue;
    }

    if (!settings.watchedByAllEnabled) continue;
    for (const season of seasons) {
      const seasonKey = `season:${slug}:${series.id}:${season.seasonNumber}`;
      if (excluded.has(seasonKey)) continue;
      if (!watchedByAll(input.watchers, (identity) => seasonDone(season, identity))) continue;
      const seasonWatch = watch.seasons.get(season.seasonNumber);
      out.push({
        ...base,
        key: seasonKey,
        kind: 'season',
        season: season.seasonNumber,
        sizeBytes: season.sizeOnDisk,
        addedAt: iso(time(series.addedAt)),
        lastWatchedAt: iso(seasonWatch?.lastAt ?? null),
        reasons: ['watched_by_all'],
        viewers: seasonWatch === undefined ? [] : viewerNames(seasonWatch, input.names),
        monitored: series.monitored && season.monitored,
      });
    }
  }

  return out.sort((a, b) => b.sizeBytes - a.sizeBytes || a.title.localeCompare(b.title));
}
