// SPDX-License-Identifier: AGPL-3.0-or-later
// Comptes Emby et Jellyfin (lot 29) : réglage de la connexion, identité de
// Hubarr auprès du serveur, utilisateurs importables, import et recherche du
// compte qui se connecte.
//
// Le lien d'un compte de Hubarr à un utilisateur du serveur est le champ du
// suivi de lecture (`embyUserId`, `jellyfinUserId`, lot 8.2) : un compte relié
// par l'admin peut donc se connecter comme un compte importé.
//
// Les utilisateurs importables sont les comptes actifs du serveur (`/Users`,
// clé d'API du service), toujours relus côté serveur : l'import ne fait
// confiance qu'aux identifiants envoyés par le navigateur.
// Import d'un utilisateur :
// - déjà lié : nom affiché mis à jour, droits inchangés ;
// - sinon : compte créé sans mot de passe local (connexion avec le serveur
//   seulement), adresse réservée `<service>-<id>@<service>.invalid`, avec le
//   rôle et les droits choisis.

import { randomUUID } from 'node:crypto';
import {
  mediaAuthSettingsSchema,
  type MediaAuthService,
  type MediaAuthSettings,
  type MediaCandidate,
  type MediaImportResponse,
  type UserPermissions,
  type UserRole,
} from '@hubarr/shared';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import type { Db, DbExecutor } from '../../db/client';
import { users } from '../../db/schema';
import { ApiError } from '../../http/errors';
import { EmbyProgressClient, type EmbyUser } from '../../integrations/activity/emby-progress';
import { MediaAuthClient } from '../../integrations/activity/media-auth';
import { httpFor } from '../activity/routes';
import { isServiceConfigured } from '../services/config';
import { SETTING_KEYS, getSetting, setSetting } from '../settings/settings';
import { findUserByEmail, saveUserPermissions, type UserRow } from '../users/users';

export const DEFAULT_MEDIA_AUTH_SETTINGS: MediaAuthSettings = { loginEnabled: false };

const SETTING_OF = {
  emby: SETTING_KEYS.embyAuth,
  jellyfin: SETTING_KEYS.jellyfinAuth,
} as const;

/** Colonne du lien entre un compte de Hubarr et un utilisateur du serveur. */
export const LINK_COLUMN = { emby: users.embyUserId, jellyfin: users.jellyfinUserId } as const;

export function readMediaAuthSettings(
  db: DbExecutor,
  service: MediaAuthService,
): MediaAuthSettings {
  const parsed = mediaAuthSettingsSchema.safeParse(getSetting(db, SETTING_OF[service]));
  return parsed.success ? parsed.data : { ...DEFAULT_MEDIA_AUTH_SETTINGS };
}

export function saveMediaAuthSettings(
  db: DbExecutor,
  service: MediaAuthService,
  settings: MediaAuthSettings,
): void {
  setSetting(db, SETTING_OF[service], settings);
}

/** Bouton « Se connecter avec Emby / Jellyfin » : connexion activée et service configuré. */
export function isMediaLoginEnabled(db: Db, service: MediaAuthService): boolean {
  return readMediaAuthSettings(db, service).loginEnabled && isServiceConfigured(db, service);
}

/** Identifiant d'appareil de Hubarr auprès d'Emby et de Jellyfin, tiré au premier usage. */
export function mediaDeviceId(db: DbExecutor): string {
  const stored = getSetting(db, SETTING_KEYS.mediaDeviceId);
  if (typeof stored === 'string' && stored !== '') return stored;
  const id = `hubarr-${randomUUID()}`;
  setSetting(db, SETTING_KEYS.mediaDeviceId, id);
  return id;
}

/** Client d'authentification du service ; lève s'il n'est pas configuré. */
export function mediaAuthClient(
  app: FastifyInstance,
  service: MediaAuthService,
  version: string,
): MediaAuthClient {
  const http = httpFor(app, service);
  if (http === null) throw new ApiError(409, 'SERVICE_NOT_CONFIGURED', { service });
  return new MediaAuthClient(http, service, { deviceId: mediaDeviceId(app.db), version });
}

