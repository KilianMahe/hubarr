// SPDX-License-Identifier: AGPL-3.0-or-later
// Client plex.tv (lot 7) : comptes Plex, pour l'import des utilisateurs du
// serveur, la connexion avec Plex et la configuration du service Plex.
//
// - Flux PIN (comme Seerr et Tautulli) : `POST /api/v2/pins?strong=true`
//   donne un code que l'utilisateur valide sur `app.plex.tv/auth` ; le sondage
//   de `GET /api/v2/pins/<id>` renvoie alors son jeton.
// - Compte d'un jeton : `GET /api/v2/user` ; serveurs qu'il peut joindre :
//   `GET /api/v2/resources` (`clientIdentifier` = `machineIdentifier` du serveur,
//   `owned`, `accessToken` et adresses `connections` des serveurs du compte).
// - Utilisateurs avec qui le propriétaire partage ses serveurs : `GET /api/users`,
//   qui ne répond qu'en XML (`<User …><Server machineIdentifier="…"/></User>`).
// - Jeton de chaque utilisateur partagé pour un serveur (lot 8.2) :
//   `GET /api/servers/<machineId>/shared_servers`, XML aussi.
//
// Chaque requête porte l'identifiant client de Hubarr (`X-Plex-Client-Identifier`,
// tiré une fois et gardé en base) : plex.tv rattache le PIN à ce client. L'origine
// est fixe en production ; `HUBARR_PLEX_TV_URL` la remplace pour les tests de bout
// en bout (faux plex.tv). Lève `PlexTvError` en cas d'échec.

import type { PlexOwnedServer, PlexServerConnection } from '@hubarr/shared';
import { request, type Dispatcher } from 'undici';
import { defaultDispatcher } from '../http/base-client';
import { BODY_LIMITS, readCapped, readCappedText } from '../http/body-limit';
import { record, rows, text } from '../activity/common';

export const DEFAULT_PLEX_TV_ORIGIN = 'https://plex.tv';
/** Page d'autorisation du flux PIN (application web de Plex). */
export const DEFAULT_PLEX_AUTH_URL = 'https://app.plex.tv/auth';
export const PLEX_TV_TIMEOUT_MS = 8_000;
/** Taille maximale d'un avatar téléchargé. */
const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

let origin = DEFAULT_PLEX_TV_ORIGIN;
let authUrl = DEFAULT_PLEX_AUTH_URL;

/** Remplace l'origine (démarrage du serveur) ; `undefined` rétablit plex.tv. */
export function setPlexTvOrigin(url: string | undefined): void {
  origin = (url ?? DEFAULT_PLEX_TV_ORIGIN).replace(/\/+$/, '');
  // Le faux plex.tv sert aussi la page d'autorisation.
  authUrl = url === undefined ? DEFAULT_PLEX_AUTH_URL : `${origin}/auth`;
}

export class PlexTvError extends Error {
  override readonly name = 'PlexTvError';
  constructor(
    message: string,
    /** Statut HTTP de plex.tv (401 : jeton refusé), absent sur une erreur réseau. */
    readonly status?: number,
  ) {
    super(message);
  }
}

export interface PlexTvDeps {
  clientId: string;
  dispatcher?: Dispatcher | undefined;
}

export interface PlexPin {
  id: number;
  code: string;
  /** Échéance (ms). */
  expiresAt: number;
}

export interface PlexAccount {
  id: string;
  username: string;
  title: string;
  email: string | null;
  /** Image du compte sur plex.tv (téléchargée par `fetchAvatar`). */
  thumb: string | null;
}

/** Utilisateur avec qui le propriétaire partage au moins un serveur. */
export interface PlexSharedUser extends PlexAccount {
  /** `machineIdentifier` des serveurs partagés. */
  servers: string[];
}

function headers(deps: PlexTvDeps, token?: string): Record<string, string> {
  return {
    accept: 'application/json',
    'x-plex-product': 'Hubarr',
    'x-plex-client-identifier': deps.clientId,
    ...(token === undefined ? {} : { 'x-plex-token': token }),
  };
}

async function call(
  method: 'GET' | 'POST',
  path: string,
  deps: PlexTvDeps,
  token?: string,
  accept?: string,
): Promise<{ status: number; body: string }> {
  let response;
  try {
    response = await request(`${origin}${path}`, {
      method,
      headers: { ...headers(deps, token), ...(accept === undefined ? {} : { accept }) },
      dispatcher: deps.dispatcher ?? defaultDispatcher(),
      headersTimeout: PLEX_TV_TIMEOUT_MS,
      bodyTimeout: PLEX_TV_TIMEOUT_MS,
      signal: AbortSignal.timeout(PLEX_TV_TIMEOUT_MS),
    });
  } catch (error) {
    throw new PlexTvError(`plex.tv ${path} : ${error instanceof Error ? error.message : 'échec'}`);
  }
  let body: string;
  try {
    // Plafonnée (#250) : plex.tv ou un serveur se faisant passer pour lui.
    body = await readCappedText(
      response.body,
      BODY_LIMITS.small * 8,
      response.headers['content-length'],
    );
  } catch {
    throw new PlexTvError(`plex.tv ${path} : réponse trop longue`);
  }
  if (response.statusCode < 200 || response.statusCode >= 300) {
    throw new PlexTvError(
      `plex.tv ${path} : HTTP ${String(response.statusCode)}`,
      response.statusCode,
    );
  }
  return { status: response.statusCode, body };
}

