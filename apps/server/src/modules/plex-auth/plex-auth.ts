// SPDX-License-Identifier: AGPL-3.0-or-later
// Comptes Plex (lot 7) : réglage de la connexion avec Plex, identifiant client
// auprès de plex.tv, utilisateurs importables et import.
//
// Les utilisateurs importables sont le propriétaire du serveur Plex configuré
// et ceux avec qui il le partage (`/api/users`, filtré sur le
// `machineIdentifier` du serveur), lus avec le jeton du service Plex. La liste
// est toujours relue côté serveur : l'import ne fait confiance qu'aux
// identifiants envoyés par le navigateur.
//
// Import d'un utilisateur, selon le compte de Hubarr qui lui correspond :
// - lié par l'identifiant Plex : nom affiché, nom Plex et avatar mis à jour,
//   droits inchangés ;
// - même adresse qu'un compte local : le compte est lié, droits inchangés ;
// - aucun : compte créé sans mot de passe local (connexion avec Plex
//   seulement), avec le rôle et les droits choisis. Un utilisateur Plex sans
//   adresse (utilisateur géré de Plex Home) reçoit `plex-<id>@plex.invalid`.
// L'avatar Plex ne remplace jamais un avatar choisi dans le profil.

import { randomUUID } from 'node:crypto';
import {
  plexAuthSettingsSchema,
  type PlexAuthSettings,
  type PlexCandidate,
  type PlexImportResponse,
  type UserPermissions,
  type UserRole,
} from '@hubarr/shared';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import type { Db, DbExecutor } from '../../db/client';
import { users } from '../../db/schema';
import { ApiError } from '../../http/errors';
import { PlexClient } from '../../integrations/activity/plex';
import {
  PlexTvError,
  account,
  fetchAvatar,
  sharedUsers,
  type PlexAccount,
  type PlexTvDeps,
} from '../../integrations/plex-tv/client';
import { httpFor } from '../activity/routes';
import { isServiceConfigured, readServiceConfig } from '../services/config';
import { SETTING_KEYS, getSetting, setSetting } from '../settings/settings';
import { detectAvatarType, type AvatarStore } from '../profile/avatars';
import { findUserByEmail, normalizeEmail, saveUserPermissions, type UserRow } from '../users/users';

export const DEFAULT_PLEX_AUTH_SETTINGS: PlexAuthSettings = { loginEnabled: false };

export function readPlexAuthSettings(db: DbExecutor): PlexAuthSettings {
  const parsed = plexAuthSettingsSchema.safeParse(getSetting(db, SETTING_KEYS.plexAuth));
  return parsed.success ? parsed.data : { ...DEFAULT_PLEX_AUTH_SETTINGS };
}

export function savePlexAuthSettings(db: DbExecutor, settings: PlexAuthSettings): void {
  setSetting(db, SETTING_KEYS.plexAuth, settings);
}

/** Bouton « Se connecter avec Plex » : connexion activée et Plex configuré. */
export function isPlexLoginEnabled(db: Db): boolean {
  return readPlexAuthSettings(db).loginEnabled && isServiceConfigured(db, 'plex');
}

/** Identifiant client de Hubarr auprès de plex.tv, tiré au premier usage. */
export function plexClientId(db: DbExecutor): string {
  const stored = getSetting(db, SETTING_KEYS.plexClientId);
  if (typeof stored === 'string' && stored !== '') return stored;
  const id = randomUUID();
  setSetting(db, SETTING_KEYS.plexClientId, id);
  return id;
}

export function plexTvDeps(app: FastifyInstance): PlexTvDeps {
  return { clientId: plexClientId(app.db), dispatcher: app.upstream.dispatcher };
}

/** plex.tv ou le serveur Plex injoignable : erreur d'API du service Plex. */
export function plexUnreachable(error?: unknown): ApiError {
  if (error instanceof PlexTvError && error.status === 401) {
    return new ApiError(502, 'UPSTREAM_ERROR', { service: 'plex', details: { status: 401 } });
  }
  return new ApiError(502, 'SERVICE_UNREACHABLE', { service: 'plex' });
}

/** `machineIdentifier` du serveur Plex configuré ; lève s'il ne répond pas. */
export async function serverMachineId(app: FastifyInstance): Promise<string> {
  if (!isServiceConfigured(app.db, 'plex')) {
    throw new ApiError(409, 'SERVICE_NOT_CONFIGURED', { service: 'plex' });
  }
  const id = await new PlexClient(httpFor(app, 'plex')).machineIdentifier();
  if (id === null) throw plexUnreachable();
  return id;
}

export function findUserByPlexId(db: Db, plexId: string): UserRow | undefined {
  return db.select().from(users).where(eq(users.plexId, plexId)).get();
}

