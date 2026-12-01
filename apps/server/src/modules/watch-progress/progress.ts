// SPDX-License-Identifier: AGPL-3.0-or-later
// Suivi de lecture de Plex et d'Emby (lot 8.2) : une source par serveur
// derrière la même interface, comme les adaptateurs des clients torrent :
// utilisateurs du serveur, suivi de l'un d'eux, lectures sur 30 jours.
// Le suivi d'un utilisateur sert à la fois sa propre page, la liste des
// utilisateurs et la page d'un utilisateur (admin).
//
// « Séries en pause » : séries commencées et pas finies qui ne sont ni dans
// « Reprendre » ni dans « À suivre » (le serveur les y laisse tant qu'elles
// sont regardées : 16 semaines par défaut pour Plex).
//
// Plex : chaque utilisateur est lu avec son propre jeton pour le serveur. Le
// propriétaire a celui du service ; les utilisateurs partagés, celui que
// plex.tv donne au propriétaire (`shared_servers`). Ces jetons restent en
// mémoire (relus toutes les 15 min) et ne quittent jamais le serveur. Un
// compte Hubarr est relié à Plex par son compte plex.tv (`plexId`, lot 7).
// Emby : la clé d'API lit tout utilisateur ; le lien est choisi par l'admin
// (`embyUserId`).

import {
  WATCH_PROGRESS_HISTORY_DAYS,
  type MyWatchProgress,
  type PausedShow,
  type ProgressItem,
  type UserProgress,
  type WatchProgressOverview,
  type WatchProgressService,
  type WatchProgressUser,
  type WatchProgressUserDetail,
} from '@hubarr/shared';
import { isNotNull } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { users } from '../../db/schema';
import { EmbyProgressClient } from '../../integrations/activity/emby-progress';
import { PlexClient } from '../../integrations/activity/plex';
import { PlexProgressClient } from '../../integrations/activity/plex-progress';
import { account, sharedServerTokens } from '../../integrations/plex-tv/client';
import { httpFor } from '../activity/routes';
import { plexTvDeps } from '../plex-auth/plex-auth';
import { hasRequiredFields, readServiceConfig } from '../services/config';
import type { UserRow } from '../users/users';

/** Jetons des utilisateurs du serveur Plex gardés en mémoire. */
export const PLEX_SERVER_USERS_TTL_MS = 15 * 60_000;
/** Suivi d'un utilisateur gardé une minute (séries : une lecture par bibliothèque). */
export const USER_PROGRESS_TTL_MS = 60_000;
/** Liste des utilisateurs gardée (un suivi par utilisateur, historique). */
export const WATCH_PROGRESS_OVERVIEW_TTL_MS = 5 * 60_000;
/** Utilisateurs lus en même temps pour la liste. */
const CONCURRENCY = 4;
/** Séries en pause gardées par utilisateur. */
const PAUSED_LIMIT = 100;

const unavailable: UserProgress = { available: false, resume: [], nextUp: [], paused: [] };
const noOverview: WatchProgressOverview = { available: false, users: [], history: null };

/** Séries non finies qui ne sont ni dans « Reprendre » ni dans « À suivre ». */
export function pausedShows(
  unfinished: readonly PausedShow[],
  resume: readonly ProgressItem[],
  nextUp: readonly ProgressItem[],
): PausedShow[] {
  const active = new Set(
    [...resume, ...nextUp].flatMap((item) => (item.seriesId === null ? [] : [item.seriesId])),
  );
  return unfinished.filter((show) => !active.has(show.id)).slice(0, PAUSED_LIMIT);
}

/** Suivi d'un utilisateur gardé une minute ; une panne n'est pas gardée. */
async function sharedProgress(
  app: FastifyInstance,
  key: string,
  load: () => Promise<UserProgress>,
): Promise<UserProgress> {
  const found = await app.live.shared(key, USER_PROGRESS_TTL_MS, load);
  if (!found.available) app.live.invalidate(key);
  return found;
}

/** Applique `fn` à chaque élément, `limit` à la fois, dans l'ordre d'origine. */
export async function mapLimit<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      out[index] = await fn(items[index] as T);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

/** Comptes Hubarr reliés : identifiant sur le serveur → compte. */
function linkedAccounts(
  app: FastifyInstance,
  column: 'plexId' | 'embyUserId',
): Map<string, { id: number; displayName: string }> {
  const out = new Map<string, { id: number; displayName: string }>();
  for (const row of app.db.select().from(users).where(isNotNull(users[column])).all()) {
    const key = row[column];
    if (key === null) continue;
    const name = row.displayName?.trim() ?? '';
    out.set(key.toLowerCase(), { id: row.id, displayName: name === '' ? row.email : name });
  }
  return out;
}

/** Utilisateur du serveur, avec de quoi lire son suivi. */
interface ServerUser {
  id: string;
  name: string;
  progress: () => Promise<UserProgress>;
}