async function getJson(
  method: 'GET' | 'POST',
  path: string,
  deps: PlexTvDeps,
  token?: string,
): Promise<unknown> {
  const { body } = await call(method, path, deps, token);
  try {
    return JSON.parse(body) as unknown;
  } catch {
    throw new PlexTvError(`plex.tv ${path} : réponse illisible`);
  }
}

export function plexAuthUrl(clientId: string, code: string): string {
  const params = new URLSearchParams({
    clientID: clientId,
    code,
    'context[device][product]': 'Hubarr',
  });
  return `${authUrl}#?${params.toString()}`;
}

export async function createPin(deps: PlexTvDeps, now: number): Promise<PlexPin> {
  const data = record(await getJson('POST', '/api/v2/pins?strong=true', deps));
  const id = Number(data.id);
  const code = text(data.code);
  if (!Number.isSafeInteger(id) || code === null) throw new PlexTvError('plex.tv : PIN invalide');
  const expiresIn = Number(data.expiresIn);
  return {
    id,
    code,
    expiresAt: now + (Number.isFinite(expiresIn) && expiresIn > 0 ? expiresIn : 900) * 1000,
  };
}

/** Jeton du PIN une fois autorisé, `null` tant qu'il ne l'est pas. */
export async function pinToken(deps: PlexTvDeps, id: number): Promise<string | null> {
  const data = record(await getJson('GET', `/api/v2/pins/${String(id)}`, deps));
  return text(data.authToken);
}

function accountOf(data: Record<string, unknown>): PlexAccount | null {
  const id = text(data.id);
  if (id === null || !/^\d{1,20}$/.test(id)) return null;
  const username = text(data.username) ?? text(data.title) ?? id;
  return {
    id,
    username,
    title: text(data.title) ?? text(data.friendlyName) ?? username,
    email: text(data.email),
    thumb: text(data.thumb),
  };
}

/** Compte d'un jeton plex.tv. */
export async function account(deps: PlexTvDeps, token: string): Promise<PlexAccount> {
  const found = accountOf(record(await getJson('GET', '/api/v2/user', deps, token)));
  if (found === null) throw new PlexTvError('plex.tv : compte illisible');
  return found;
}

interface PlexResource {
  id: string;
  name: string;
  owned: boolean;
  accessToken: string | null;
  connections: PlexServerConnection[];
}

/** Rang d'une adresse : locale, puis distante, relais en dernier. */
const connectionRank = (c: PlexServerConnection) => (c.relay ? 2 : c.local ? 0 : 1);

function connectionsOf(value: unknown): PlexServerConnection[] {
  return rows(value)
    .flatMap((row) => {
      const uri = text(row.uri);
      if (uri === null || !/^https?:\/\//i.test(uri)) return [];
      return [{ uri, local: row.local === true, relay: row.relay === true }];
    })
    .sort((a, b) => connectionRank(a) - connectionRank(b));
}

/** Serveurs Plex (`provides` contient `server`) que le jeton peut joindre. */
async function serverResources(deps: PlexTvDeps, token: string): Promise<PlexResource[]> {
  const data = await getJson('GET', '/api/v2/resources?includeHttps=1&includeRelay=1', deps, token);
  return rows(data).flatMap((resource) => {
    const provides = (text(resource.provides) ?? '').split(',');
    const id = text(resource.clientIdentifier);
    if (id === null || !provides.includes('server')) return [];
    return [
      {
        id,
        name: text(resource.name) ?? id,
        owned: resource.owned === true,
        accessToken: text(resource.accessToken),
        connections: connectionsOf(resource.connections),
      },
    ];
  });
}

/** `machineIdentifier` des serveurs Plex que le jeton peut joindre. */
export async function reachableServers(deps: PlexTvDeps, token: string): Promise<string[]> {
  return (await serverResources(deps, token)).map((resource) => resource.id);
}

/**
 * Serveurs du compte (lot 7.4) : ceux dont il est propriétaire, avec leur
 * jeton et leurs adresses, et le nombre de serveurs seulement partagés avec
 * lui (leur jeton ne donne ni l'historique, ni les sessions, ni les utilisateurs).
 */
export async function ownedServers(
  deps: PlexTvDeps,
  token: string,
): Promise<{ servers: PlexOwnedServer[]; shared: number }> {
  const resources = await serverResources(deps, token);
  const servers = resources.flatMap(({ id, name, owned, accessToken, connections }) =>
    owned && accessToken !== null ? [{ id, name, accessToken, connections }] : [],
  );
  return { servers, shared: resources.filter((resource) => !resource.owned).length };
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity.startsWith('#')) {
      const code =
        entity[1] === 'x' || entity[1] === 'X'
          ? Number.parseInt(entity.slice(2), 16)
          : Number.parseInt(entity.slice(1), 10);
      return Number.isInteger(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : match;
    }
    return ENTITIES[entity.toLowerCase()] ?? match;
  });
}

