// SPDX-License-Identifier: AGPL-3.0-or-later
// Recommandations personnelles (lot 31, prolonge le lot 8) : les derniers
// titres regardés par le compte connecté, toutes sources reliées confondues
// (Tracearr, Plex, Emby, Jellyfin), servent de point de départ ; leurs
// recommandations TMDB sont mises en commun (fréquence puis popularité), sans
// les titres déjà vus. Chaque carte dit d'après quels titres elle est proposée
// (« Parce que vous avez regardé… »).
//
// Calcul à la demande, gardé quelques heures par compte (et par liens : un
// changement de compte relié repart de zéro). Seule la liste TMDB est gardée :
// l'état en bibliothèque des cartes suit l'index courant à chaque lecture.

import type { TmdbCard, WatchedSuggestions } from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import type { RecentlyViewed } from '../../integrations/activity/common';
import { resultsOf, type TmdbClient, type TmdbRaw } from '../../integrations/tmdb/client';
import type { LibraryIndex } from '../media/library';
import { recentWatchedTitles, type RecentWatchedTitle } from '../tracearr-watch/sync';
import type { AccessScope } from '../users/access-scope';
import type { UserRow } from '../users/users';
import { idOf, viewedSources, watchedOfSources } from '../watched/watched';
import { int, str, toCard } from './enrich';
import { rankRecommendations, type MediaKind, type Seed } from './personal';

/** Derniers titres regardés qui servent de point de départ. */
export const RECOMMENDATION_SEEDS = 20;
/** Cartes proposées au plus (page « Recommandé pour vous » ; la rangée et le widget en montrent 20). */
export const RECOMMENDATIONS_SHOWN = 100;
/** Durée de conservation du calcul, par compte. */
export const RECOMMENDATIONS_TTL_MS = 3 * 3_600_000;

/** Titre regardé, identifié par TMDB et/ou TVDB, à la date de sa dernière lecture. */
export interface WatchedTitle {
  type: MediaKind;
  tmdbId: number | null;
  tvdbId: number | null;
  at: string;
}

/** Lecture datée d'un serveur média, ramenée aux identifiants TMDB/TVDB. */
function fromServer(entry: RecentlyViewed): WatchedTitle | null {
  const tmdbId = idOf(entry.ids, 'tmdb');
  const tvdbId = entry.kind === 'show' ? idOf(entry.ids, 'tvdb') : null;
  if (tmdbId === null && tvdbId === null) return null;
  return { type: entry.kind === 'movie' ? 'movie' : 'tv', tmdbId, tvdbId, at: entry.at };
}

/**
 * Derniers titres regardés, du plus récent au plus ancien, toutes sources
 * confondues : un titre vu sur plusieurs sources (ou une série dont plusieurs
 * épisodes ont été vus) ne compte qu'une fois, à sa lecture la plus récente.
 * Un film sans identifiant TMDB est écarté (pas de recommandations TMDB).
 */
export function latestWatched(
  tracearr: readonly RecentWatchedTitle[],
  servers: readonly (readonly RecentlyViewed[])[],
  limit: number,
): WatchedTitle[] {
  const all: WatchedTitle[] = [
    ...tracearr.map((title) => ({
      type: title.mediaType,
      tmdbId: title.tmdbId,
      tvdbId: title.mediaType === 'tv' ? title.tvdbId : null,
      at: title.at,
    })),
    ...servers.flatMap((list) => list.flatMap((entry) => fromServer(entry) ?? [])),
  ];
  all.sort((a, b) => b.at.localeCompare(a.at));
  const seen = new Set<string>();
  const out: WatchedTitle[] = [];
  for (const title of all) {
    if (out.length >= limit) break;
    if (title.type === 'movie' && title.tmdbId === null) continue;
    const keys = [
      title.tmdbId === null ? null : `${title.type}:tmdb:${title.tmdbId}`,
      title.tvdbId === null ? null : `${title.type}:tvdb:${title.tvdbId}`,
    ].filter((key): key is string => key !== null);
    // Même titre déjà retenu par l'un de ses identifiants : on complète ses
    // identifiants sans le compter deux fois.
    const known = keys.some((key) => seen.has(key));
    for (const key of keys) seen.add(key);
    if (!known) out.push(title);
  }
  return out;
}

/** Proposition gardée : élément TMDB brut et titres de départ cités. */
interface StoredRecommendation {
  item: TmdbRaw;
  type: MediaKind;
  /** Nombre de titres de départ qui le recommandent (pertinence). */
  hits: number;
  because: string[];
}

interface StoredRecommendations {
  /** Titres de départ nommés, du plus récemment regardé au plus ancien. */
  sources: string[];
  items: StoredRecommendation[];
  /** Un serveur relié n'a pas répondu : le calcul sert une fois, sans être gardé. */
  partial: boolean;
}