/** Ce que chaque serveur fournit ; le reste est commun. */
interface ServerAdapter {
  /** Identifiant sur le serveur du compte Hubarr ; `null` : pas relié. */
  linkedId(user: UserRow): string | null;
  /** Utilisateurs du serveur ; `null` si le serveur ne répond pas. */
  users(): Promise<ServerUser[] | null>;
  /** Lectures et temps de visionnage par utilisateur, `null` sans historique. */
  history(): Promise<{
    perUser: Map<string, { plays: number; watchTimeMs: number }>;
    plays: number;
    truncated: boolean;
  } | null>;
}

// ── Plex ────────────────────────────────────────────────────────────────────

export interface PlexServerUser {
  id: string;
  name: string;
  token: string;
}

export interface PlexServerUsers {
  ownerId: string;
  users: PlexServerUser[];
}

/**
 * Propriétaire et utilisateurs partagés du serveur configuré, avec leur jeton ;
 * `null` si Plex ou plex.tv ne répond pas. Un échec de la lecture des partages
 * laisse le propriétaire seul.
 */
export async function plexServerUsers(app: FastifyInstance): Promise<PlexServerUsers | null> {
  const key = 'plex.server-users';
  const found = await app.live.shared(key, PLEX_SERVER_USERS_TTL_MS, async () => {
    const config = readServiceConfig(app.db, 'plex');
    if (!hasRequiredFields('plex', config)) return null;
    const machineId = await new PlexClient(httpFor(app, 'plex')).machineIdentifier();
    if (machineId === null) return null;
    const deps = plexTvDeps(app);
    const [owner, shared] = await Promise.allSettled([
      account(deps, config.apiKey),
      sharedServerTokens(deps, config.apiKey, machineId),
    ]);
    if (owner.status === 'rejected') {
      app.log.warn({ err: owner.reason }, 'suivi de lecture : compte plex.tv illisible');
      return null;
    }
    if (shared.status === 'rejected') {
      app.log.warn({ err: shared.reason }, 'suivi de lecture : partages plex.tv illisibles');
    }
    const list: PlexServerUser[] = [
      { id: owner.value.id, name: owner.value.title || owner.value.username, token: config.apiKey },
    ];
    for (const entry of shared.status === 'fulfilled' ? shared.value : []) {
      if (entry.userId === owner.value.id || list.some((user) => user.id === entry.userId))
        continue;
      list.push({
        id: entry.userId,
        name: entry.username ?? entry.userId,
        token: entry.accessToken,
      });
    }
    return { ownerId: owner.value.id, users: list };
  });
  if (found === null) app.live.invalidate(key);
  return found;
}

function plexAdapter(app: FastifyInstance): ServerAdapter {
  const client = (token: string) => new PlexProgressClient(httpFor(app, 'plex', token));
  return {
    linkedId: (user) => user.plexId,

    async users() {
      const server = await plexServerUsers(app);
      if (server === null) return null;
      return server.users.map((user) => ({
        id: user.id,
        name: user.name,
        progress: () =>
          sharedProgress(app, `plex.progress.user.${user.id}`, async () => {
            const userClient = client(user.token);
            const [deck, unfinished] = await Promise.all([
              userClient.onDeck(),
              userClient.unfinishedShows(),
            ]);
            if (deck === null || unfinished === null) return unavailable;
            return {
              available: true,
              ...deck,
              paused: pausedShows(unfinished, deck.resume, deck.nextUp),
            };
          }),
      }));
    },

    async history() {
      const server = await plexServerUsers(app);
      const owner = server?.users.find((user) => user.id === server.ownerId);
      if (server === null || owner === undefined) return null;
      const ownerClient = client(owner.token);
      const since = Math.floor(Date.now() / 1000) - WATCH_PROGRESS_HISTORY_DAYS * 86_400;
      const history = await ownerClient.history(since);
      if (history === null) return null;
      const durations = await ownerClient.durations(
        history.rows.flatMap((row) => row.ratingKey ?? []),
      );
      // Compte local n° 1 du serveur : le propriétaire ; les autres portent l'identifiant plex.tv.
      const perUser = new Map<string, { plays: number; watchTimeMs: number }>();
      for (const row of history.rows) {
        const id = row.accountId === '1' ? server.ownerId : row.accountId;
        const entry = perUser.get(id) ?? { plays: 0, watchTimeMs: 0 };
        entry.plays += 1;
        entry.watchTimeMs += row.ratingKey === null ? 0 : (durations.get(row.ratingKey) ?? 0);
        perUser.set(id, entry);
      }
      return { perUser, plays: history.rows.length, truncated: history.truncated };
    },
  };
}

// ── Emby ────────────────────────────────────────────────────────────────────

function embyAdapter(app: FastifyInstance): ServerAdapter {
  const client = () => new EmbyProgressClient(httpFor(app, 'emby'));
  const progressOf = (id: string) =>
    sharedProgress(app, `emby.progress.user.${id}`, async () => {
      const emby = client();
      const [resume, nextUp, unfinished] = await Promise.all([
        emby.resume(id),
        emby.nextUp(id),
        emby.unfinishedShows(id),
      ]);
      if (resume === null || nextUp === null || unfinished === null) return unavailable;
      return { available: true, resume, nextUp, paused: pausedShows(unfinished, resume, nextUp) };
    });
  return {
    linkedId: (user) => user.embyUserId,

    async users() {
      const list = await client().users();
      return list?.map((user) => ({ ...user, progress: () => progressOf(user.id) })) ?? null;
    },

    // Emby n'a pas d'historique des lectures sans greffon.
    history: async () => null,
  };
}