/**
 * Compte que la connexion par Emby/Jellyfin peut ouvrir (#243) : jamais un
 * compte protégé par un mot de passe local ; un admin seulement si le serveur
 * média est son unique moyen de connexion (compte admin importé de ce
 * serveur), pas s'il se connecte aussi avec Plex ou OpenID Connect. Un lien
 * posé pour le suivi de lecture n'ouvre ainsi pas un compte mieux protégé.
 */
export function canSignInWithMediaServer(user: UserRow): boolean {
  if (user.passwordHash !== '') return false;
  if (user.role !== 'admin') return true;
  return user.plexId === null && user.oidcSubject === null;
}

/** Comptes de Hubarr liés à un utilisateur du serveur. */
export function findUsersByMediaId(db: Db, service: MediaAuthService, mediaId: string): UserRow[] {
  return db.select().from(users).where(eq(LINK_COLUMN[service], mediaId.toLowerCase())).all();
}

/** Adresse réservée d'un compte importé (les serveurs média n'ont pas d'adresse). */
export function importedMediaEmail(service: MediaAuthService, id: string): string {
  return `${service}-${id.toLowerCase()}@${service}.invalid`;
}

/** Utilisateurs actifs du serveur, lus avec la clé d'API. */
async function importable(app: FastifyInstance, service: MediaAuthService): Promise<EmbyUser[]> {
  if (!isServiceConfigured(app.db, service)) {
    throw new ApiError(409, 'SERVICE_NOT_CONFIGURED', { service });
  }
  // Seul `/Users` sert ici : il a la même forme et le même chemin chez Emby et Jellyfin.
  const list = await new EmbyProgressClient(httpFor(app, service), service).users();
  if (list === null) throw new ApiError(502, 'SERVICE_UNREACHABLE', { service });
  return list;
}

function candidateOf(db: Db, service: MediaAuthService, user: EmbyUser): MediaCandidate {
  const [linked] = findUsersByMediaId(db, service, user.id);
  return {
    id: user.id,
    name: user.name,
    admin: user.admin,
    state: linked === undefined ? 'new' : 'imported',
    accountId: linked?.id ?? null,
  };
}

export async function listMediaCandidates(
  app: FastifyInstance,
  service: MediaAuthService,
): Promise<MediaCandidate[]> {
  return (await importable(app, service)).map((user) => candidateOf(app.db, service, user));
}

export async function importMediaUsers(
  app: FastifyInstance,
  service: MediaAuthService,
  request: { userIds: string[]; role: UserRole; permissions: UserPermissions },
): Promise<MediaImportResponse> {
  const wanted = new Set(request.userIds.map((id) => id.toLowerCase()));
  const selected = (await importable(app, service)).filter((user) => wanted.has(user.id));
  const result: MediaImportResponse = { created: 0, updated: 0 };
  for (const user of selected) {
    const linked = findUsersByMediaId(app.db, service, user.id);
    if (linked.length > 0) {
      for (const row of linked) {
        app.db.update(users).set({ displayName: user.name }).where(eq(users.id, row.id)).run();
      }
      result.updated += 1;
      continue;
    }
    const email = importedMediaEmail(service, user.id);
    // Adresse réservée déjà prise (compte importé puis délié) : utilisateur ignoré.
    if (findUserByEmail(app.db, email) !== undefined) continue;
    app.db.transaction((tx) => {
      const [created] = tx
        .insert(users)
        .values({
          email,
          passwordHash: '',
          role: request.role,
          displayName: user.name,
          ...(service === 'emby' ? { embyUserId: user.id } : { jellyfinUserId: user.id }),
        })
        .returning()
        .all();
      if (created !== undefined && request.role !== 'admin')
        saveUserPermissions(tx, created.id, request.permissions);
    });
    result.created += 1;
  }
  return result;
}