/** Titre affiché d'un élément TMDB (film : `title`, série : `name`). */
function titleOf(data: TmdbRaw, type: MediaKind): string | null {
  const title = str(type === 'movie' ? data.title : data.name)?.trim() ?? '';
  return title === '' ? null : title;
}

/** Calcule les propositions d'un compte relié (sans état en bibliothèque). */
async function compute(
  app: FastifyInstance,
  tmdb: TmdbClient,
  user: UserRow,
  access: AccessScope,
): Promise<StoredRecommendations | null> {
  const sources = await viewedSources(app, user, access);
  if (!sources.linked) return null;
  const titles = latestWatched(
    sources.tracearrUserId === null
      ? []
      : recentWatchedTitles(app.db, sources.tracearrUserId, RECOMMENDATION_SEEDS),
    sources.servers.map((server) => server.recent),
    RECOMMENDATION_SEEDS,
  );
  // Séries connues seulement par TVDB : id TMDB retrouvé (gardé un mois).
  const resolved = await Promise.all(
    titles.map(async (title) => {
      if (title.tmdbId !== null) return title.tmdbId;
      if (title.tvdbId === null) return null;
      return tmdb.findTmdbIdByTvdbId(title.tvdbId).catch(() => null);
    }),
  );
  const seeds: Seed[] = [];
  const seedKeys = new Set<string>();
  titles.forEach((title, i) => {
    const id = resolved[i] ?? null;
    if (id === null || id <= 0 || seedKeys.has(`${title.type}_${id}`)) return;
    seedKeys.add(`${title.type}_${id}`);
    seeds.push({ type: title.type, id });
  });
  const partial = sources.failed > 0;
  if (seeds.length === 0) return { sources: [], items: [], partial };

  const watched = watchedOfSources(app, sources);
  const seenMovies = new Set(watched.movies);
  const seenShows = new Set(watched.shows.flatMap((show) => show.tmdbId ?? []));
  // Une liste illisible est ignorée : les autres titres de départ suffisent.
  const lists = await Promise.all(
    seeds.map((seed) =>
      (seed.type === 'movie'
        ? tmdb.movieRecommendations(seed.id)
        : tmdb.tvRecommendations(seed.id)
      ).then(resultsOf, () => []),
    ),
  );
  const ranked = rankRecommendations(seeds, lists, (type, id) =>
    type === 'movie' ? seenMovies.has(id) : seenShows.has(id),
  ).slice(0, RECOMMENDATIONS_SHOWN);

  // Titres des départs (fiches TMDB gardées 6 h) : info-bulle et filtre « D'après ».
  const names = new Map<number, string>();
  await Promise.all(
    seeds.map(async (seed, index) => {
      const detail = await (seed.type === 'movie' ? tmdb.movie(seed.id) : tmdb.tv(seed.id)).catch(
        () => null,
      );
      const name = detail === null ? null : titleOf(detail, seed.type);
      if (name !== null) names.set(index, name);
    }),
  );
  return {
    sources: [...new Set(seeds.flatMap((_, index) => names.get(index) ?? []))],
    partial,
    items: ranked.map((rec) => ({
      item: rec.item,
      type: rec.type,
      hits: rec.hits,
      because: [...new Set(rec.because.flatMap((index) => names.get(index) ?? []))],
    })),
  };
}

/** Clé du calcul gardé : compte et comptes reliés (un nouveau lien repart de zéro). */
function cacheKey(user: UserRow): string {
  const links = [user.tracearrUserId, user.plexId, user.embyUserId, user.jellyfinUserId];
  return `recommendations.user.${user.id}.${links.map((id) => id ?? '-').join('.')}`;
}

/**
 * Recommandations personnelles du compte connecté (`GET /api/decouverte/regardes`).
 * Le calcul est gardé quelques heures ; une panne (TMDB, serveur) n'est pas gardée.
 */
export async function personalRecommendations(
  app: FastifyInstance,
  tmdb: TmdbClient,
  index: LibraryIndex,
  user: UserRow,
  access: AccessScope,
): Promise<WatchedSuggestions> {
  const key = cacheKey(user);
  let stored: StoredRecommendations | null;
  try {
    stored = await app.live.shared(key, RECOMMENDATIONS_TTL_MS, () =>
      compute(app, tmdb, user, access),
    );
  } catch (error) {
    app.live.invalidate(key);
    throw error;
  }
  if (stored?.partial === true) app.live.invalidate(key);
  if (stored === null) return { linked: false, seeds: 0, sources: [], results: [] };
  return {
    linked: true,
    seeds: stored.sources.length,
    sources: stored.sources,
    results: stored.items.flatMap((rec) => {
      const card: TmdbCard | null = toCard(rec.item, index, rec.type);
      if (card === null) return [];
      const genreIds = Array.isArray(rec.item.genre_ids)
        ? rec.item.genre_ids.map(int).filter((id) => id > 0)
        : [];
      return [{ ...card, because: rec.because, hits: rec.hits, genreIds }];
    }),
  };
}
