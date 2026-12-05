// SPDX-License-Identifier: AGPL-3.0-or-later
// Suivi de lecture de Plex, d'Emby (lot 8.2) et de Jellyfin (lot 28) : une source par serveur
// derrière la même interface, comme les adaptateurs des clients torrent :
// utilisateurs du serveur, suivi de l'un d'eux, lectures sur 30 jours.
// Le suivi d'un utilisateur sert sa propre page et sa page vue par un admin ;
// la liste des utilisateurs (admin) reste légère (lot 26.1) : utilisateurs du
// serveur et historique, sans lire le suivi de chacun.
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
// Emby et Jellyfin : la clé d'API lit tout utilisateur ; le lien est choisi
// par l'admin (`embyUserId`, `jellyfinUserId`).

import {
  WATCH_PROGRESS_HISTORY_DAYS,
  type MyWatchProgress,
  type PausedShow,
  type ProgressItem,
  type UserProgress,
  type WatchProgressService,
  type WatchProgressUser,
  type WatchProgressUserDetail,
  type WatchProgressUsers,
} from '@hubarr/shared';
import { isNotNull } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { users } from '../../db/schema';
import { EmbyProgressClient } from '../../integrations/activity/emby-progress';
import { JellyfinProgressClient } from '../../integrations/activity/jellyfin';
import { PlexClient } from '../../integrations/activity/plex';
import { PlexProgressClient } from '../../integrations/activity/plex-progress';
import { account, sharedServerTokens } from '../../integrations/plex-tv/client';
import { plexHistoryScan, rowsSince } from '../activity/plex-history';
import { httpFor } from '../activity/routes';
import { plexTvDeps } from '../plex-auth/plex-auth';
import { hasRequiredFields, readServiceConfig } from '../services/config';
import type { UserRow } from '../users/users';

/** Jetons des utilisateurs du serveur Plex gardés en mémoire. */
export const PLEX_SERVER_USERS_TTL_MS = 15 * 60_000;
/** Suivi d'un utilisateur gardé une minute (séries : une lecture par bibliothèque). */
export const USER_PROGRESS_TTL_MS = 60_000;
/** Liste des utilisateurs gardée (utilisateurs du serveur, historique). */
export const WATCH_PROGRESS_USERS_TTL_MS = 5 * 60_000;
/** Séries en pause gardées par utilisateur. */
const PAUSED_LIMIT = 100;

const unavailable: UserProgress = { available: false, resume: [], nextUp: [], paused: [] };
const noUsers: WatchProgressUsers = { available: false, users: [], history: null };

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

/** Colonne du compte Hubarr qui le relie à chaque serveur. */
const LINK_COLUMNS = {
  plex: 'plexId',
  emby: 'embyUserId',
  jellyfin: 'jellyfinUserId',
} as const satisfies Record<WatchProgressService, keyof UserRow>;
type LinkColumn = (typeof LINK_COLUMNS)[WatchProgressService];

/** Comptes Hubarr reliés : identifiant sur le serveur → compte. */
function linkedAccounts(
  app: FastifyInstance,
  column: LinkColumn,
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
  /** Dernière activité fournie par le serveur, `null` si inconnue. */
  lastActivityAt: string | null;
  progress: () => Promise<UserProgress>;
}

/** Ce que chaque serveur fournit ; le reste est commun. */
interface ServerAdapter {
  /** Identifiant sur le serveur du compte Hubarr ; `null` : pas relié. */
  linkedId(user: UserRow): string | null;
  /** Utilisateurs du serveur ; `null` si le serveur ne répond pas. */
  users(): Promise<ServerUser[] | null>;
  /** Lectures, temps de visionnage et dernière lecture par utilisateur, `null` sans historique. */
  history(): Promise<{
    perUser: Map<string, HistoryTotals>;
    plays: number;
    truncated: boolean;
  } | null>;
}

/** Lectures d'un utilisateur sur la période ; `lastViewedAt` en secondes Unix. */
interface HistoryTotals {
  plays: number;
  watchTimeMs: number;
  lastViewedAt: number;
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
        lastActivityAt: null,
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

    // Lecture partagée de l'historique (lot 26.2), réduite à la période de la liste.
    async history() {
      const server = await plexServerUsers(app);
      if (server === null) return null;
      const scan = await plexHistoryScan(app);
      if (scan === null) return null;
      const since = Math.floor(Date.now() / 1000) - WATCH_PROGRESS_HISTORY_DAYS * 86_400;
      const history = rowsSince(scan, since);
      // Compte local n° 1 du serveur : le propriétaire ; les autres portent l'identifiant plex.tv.
      const perUser = new Map<string, HistoryTotals>();
      for (const row of history.rows) {
        const id = row.accountId === '1' ? server.ownerId : row.accountId;
        const entry = perUser.get(id) ?? { plays: 0, watchTimeMs: 0, lastViewedAt: 0 };
        entry.plays += 1;
        entry.lastViewedAt = Math.max(entry.lastViewedAt, row.viewedAt);
        entry.watchTimeMs += row.ratingKey === null ? 0 : (scan.durations.get(row.ratingKey) ?? 0);
        perUser.set(id, entry);
      }
      return { perUser, plays: history.rows.length, truncated: history.truncated };
    },
  };
}

