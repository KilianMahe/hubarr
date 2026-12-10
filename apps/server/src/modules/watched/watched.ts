// SPDX-License-Identifier: AGPL-3.0-or-later
// « Vu » de l'utilisateur connecté (lot 7 pour Tracearr, lot 30 pour les
// serveurs média) : union des titres vus sur chaque source où le compte est
// relié. Vu sur l'une = vu.
//
// - Tracearr : lectures recopiées en base (`tracearr_watch`).
// - Plex : lu avec le jeton du compte pour le serveur (propriétaire ou
//   partage, `plexServerUsers`), compte relié par `plexId`.
// - Emby et Jellyfin : la clé d'API lit l'état de l'utilisateur relié
//   (`embyUserId`, `jellyfinUserId`).
// Un serveur n'est lu que si le compte y a accès (niveau `personal`, celui de
// sa page « Moi »). Chaque serveur est gardé quelques minutes par utilisateur ;
// une panne n'est pas gardée et laisse les autres sources : un badge manquant
// vaut mieux qu'une page en erreur. Correspondance par identifiants externes :
// TMDB pour les films (celui de Radarr), TVDB et TMDB pour les séries.

import type { Watched } from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import type { ViewedTitles } from '../../integrations/activity/common';
import { EmbyProgressClient } from '../../integrations/activity/emby-progress';
import { JellyfinProgressClient } from '../../integrations/activity/jellyfin';
import { PlexProgressClient } from '../../integrations/activity/plex-progress';
import { httpFor } from '../activity/routes';
import { isServiceConfigured } from '../services/config';
import { watchedOf } from '../tracearr-watch/sync';
import type { AccessScope } from '../users/access-scope';
import type { UserRow } from '../users/users';
import { plexServerUsers } from '../watch-progress/progress';

/** Titres vus d'un serveur gardés par utilisateur. */
export const VIEWED_TTL_MS = 5 * 60_000;

type MediaServer = 'plex' | 'emby' | 'jellyfin';
const MEDIA_SERVERS: readonly MediaServer[] = ['plex', 'emby', 'jellyfin'];

/** Identifiant du compte sur le serveur, `null` s'il n'y est pas relié. */
function linkedId(service: MediaServer, user: UserRow): string | null {
  const id =
    service === 'plex' ? user.plexId : service === 'emby' ? user.embyUserId : user.jellyfinUserId;
  return id === null ? null : id.toLowerCase();
}

/** Lecture des titres vus sur un serveur ; `null` en cas de panne. */
async function loadViewed(
  app: FastifyInstance,
  service: MediaServer,
  id: string,
): Promise<ViewedTitles | null> {
  if (service === 'plex') {
    const server = await plexServerUsers(app);
    const entry = server?.users.find((user) => user.id.toLowerCase() === id);
    // Compte plex.tv sans accès à ce serveur : rien de vu.
    if (server !== null && entry === undefined) return { movies: [], episodes: [], recent: [] };
    if (entry === undefined) return null;
    return new PlexProgressClient(httpFor(app, 'plex', entry.token)).viewed();
  }
  const http = httpFor(app, service);
  const client =
    service === 'jellyfin' ? new JellyfinProgressClient(http) : new EmbyProgressClient(http);
  return client.viewed(id);
}

/** Titres vus d'un serveur, gardés quelques minutes ; une panne n'est pas gardée. */
async function sharedViewed(
  app: FastifyInstance,
  service: MediaServer,
  id: string,
): Promise<ViewedTitles | null> {
  const key = `${service}.viewed.user.${id}`;
  const found = await app.live.shared(key, VIEWED_TTL_MS, () => loadViewed(app, service, id));
  if (found === null) {
    app.live.invalidate(key);
    app.log.warn({ service }, '« Vu » : titres vus illisibles');
  }
  return found;
}

/** Nombre entier d'un identifiant externe (`tmdb://603` → 603), du schéma donné. */
export function idOf(ids: readonly string[], scheme: 'tmdb' | 'tvdb'): number | null {
  for (const id of ids) {
    const match = /^(tmdb|tvdb):\/\/(\d{1,10})$/.exec(id);
    if (match?.[1] === scheme) return Number(match[2]);
  }
  return null;
}

