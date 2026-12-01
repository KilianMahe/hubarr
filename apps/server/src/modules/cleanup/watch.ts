// SPDX-License-Identifier: AGPL-3.0-or-later
// Index des lectures pour les suggestions de nettoyage (lot 15).
//
// Une « identité » est un utilisateur d'une source : `plex:<id plex.tv>` ou
// `tracearr:<id>`. Pour chaque titre (par identifiant externe : `tmdb://603`,
// `tvdb://…`, `imdb://tt…`), l'index garde la dernière lecture, les identités
// qui l'ont regardé (en partie) et celles qui l'ont vu en entier ; pour une
// série, la même chose par saison, plus les épisodes vus (Tracearr, comparés au
// nombre de fichiers de la saison dans Sonarr).
//
// Un même titre peut être rangé sous plusieurs fiches (une par utilisateur Plex,
// une pour Tracearr, sous chacun de ses identifiants) : la recherche réunit les
// fiches de tous les identifiants du titre.

import { inArray } from 'drizzle-orm';
import type { Db } from '../../db/client';
import { tracearrWatch } from '../../db/schema';
import type { PlexWatchState } from '../../integrations/activity/plex-progress';

export interface TitleWatch {
  /** Dernière lecture (ms), `null` si jamais. */
  lastAt: number | null;
  /** Identités qui l'ont regardé, même en partie. */
  viewers: Set<string>;
  /** Identités qui l'ont vu en entier. */
  complete: Set<string>;
}

export interface SeasonWatch extends TitleWatch {
  /** Épisodes vus en entier par identité (Tracearr). */
  episodes: Map<string, Set<number>>;
}

export interface ShowWatch extends TitleWatch {
  seasons: Map<number, SeasonWatch>;
}

const emptyTitle = (): TitleWatch => ({ lastAt: null, viewers: new Set(), complete: new Set() });
const emptySeason = (): SeasonWatch => ({ ...emptyTitle(), episodes: new Map() });
const emptyShow = (): ShowWatch => ({ ...emptyTitle(), seasons: new Map() });

function touch(entry: TitleWatch, identity: string, at: number | null): void {
  entry.viewers.add(identity);
  if (at !== null && (entry.lastAt === null || at > entry.lastAt)) entry.lastAt = at;
}

/** Identifiants externes d'un titre de Radarr/Sonarr, au format de l'index. */
export function titleIds(item: {
  tmdbId?: number | null;
  tvdbId?: number | null;
  imdbId?: string | null;
}): string[] {
  const ids: string[] = [];
  if (item.tmdbId) ids.push(`tmdb://${item.tmdbId}`);
  if (item.tvdbId) ids.push(`tvdb://${item.tvdbId}`);
  if (item.imdbId) ids.push(`imdb://${item.imdbId.toLowerCase()}`);
  return ids;
}

export class WatchIndex {
  readonly #movies = new Map<string, TitleWatch[]>();
  readonly #shows = new Map<string, ShowWatch[]>();