function attributes(tag: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const match of tag.matchAll(/([\w:-]+)="([^"]*)"/g)) {
    const [, name, value] = match;
    if (name !== undefined && value !== undefined) out[name] = decodeEntities(value);
  }
  return out;
}

/**
 * Utilisateurs de `GET /api/users` (XML). Lecture volontairement étroite :
 * seuls les éléments `User` et leurs `Server` sont lus, ce qui évite une
 * dépendance à un analyseur XML complet.
 */
export function parseSharedUsers(xml: string): PlexSharedUser[] {
  const users: PlexSharedUser[] = [];
  for (const match of xml.matchAll(/<User\b([^>]*?)(?:\/>|>([\s\S]*?)<\/User>)/g)) {
    const found = accountOf(attributes(match[1] ?? ''));
    if (found === null) continue;
    const servers = [...(match[2] ?? '').matchAll(/<Server\b([^>]*?)\/?>/g)].flatMap(
      (server) => text(attributes(server[1] ?? '').machineIdentifier) ?? [],
    );
    users.push({ ...found, servers });
  }
  return users;
}

export async function sharedUsers(deps: PlexTvDeps, token: string): Promise<PlexSharedUser[]> {
  const { body } = await call('GET', '/api/users', deps, token, 'application/xml');
  return parseSharedUsers(body);
}

/** Jeton d'un utilisateur partagé pour un serveur (suivi de lecture, lot 8.2). */
export interface PlexSharedServerToken {
  /** Identifiant du compte plex.tv. */
  userId: string;
  username: string | null;
  accessToken: string;
}

/**
 * Partages d'un serveur (`GET /api/servers/<machineId>/shared_servers`, XML) :
 * le jeton de chaque utilisateur pour ce serveur, que plex.tv ne donne qu'au
 * propriétaire. Même lecture étroite que `parseSharedUsers`.
 */
export function parseSharedServers(xml: string): PlexSharedServerToken[] {
  const out: PlexSharedServerToken[] = [];
  for (const match of xml.matchAll(/<SharedServer\b([^>]*?)\/?>/g)) {
    const attrs = attributes(match[1] ?? '');
    const userId = text(attrs.userID);
    const accessToken = text(attrs.accessToken);
    if (userId === null || !/^\d+$/.test(userId) || accessToken === null) continue;
    out.push({ userId, username: text(attrs.username), accessToken });
  }
  return out;
}

export async function sharedServerTokens(
  deps: PlexTvDeps,
  token: string,
  machineId: string,
): Promise<PlexSharedServerToken[]> {
  const { body } = await call(
    'GET',
    `/api/servers/${encodeURIComponent(machineId)}/shared_servers`,
    deps,
    token,
    'application/xml',
  );
  return parseSharedServers(body);
}

/** Image de plex.tv (ou du faux plex.tv), seule source d'avatar acceptée. */
function isTrustedImage(target: URL): boolean {
  return (
    (target.protocol === 'https:' &&
      (target.hostname === 'plex.tv' || target.hostname.endsWith('.plex.tv'))) ||
    target.origin === new URL(origin).origin
  );
}

/** Redirections suivies (plex.tv renvoie l'avatar vers `assets.plex.tv`). */
const AVATAR_MAX_REDIRECTS = 2;

/**
 * Avatar d'un compte (adresse `thumb` de plex.tv). Seules les images de
 * plex.tv (ou du faux plex.tv) sont téléchargées, redirections comprises ;
 * `null` en cas d'échec.
 */
export async function fetchAvatar(deps: PlexTvDeps, url: string): Promise<Buffer | null> {
  let target: URL;
  try {
    target = new URL(url);
  } catch {
    return null;
  }
  try {
    for (let hop = 0; hop <= AVATAR_MAX_REDIRECTS; hop += 1) {
      if (!isTrustedImage(target)) return null;
      const response = await request(target, {
        method: 'GET',
        dispatcher: deps.dispatcher ?? defaultDispatcher(),
        headersTimeout: PLEX_TV_TIMEOUT_MS,
        bodyTimeout: PLEX_TV_TIMEOUT_MS,
        signal: AbortSignal.timeout(PLEX_TV_TIMEOUT_MS),
      });
      const location = response.headers.location;
      if (response.statusCode >= 300 && response.statusCode < 400 && typeof location === 'string') {
        await response.body.dump();
        target = new URL(location, target);
        continue;
      }
      const length = Number(response.headers['content-length']);
      if (response.statusCode !== 200 || (Number.isFinite(length) && length > AVATAR_MAX_BYTES)) {
        await response.body.dump();
        return null;
      }
      // Lecture arrêtée au plafond, même sans `content-length` (#250).
      return await readCapped(response.body, AVATAR_MAX_BYTES);
    }
    return null;
  } catch {
    return null;
  }
}