/** Union de titres vus (format de l'API) et des titres vus des serveurs. */
export function mergeWatched(
  base: Omit<Watched, 'linked'>,
  sources: readonly ViewedTitles[],
): Omit<Watched, 'linked'> {
  const movies = new Set(base.movies);
  const shows = new Map<
    string,
    { tmdbId: number | null; tvdbId: number | null; episodes: Map<string, [number, number]> }
  >();
  const addEpisodes = (
    tmdbId: number | null,
    tvdbId: number | null,
    episodes: Iterable<[number, number]>,
  ) => {
    const key = `${tmdbId ?? ''}:${tvdbId ?? ''}`;
    const show = shows.get(key) ?? { tmdbId, tvdbId, episodes: new Map() };
    for (const [season, episode] of episodes) {
      show.episodes.set(`${season}:${episode}`, [season, episode]);
    }
    shows.set(key, show);
  };
  for (const show of base.shows) addEpisodes(show.tmdbId, show.tvdbId, show.episodes);
  for (const source of sources) {
    for (const ids of source.movies) {
      const tmdb = idOf(ids, 'tmdb');
      if (tmdb !== null) movies.add(tmdb);
    }
    for (const row of source.episodes) {
      const tmdb = idOf(row.showIds, 'tmdb');
      const tvdb = idOf(row.showIds, 'tvdb');
      if (tmdb === null && tvdb === null) continue;
      addEpisodes(tmdb, tvdb, [[row.season, row.episode]]);
    }
  }
  return {
    movies: [...movies].sort((a, b) => a - b),
    shows: [...shows.values()].map((show) => ({
      tmdbId: show.tmdbId,
      tvdbId: show.tvdbId,
      episodes: [...show.episodes.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    })),
  };
}

/** Sources « Vu » où le compte est relié et lisibles par lui. */
export interface ViewedSources {
  /** Au moins une source est reliée au compte. */
  linked: boolean;
  /** Identité Tracearr lisible, `null` sans lien ou sans Tracearr. */
  tracearrUserId: string | null;
  /** Titres vus de chaque serveur relié qui a répondu. */
  servers: ViewedTitles[];
  /** Serveurs reliés qui n'ont pas répondu. */
  failed: number;
}

/** Sources « Vu » reliées au compte et lisibles par lui, sans les lire. */
function linkedSources(app: FastifyInstance, user: UserRow, access: AccessScope) {
  const tracearrUserId =
    user.tracearrUserId !== null && isServiceConfigured(app.db, 'tracearr')
      ? user.tracearrUserId
      : null;
  const servers = MEDIA_SERVERS.flatMap((service) => {
    const id = linkedId(service, user);
    return id !== null && access.configured(service, 'personal') ? [{ service, id }] : [];
  });
  return { tracearrUserId, servers };
}

/** Le compte a au moins une source « Vu » reliée (aucun appel aux serveurs). */
export function hasViewedSource(app: FastifyInstance, user: UserRow, access: AccessScope): boolean {
  const { tracearrUserId, servers } = linkedSources(app, user, access);
  return tracearrUserId !== null || servers.length > 0;
}

/** Lit les sources « Vu » du compte : Tracearr (en base) et serveurs reliés. */
export async function viewedSources(
  app: FastifyInstance,
  user: UserRow,
  access: AccessScope,
): Promise<ViewedSources> {
  const { tracearrUserId, servers } = linkedSources(app, user, access);
  if (tracearrUserId === null && servers.length === 0) {
    return { linked: false, tracearrUserId: null, servers: [], failed: 0 };
  }
  const viewed = await Promise.all(
    servers.map(({ service, id }) => sharedViewed(app, service, id)),
  );
  const answered = viewed.filter((entry) => entry !== null);
  return {
    linked: true,
    tracearrUserId,
    servers: answered,
    failed: viewed.length - answered.length,
  };
}

/** Titres vus d'après des sources déjà lues. */
export function watchedOfSources(app: FastifyInstance, sources: ViewedSources): Watched {
  if (!sources.linked) return { linked: false, movies: [], shows: [] };
  const tracearr =
    sources.tracearrUserId === null ? null : watchedOf(app.db, sources.tracearrUserId);
  return {
    linked: true,
    ...mergeWatched(tracearr ?? { movies: [], shows: [] }, sources.servers),
  };
}

/** Titres vus par le compte, toutes sources reliées confondues. */
export async function watchedFor(
  app: FastifyInstance,
  user: UserRow,
  access: AccessScope,
): Promise<Watched> {
  return watchedOfSources(app, await viewedSources(app, user, access));
}