  #register<T>(map: Map<string, T[]>, ids: readonly string[], entry: T): void {
    for (const id of ids) {
      const list = map.get(id);
      if (list === undefined) map.set(id, [entry]);
      else if (!list.includes(entry)) list.push(entry);
    }
  }

  /** Lectures Tracearr recopiées (`tracearr_watch`) des identités données. */
  addTracearr(
    rows: readonly {
      tracearrUserId: string;
      mediaType: 'movie' | 'episode';
      tmdbId: number | null;
      tvdbId: number | null;
      season: number | null;
      episode: number | null;
      watchedAt: Date;
      watched: boolean;
    }[],
  ): void {
    // Une fiche par titre pour toutes les lectures Tracearr (clé : ses identifiants).
    const movies = new Map<string, TitleWatch>();
    const shows = new Map<string, ShowWatch>();
    const entryOf = <T>(
      map: Map<string, T>,
      target: Map<string, T[]>,
      ids: string[],
      create: () => T,
    ): T => {
      const key = ids.join('|');
      let entry = map.get(key);
      if (entry === undefined) {
        entry = create();
        map.set(key, entry);
        this.#register(target, ids, entry);
      }
      return entry;
    };
    for (const row of rows) {
      const identity = `tracearr:${row.tracearrUserId}`;
      const at = row.watchedAt.getTime();
      if (row.mediaType === 'movie') {
        const ids = titleIds({ tmdbId: row.tmdbId });
        if (ids.length === 0) continue;
        const entry = entryOf(movies, this.#movies, ids, emptyTitle);
        touch(entry, identity, at);
        if (row.watched) entry.complete.add(identity);
        continue;
      }
      const ids = titleIds({ tmdbId: row.tmdbId, tvdbId: row.tvdbId });
      if (ids.length === 0) continue;
      const show = entryOf(shows, this.#shows, ids, emptyShow);
      touch(show, identity, at);
      if (row.season === null) continue;
      const season = show.seasons.get(row.season) ?? emptySeason();
      show.seasons.set(row.season, season);
      touch(season, identity, at);
      if (row.watched && row.episode !== null) {
        const seen = season.episodes.get(identity) ?? new Set<number>();
        seen.add(row.episode);
        season.episodes.set(identity, seen);
      }
    }
  }

  /** État « vu » d'un utilisateur Plex (lu avec son jeton). */
  addPlex(identity: string, state: PlexWatchState): void {
    const shows = new Map<string, ShowWatch>();
    for (const title of state.titles) {
      const at = title.lastViewedAt === null ? null : title.lastViewedAt * 1000;
      if (title.kind === 'movie') {
        if (title.ids.length === 0 || (at === null && !title.viewed)) continue;
        const entry = emptyTitle();
        touch(entry, identity, at);
        if (title.viewed) entry.complete.add(identity);
        this.#register(this.#movies, title.ids, entry);
        continue;
      }
      const show = emptyShow();
      if (at !== null || title.viewedLeafCount > 0) touch(show, identity, at);
      shows.set(title.ratingKey, show);
      if (title.ids.length > 0) this.#register(this.#shows, title.ids, show);
    }
    for (const row of state.seasons) {
      const show = shows.get(row.showKey);
      if (show === undefined) continue;
      const at = row.lastViewedAt === null ? null : row.lastViewedAt * 1000;
      if (at === null && row.viewedLeafCount === 0) continue;
      const season = emptySeason();
      touch(season, identity, at);
      if (row.leafCount > 0 && row.viewedLeafCount >= row.leafCount) season.complete.add(identity);
      show.seasons.set(row.season, season);
    }
  }

  /** Lectures d'un film, toutes fiches confondues. */
  movie(ids: readonly string[]): TitleWatch {
    return merge(collect(this.#movies, ids));
  }

  /** Lectures d'une série, avec ses saisons. */
  show(ids: readonly string[]): ShowWatch {
    const entries = collect(this.#shows, ids);
    const out: ShowWatch = { ...merge(entries), seasons: new Map() };
    for (const entry of entries) {
      for (const [number, season] of entry.seasons) {
        const target = out.seasons.get(number) ?? emptySeason();
        mergeInto(target, season);
        for (const [identity, episodes] of season.episodes) {
          const seen = target.episodes.get(identity) ?? new Set<number>();
          for (const episode of episodes) seen.add(episode);
          target.episodes.set(identity, seen);
        }
        out.seasons.set(number, target);
      }
    }
    return out;
  }
}

function collect<T>(map: Map<string, T[]>, ids: readonly string[]): T[] {
  const out = new Set<T>();
  for (const id of ids) for (const entry of map.get(id) ?? []) out.add(entry);
  return [...out];
}

function mergeInto(target: TitleWatch, entry: TitleWatch): void {
  if (entry.lastAt !== null && (target.lastAt === null || entry.lastAt > target.lastAt)) {
    target.lastAt = entry.lastAt;
  }
  for (const identity of entry.viewers) target.viewers.add(identity);
  for (const identity of entry.complete) target.complete.add(identity);
}

function merge(entries: readonly TitleWatch[]): TitleWatch {
  const out = emptyTitle();
  for (const entry of entries) mergeInto(out, entry);
  return out;
}

/** Lectures Tracearr des identités données (toutes, vues en entier ou non). */
export function tracearrRows(db: Db, identities: readonly string[]) {
  if (identities.length === 0) return [];
  return db
    .select({
      tracearrUserId: tracearrWatch.tracearrUserId,
      mediaType: tracearrWatch.mediaType,
      tmdbId: tracearrWatch.tmdbId,
      tvdbId: tracearrWatch.tvdbId,
      season: tracearrWatch.season,
      episode: tracearrWatch.episode,
      watchedAt: tracearrWatch.watchedAt,
      watched: tracearrWatch.watched,
    })
    .from(tracearrWatch)
    .where(inArray(tracearrWatch.tracearrUserId, [...identities]))
    .all();
}