// ── Emby et Jellyfin ────────────────────────────────────────────────────────

/** Client de suivi d'Emby ou de Jellyfin (mêmes réponses, chemins propres). */
function embyFamilyProgress(app: FastifyInstance, service: 'emby' | 'jellyfin') {
  const http = httpFor(app, service);
  return service === 'jellyfin' ? new JellyfinProgressClient(http) : new EmbyProgressClient(http);
}

function embyAdapter(app: FastifyInstance, service: 'emby' | 'jellyfin'): ServerAdapter {
  const client = () => embyFamilyProgress(app, service);
  const progressOf = (id: string) =>
    sharedProgress(app, `${service}.progress.user.${id}`, async () => {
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
    linkedId: (user) => user[LINK_COLUMNS[service]],

    async users() {
      const list = await client().users();
      return list?.map((user) => ({ ...user, progress: () => progressOf(user.id) })) ?? null;
    },

    // Emby et Jellyfin n'ont pas d'historique des lectures sans greffon.
    history: async () => null,
  };
}

function adapterFor(app: FastifyInstance, service: WatchProgressService): ServerAdapter {
  return service === 'plex' ? plexAdapter(app) : embyAdapter(app, service);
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

/** Plus récente des deux dates ISO 8601, `null` si aucune. */
function latest(a: string | null, b: string | null): string | null {
  if (a === null) return b;
  if (b === null) return a;
  return a > b ? a : b;
}

/**
 * Liste légère : utilisateurs du serveur et historique (Plex), sans lire le
 * suivi de chacun (lot 26.1). Le compte relié est ajouté par `sharedUsers`.
 */
async function loadUsers(adapter: ServerAdapter): Promise<WatchProgressUsers> {
  const list = await adapter.users();
  if (list === null) return noUsers;
  const history = await adapter.history();
  const rows = list.map((user): WatchProgressUser => {
    const totals = history?.perUser.get(user.id);
    const lastPlay =
      totals === undefined || totals.lastViewedAt <= 0
        ? null
        : new Date(totals.lastViewedAt * 1000).toISOString();
    return {
      id: user.id,
      name: user.name,
      account: null,
      lastActivityAt: latest(user.lastActivityAt, lastPlay),
      plays: history === null ? null : (totals?.plays ?? 0),
      watchTimeMs: history === null ? null : (totals?.watchTimeMs ?? 0),
    };
  });
  return {
    available: true,
    // Plus actifs d'abord : lectures, activité la plus récente, puis nom.
    users: rows.sort(
      (a, b) =>
        (b.plays ?? 0) - (a.plays ?? 0) ||
        (b.lastActivityAt ?? '').localeCompare(a.lastActivityAt ?? '') ||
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
export async function sharedUsers(
  app: FastifyInstance,
  service: WatchProgressService,
): Promise<WatchProgressUsers> {
  const key = `${service}.progress.users`;
  const found = await app.live.shared(key, WATCH_PROGRESS_USERS_TTL_MS, () =>
    loadUsers(adapterFor(app, service)),
  );
  if (!found.available) app.live.invalidate(key);
  const accounts = linkedAccounts(app, LINK_COLUMNS[service]);
  return {
    ...found,
    users: found.users.map((user) => ({
      ...user,
      account: accounts.get(user.id.toLowerCase()) ?? null,
    })),
  };
}

/**
 * Suivi d'un utilisateur du serveur (admin) ; `null` s'il n'est pas dans la
 * liste. Seul son suivi est lu (gardé une minute par utilisateur).
 */
export async function userDetail(
  app: FastifyInstance,
  service: WatchProgressService,
  id: string,
): Promise<WatchProgressUserDetail | null> {
  const list = await sharedUsers(app, service);
  const summary = list.users.find((user) => user.id.toLowerCase() === id.toLowerCase());
  if (summary === undefined) return null;
  const entry = (await adapterFor(app, service).users())?.find((user) => user.id === summary.id);
  const progress = entry === undefined ? unavailable : await entry.progress();
  return { user: summary, progress, days: WATCH_PROGRESS_HISTORY_DAYS };
}

/**
 * Utilisateurs d'Emby ou de Jellyfin proposés au lien d'un compte ; `null` si
 * le serveur ne répond pas.
 */
export async function mediaServerUserList(app: FastifyInstance, service: 'emby' | 'jellyfin') {
  const list = await embyFamilyProgress(app, service).users();
  return list?.map(({ id, name }) => ({ id, name })) ?? null;
}
