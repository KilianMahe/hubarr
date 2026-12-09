// SPDX-License-Identifier: AGPL-3.0-or-later
// Demandes Seerr depuis Découvrir (lot 7).
//
// Une demande part au nom de l'utilisateur Seerr lié au compte Hubarr (en-tête
// `X-API-User` avec la clé d'API de Seerr) : ses droits, son approbation
// automatique et son quota s'appliquent. Lien : l'utilisateur choisi par
// l'admin, sinon celui du même compte Plex, sinon celui de même adresse ; sans
// lien, la demande part avec la clé d'API seule (au nom de l'administrateur de
// Seerr).
//
// Niveau « Demande » seul (`ownSeerrRequestsOnly`) : la page des demandes, le
// compteur et le tableau de bord ne montrent que les demandes de l'utilisateur
// Seerr lié ; sans lien, aucune.

import {
  ownSeerrRequestsOnly,
  type AuthUser,
  type SeerrMediaState,
  type SeerrNewRequest,
  type SeerrRequestInfo,
  type SeerrRequestOptions,
  type SeerrRequestServer,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { ApiError } from '../../http/errors';
import { isUpstreamError } from '../../integrations/http';
import { SeerrClient, asRow, asRows, textOf } from '../../integrations/seerr/client';
import { apiKeyServiceClient } from '../services/clients';
import { findUserById, type UserRow } from '../users/users';

export const SEERR_USERS_KEY = 'seerr.users';
const SEERR_USERS_TTL_MS = 60_000;
/** Utilisateurs Seerr lus : au-delà, les derniers ne sont pas proposés. */
const SEERR_USERS_TAKE = 1000;

export interface SeerrUser {
  id: number;
  name: string;
  email: string | null;
  plexId: string | null;
  /** Permissions Seerr (champ de bits). */
  permissions: number;
}

type Account = Pick<UserRow, 'email' | 'plexId' | 'seerrUserId'>;

const num = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

function seerr(app: FastifyInstance): SeerrClient {
  return new SeerrClient(apiKeyServiceClient(app, 'seerr'));
}

export function toSeerrUser(row: Record<string, unknown>): SeerrUser | null {
  const id = num(row.id);
  if (id === null) return null;
  const email = textOf(row.email);
  return {
    id,
    name:
      textOf(row.displayName) ??
      textOf(row.username) ??
      textOf(row.plexUsername) ??
      textOf(row.jellyfinUsername) ??
      email ??
      `#${String(id)}`,
    email,
    plexId: textOf(row.plexId),
    permissions: num(row.permissions) ?? 0,
  };
}

/** Utilisateurs de Seerr (lecture partagée d'une minute). */
export function seerrUsers(app: FastifyInstance): Promise<SeerrUser[]> {
  return app.live.shared(SEERR_USERS_KEY, SEERR_USERS_TTL_MS, async () => {
    const data = await seerr(app).get('/user', { take: SEERR_USERS_TAKE, skip: 0 });
    return asRows(asRow(data).results).flatMap((row) => toSeerrUser(row) ?? []);
  });
}

/** Utilisateur Seerr d'un compte : choisi par l'admin, sinon par compte Plex puis adresse. */
export function linkedSeerrUser(
  account: Account,
  list: readonly SeerrUser[],
): { user: SeerrUser | null; automatic: boolean } {
  if (account.seerrUserId !== null) {
    return { user: list.find((user) => user.id === account.seerrUserId) ?? null, automatic: false };
  }
  const email = account.email.toLowerCase();
  const user =
    (account.plexId === null ? undefined : list.find((u) => u.plexId === account.plexId)) ??
    list.find((u) => u.email?.toLowerCase() === email) ??
    null;
  return { user, automatic: true };
}

/**
 * Niveau « Demande » seul : utilisateur Seerr dont le compte voit les demandes
 * (`null` : aucun lien, donc aucune demande) ; `undefined` : toutes.
 */
export async function ownSeerrUserId(
  app: FastifyInstance,
  user: AuthUser | null,
): Promise<number | null | undefined> {
  if (user === null || !ownSeerrRequestsOnly(user)) return undefined;
  const account = findUserById(app.db, user.id);
  if (account === undefined) return null;
  return linkedSeerrUser(account, await seerrUsers(app)).user?.id ?? null;
}

/** Plafond des demandes d'un utilisateur lues en une fois. */
const OWN_REQUESTS_TAKE = 500;

/** Demandes d'un utilisateur Seerr, les plus récentes d'abord. */
export async function seerrUserRequests(
  app: FastifyInstance,
  seerrUserId: number,
  sort = 'added',
): Promise<Record<string, unknown>[]> {
  const data = await seerr(app).get('/request', {
    take: OWN_REQUESTS_TAKE,
    skip: 0,
    requestedBy: seerrUserId,
    sort,
    sortDirection: 'desc',
  });
  // Filtre aussi côté Hubarr : une version de Seerr qui ignorerait `requestedBy`.
  return asRows(asRow(data).results).filter((r) => asRow(r.requestedBy).id === seerrUserId);
}

/**
 * Filtre de la page des demandes appliqué par Hubarr (`MediaRequestStatus` :
 * 1 en attente, 2 approuvée, 3 refusée, 4 en échec ; `MediaStatus` du média :
 * 3 en cours, 4 partiel, 5 disponible).
 */
export function matchesRequestFilter(row: Record<string, unknown>, filter: string): boolean {
  const media = asRow(row.media).status;
  switch (filter) {
    case 'pending':
      return row.status === 1;
    case 'approved':
      return row.status === 2;
    case 'processing':
      return row.status === 2 && media === 3;
    case 'available':
      return media === 5;
    case 'partial':
      return media === 4;
    case 'unavailable':
      return row.status === 2 && media !== 4 && media !== 5;
    case 'failed':
      return row.status === 4;
    default:
      return true;
  }
}

/** Compteurs de la page (comme `/request/count`) sur une liste de demandes. */
export function requestCounts(rows: readonly Record<string, unknown>[]): Record<string, number> {
  const count = (filter: string) => rows.filter((r) => matchesRequestFilter(r, filter)).length;
  return {
    total: rows.length,
    pending: count('pending'),
    approved: count('approved'),
    declined: rows.filter((r) => r.status === 3).length,
    processing: count('processing'),
    available: count('available'),
  };
}

/** État Seerr d'un titre ou d'une saison (`MediaStatus`). */
function mediaState(status: unknown): SeerrMediaState {
  switch (status) {
    case 5:
      return 'available';
    case 4:
      return 'partial';
    case 2:
    case 3:
      return 'requested';
    default:
      return 'none';
  }
}

/** Demandes en cours (ni refusées, ni en 4K) d'un titre. */
function activeRequests(mediaInfo: Record<string, unknown>) {
  return asRows(mediaInfo.requests).filter((r) => r.status !== 3 && r.is4k !== true);
}

export function stateOf(
  type: 'movie' | 'tv',
  details: unknown,
): Pick<SeerrRequestInfo, 'state' | 'seasons'> {
  const mediaInfo = asRow(asRow(details).mediaInfo);
  const requests = activeRequests(mediaInfo);
  let state = mediaState(mediaInfo.status);
  if (type === 'movie') {
    if (state === 'none' && requests.length > 0) state = 'requested';
    return { state, seasons: [] };
  }
  const requested = new Set(
    requests.flatMap((r) => asRows(r.seasons).flatMap((s) => num(s.seasonNumber) ?? [])),
  );
  const known = asRows(mediaInfo.seasons);
  const seasons = asRows(asRow(details).seasons).flatMap((season) => {
    const number = num(season.seasonNumber);
    if (number === null || number <= 0) return [];
    let seasonState = mediaState(known.find((s) => s.seasonNumber === number)?.status);
    if (seasonState === 'none' && requested.has(number)) seasonState = 'requested';
    return [{ number, episodeCount: num(season.episodeCount) ?? 0, state: seasonState }];
  });
  if (state === 'none' && seasons.length > 0 && seasons.every((s) => s.state !== 'none')) {
    state = 'requested';
  }
  return { state, seasons };
}

/** Permissions Seerr qui permettent de choisir les options : admin, gérer les demandes, demandes avancées. */
const ADVANCED_PERMISSIONS = 2 | 16 | 8192;

/** Seerr retiendra-t-il les options choisies ? Sans lien : clé d'API (administrateur). */
function isAdvanced(user: SeerrUser | null): boolean {
  return user === null || (user.permissions & ADVANCED_PERMISSIONS) !== 0;
}

/** Serveurs Radarr/Sonarr de Seerr (hors 4K), celui par défaut en premier ; `null` sans serveur. */
async function requestOptions(
  client: SeerrClient,
  type: 'movie' | 'tv',
  advanced: boolean,
): Promise<SeerrRequestOptions | null> {
  const kind = type === 'movie' ? 'radarr' : 'sonarr';
  const listed = asRows(await client.optional(client.get(`/service/${kind}`), []));
  const standard = listed
    .filter((server) => server.is4k !== true && num(server.id) !== null)
    .sort((a, b) => Number(b.isDefault === true) - Number(a.isDefault === true));
  const ids = (value: unknown) => (Array.isArray(value) ? value.flatMap((v) => num(v) ?? []) : []);
  const servers = await Promise.all(
    standard.map(async (server): Promise<SeerrRequestServer> => {
      const id = num(server.id) ?? 0;
      const detail = asRow(await client.optional(client.get(`/service/${kind}/${id}`), {}));
      return {
        id,
        name: textOf(server.name) ?? `${kind} ${String(id)}`,
        isDefault: server.isDefault === true,
        profiles: asRows(detail.profiles).flatMap((p) => {
          const profile = num(p.id);
          return profile === null ? [] : [{ id: profile, name: textOf(p.name) ?? String(profile) }];
        }),
        rootFolders: asRows(detail.rootFolders).flatMap((f) => textOf(f.path) ?? []),
        tags: asRows(detail.tags).flatMap((tag) => {
          const tagId = num(tag.id);
          return tagId === null ? [] : [{ id: tagId, label: textOf(tag.label) ?? String(tagId) }];
        }),
        profileId: num(server.activeProfileId),
        rootFolder: textOf(server.activeDirectory) ?? null,
        tagIds: ids(server.activeTags),
      };
    }),
  );
  const [first, ...rest] = servers;
  return first === undefined ? null : { advanced, servers: [first, ...rest] };
}

/**
 * Utilisateur lié relu seul : des droits changés dans Seerr (« Demandes
 * avancées ») valent aussitôt, sans attendre la fin de la lecture partagée de
 * la liste (#323). Lecture impossible : celui de la liste.
 */
async function freshSeerrUser(client: SeerrClient, user: SeerrUser): Promise<SeerrUser> {
  const row = await client.optional(client.get(`/user/${String(user.id)}`), null);
  return (row === null ? null : toSeerrUser(asRow(row))) ?? user;
}

export async function requestInfo(
  app: FastifyInstance,
  account: Account,
  type: 'movie' | 'tv',
  id: number,
): Promise<SeerrRequestInfo> {
  const client = seerr(app);
  const [details, list] = await Promise.all([client.get(`/${type}/${id}`), seerrUsers(app)]);
  const linked = linkedSeerrUser(account, list).user;
  const user = linked === null ? null : await freshSeerrUser(client, linked);
  const options = requestOptions(client, type, isAdvanced(user));
  let quota: SeerrRequestInfo['quota'] = null;
  if (user !== null) {
    const quotas = await client.optional(client.get(`/user/${user.id}/quota`), null);
    const own = asRow(asRow(quotas)[type]);
    const limit = num(own.limit) ?? 0;
    if (limit > 0) {
      quota = {
        limit,
        remaining: Math.max(0, num(own.remaining) ?? limit - (num(own.used) ?? 0)),
        days: num(own.days) ?? 0,
        restricted: own.restricted === true,
      };
    }
  }
  return {
    ...stateOf(type, details),
    requester: user === null ? null : { id: user.id, name: user.name },
    quota,
    options: await options,
  };
}

/** Refus de Seerr traduit ; toute autre erreur est relancée telle quelle. */
function requestError(error: unknown): unknown {
  if (!isUpstreamError(error) || error.kind !== 'http') return error;
  const { status, message } = error.info;
  if (status === 403 && /quota/i.test(message ?? '')) {
    return new ApiError(403, 'SEERR_QUOTA_EXCEEDED', {
      service: 'seerr',
      message: 'decouverte.request.error.quota',
    });
  }
  if (status === 403) {
    return new ApiError(403, 'SEERR_REQUEST_FORBIDDEN', {
      service: 'seerr',
      message: 'decouverte.request.error.forbidden',
    });
  }
  if (status === 409) return alreadyRequested();
  return error;
}

function alreadyRequested(): ApiError {
  return new ApiError(409, 'SEERR_ALREADY_REQUESTED', {
    service: 'seerr',
    message: 'decouverte.request.error.already',
  });
}

export async function createRequest(
  app: FastifyInstance,
  account: Account,
  body: SeerrNewRequest,
): Promise<{ status: 'pending' | 'approved' }> {
  const seasons = body.type === 'tv' ? [...new Set(body.seasons ?? [])] : [];
  if (body.type === 'tv' && seasons.length === 0) {
    throw new ApiError(400, 'VALIDATION', { message: 'decouverte.request.error.no_season' });
  }
  const { user } = linkedSeerrUser(account, await seerrUsers(app));
  let response;
  try {
    response = await seerr(app).http.request({
      method: 'POST',
      path: '/api/v1/request',
      json: {
        mediaType: body.type,
        mediaId: body.id,
        ...(body.type === 'tv' ? { seasons } : {}),
        // Options choisies : retenues par Seerr si l'utilisateur a les demandes avancées.
        ...(body.serverId === undefined ? {} : { serverId: body.serverId }),
        ...(body.profileId === undefined ? {} : { profileId: body.profileId }),
        ...(body.rootFolder === undefined ? {} : { rootFolder: body.rootFolder }),
        ...(body.tags === undefined ? {} : { tags: body.tags }),
      },
      headers: user === null ? {} : { 'X-API-User': String(user.id) },
    });
  } catch (error) {
    throw requestError(error);
  }
  // 202 : rien à demander (saisons déjà demandées ou disponibles).
  if (response.status === 202) throw alreadyRequested();
  return { status: asRow(response.data).status === 2 ? 'approved' : 'pending' };
}