function adapterFor(app: FastifyInstance, service: WatchProgressService): ServerAdapter {
  return service === 'plex' ? plexAdapter(app) : embyAdapter(app);
}

// ── Commun ──────────────────────────────────────────────────────────────────

/** Suivi du compte connecté. */
export async function myProgress(
  app: FastifyInstance,
  service: WatchProgressService,
  user: UserRow,
): Promise<MyWatchProgress> {
  const adapter = adapterFor(app, service);
  const id = adapter.linkedId(user)?.toLowerCase() ?? null;
  if (id === null) return { linked: false, available: true, resume: [], nextUp: [], paused: [] };
  const list = await adapter.users();
  if (list === null) return { linked: true, ...unavailable };
  const entry = list.find((candidate) => candidate.id.toLowerCase() === id);
  // Compte sans accès à ce serveur (compte plex.tv non partagé) : rien à relier.
  if (entry === undefined)
    return { linked: false, available: true, resume: [], nextUp: [], paused: [] };
  return { linked: true, ...(await entry.progress()) };
}

async function loadOverview(adapter: ServerAdapter): Promise<WatchProgressOverview> {
  const list = await adapter.users();
  if (list === null) return noOverview;
  const history = await adapter.history();
  const rows = await mapLimit(list, CONCURRENCY, async (user): Promise<WatchProgressUser> => {
    const progress = await user.progress();
    const totals = history?.perUser.get(user.id);
    return {
      id: user.id,
      name: user.name,
      account: null,
      available: progress.available,
      resumeCount: progress.resume.length,
      nextUpCount: progress.nextUp.length,
      pausedCount: progress.paused.length,
      plays: history === null ? null : (totals?.plays ?? 0),
      watchTimeMs: history === null ? null : (totals?.watchTimeMs ?? 0),
    };
  });
  return {
    available: true,
    // Plus actifs d'abord : lectures, titres en cours, puis nom.
    users: rows.sort(
      (a, b) =>
        (b.plays ?? 0) - (a.plays ?? 0) ||
        b.resumeCount + b.nextUpCount - (a.resumeCount + a.nextUpCount) ||
        a.name.localeCompare(b.name),
    ),
    history:
      history === null
        ? null
        : {
            days: WATCH_PROGRESS_HISTORY_DAYS,
            plays: history.plays,
            watchTimeMs: [...history.perUser.values()].reduce((sum, u) => sum + u.watchTimeMs, 0),
            viewers: history.perUser.size,
            truncated: history.truncated,
          },
  };
}

/**
 * Liste des utilisateurs gardée quelques minutes ; une panne n'est pas
 * gardée. Les comptes Hubarr reliés sont relus à chaque fois : un lien changé
 * par l'admin apparaît aussitôt.
 */
export async function sharedOverview(
  app: FastifyInstance,
  service: WatchProgressService,
): Promise<WatchProgressOverview> {
  const key = `${service}.progress`;
  const overview = await app.live.shared(key, WATCH_PROGRESS_OVERVIEW_TTL_MS, () =>
    loadOverview(adapterFor(app, service)),
  );
  if (!overview.available) app.live.invalidate(key);
  const accounts = linkedAccounts(app, service === 'plex' ? 'plexId' : 'embyUserId');
  return {
    ...overview,
    users: overview.users.map((user) => ({
      ...user,
      account: accounts.get(user.id.toLowerCase()) ?? null,
    })),
  };
}

/** Suivi d'un utilisateur du serveur (admin) ; `null` s'il n'est pas dans la liste. */
export async function userDetail(
  app: FastifyInstance,
  service: WatchProgressService,
  id: string,
): Promise<WatchProgressUserDetail | null> {
  const overview = await sharedOverview(app, service);
  const summary = overview.users.find((user) => user.id.toLowerCase() === id.toLowerCase());
  if (summary === undefined) return null;
  const entry = (await adapterFor(app, service).users())?.find((user) => user.id === summary.id);
  const progress = entry === undefined ? unavailable : await entry.progress();
  return {
    // Compteurs à jour du suivi relu (la liste peut avoir quelques minutes).
    user: {
      ...summary,
      available: progress.available,
      resumeCount: progress.resume.length,
      nextUpCount: progress.nextUp.length,
      pausedCount: progress.paused.length,
    },
    progress,
    days: WATCH_PROGRESS_HISTORY_DAYS,
  };
}

/** Utilisateurs Emby proposés au lien d'un compte ; `null` si Emby ne répond pas. */
export function embyUserList(app: FastifyInstance) {
  return new EmbyProgressClient(httpFor(app, 'emby')).users();
}