interface Importable extends PlexAccount {
  owner: boolean;
}

/** Propriétaire et utilisateurs ayant accès au serveur configuré, lus sur plex.tv. */
async function importable(app: FastifyInstance): Promise<Importable[]> {
  const machineId = await serverMachineId(app);
  const token = readServiceConfig(app.db, 'plex').apiKey;
  const deps = plexTvDeps(app);
  try {
    const [owner, shared] = await Promise.all([account(deps, token), sharedUsers(deps, token)]);
    const list: Importable[] = [{ ...owner, owner: true }];
    for (const user of shared) {
      if (user.id === owner.id || !user.servers.includes(machineId)) continue;
      const { servers: _servers, ...rest } = user;
      list.push({ ...rest, owner: false });
    }
    return list;
  } catch (error) {
    throw plexUnreachable(error);
  }
}

function candidateOf(db: Db, user: Importable): PlexCandidate {
  const linked = findUserByPlexId(db, user.id);
  const sameEmail =
    linked === undefined && user.email !== null ? findUserByEmail(db, user.email) : undefined;
  // Un compte local déjà lié à un autre compte Plex n'est pas proposé à la liaison.
  const linkable = sameEmail?.plexId === null ? sameEmail : undefined;
  return {
    plexId: user.id,
    username: user.username,
    title: user.title,
    email: user.email,
    owner: user.owner,
    state: linked !== undefined ? 'imported' : linkable !== undefined ? 'linkable' : 'new',
    accountId: linked?.id ?? linkable?.id ?? null,
  };
}

export async function listPlexCandidates(app: FastifyInstance): Promise<PlexCandidate[]> {
  return (await importable(app)).map((user) => candidateOf(app.db, user));
}

/** Adresse d'un compte importé : celle de Plex, ou une adresse réservée. */
export function importedEmail(user: PlexAccount): string {
  return user.email === null ? `plex-${user.id}@plex.invalid` : normalizeEmail(user.email);
}

/**
 * Remplace l'avatar d'un compte par celui de Plex, sauf si l'avatar actuel a
 * été choisi dans le profil ou vient déjà de cette image. Sans effet en cas
 * d'échec du téléchargement.
 */
export async function syncPlexAvatar(
  app: FastifyInstance,
  avatars: AvatarStore,
  row: UserRow,
  thumb: string | null,
): Promise<void> {
  if (thumb === null) return;
  if (row.avatarFile !== null && (row.plexThumb === null || row.plexThumb === thumb)) return;
  const data = await fetchAvatar(plexTvDeps(app), thumb);
  const type = data === null ? null : detectAvatarType(data);
  if (data === null || type === null) return;
  const filename = await avatars.save(row.id, data, type);
  app.db
    .update(users)
    .set({ avatarFile: filename, plexThumb: thumb })
    .where(eq(users.id, row.id))
    .run();
  if (row.avatarFile !== null) await avatars.remove(row.avatarFile);
}

export async function importPlexUsers(
  app: FastifyInstance,
  avatars: AvatarStore,
  request: { plexIds: string[]; role: UserRole; permissions: UserPermissions },
): Promise<PlexImportResponse> {
  const wanted = new Set(request.plexIds);
  const selected = (await importable(app)).filter((user) => wanted.has(user.id));
  const result: PlexImportResponse = { created: 0, updated: 0, linked: 0 };
  for (const user of selected) {
    const candidate = candidateOf(app.db, user);
    const identity = { plexId: user.id, plexUsername: user.username };
    let row: UserRow | undefined;
    if (candidate.state === 'imported' && candidate.accountId !== null) {
      [row] = app.db
        .update(users)
        .set({ ...identity, displayName: user.title })
        .where(eq(users.id, candidate.accountId))
        .returning()
        .all();
      result.updated += 1;
    } else if (candidate.state === 'linkable' && candidate.accountId !== null) {
      [row] = app.db
        .update(users)
        .set(identity)
        .where(eq(users.id, candidate.accountId))
        .returning()
        .all();
      result.linked += 1;
    } else {
      // Adresse réservée déjà prise (compte importé puis délié) : utilisateur ignoré.
      if (findUserByEmail(app.db, importedEmail(user)) !== undefined) continue;
      row = app.db.transaction((tx) => {
        const [created] = tx
          .insert(users)
          .values({
            ...identity,
            email: importedEmail(user),
            passwordHash: '',
            role: request.role,
            displayName: user.title,
          })
          .returning()
          .all();
        if (created !== undefined && request.role !== 'admin')
          saveUserPermissions(tx, created.id, request.permissions);
        return created;
      });
      result.created += 1;
    }
    if (row !== undefined) await syncPlexAvatar(app, avatars, row, user.thumb);
  }
  return result;
}
