// SPDX-License-Identifier: AGPL-3.0-or-later
// Comptes Emby et Jellyfin (lot 29), sur le modèle des comptes Plex (lot 7).
//
// Administration (admins), `<service>` = `emby` ou `jellyfin` :
//   GET  /api/admin/users/<service>/import    utilisateurs importables
//   POST /api/admin/users/<service>/import    import (création ou mise à jour)
//   GET  /api/admin/users/<service>/settings  réglage de la connexion
//   POST /api/admin/users/<service>/settings
// (`GET /api/admin/users/<service>`, liste du lien manuel, reste dans `watch-progress`.)
//
// Connexion (publiques) :
//   POST /api/auth/<service>/login                identifiant + mot de passe du serveur
//   POST /api/auth/jellyfin/quick-connect         nouveau code Quick Connect, gardé en session
//   POST /api/auth/jellyfin/quick-connect/check   sondage ; une fois approuvé, session ouverte
//
// Seul un compte lié à l'utilisateur du serveur (importé, ou relié par l'admin)
// se connecte, et seulement si `canSignInWithMediaServer` l'accepte : un lien
// posé pour le suivi de lecture ne doit pas ouvrir un compte mieux protégé que
// le compte Emby/Jellyfin (#243, `MEDIA_LOGIN_PROTECTED`). Par identifiant et mot de passe, tout refus (mot de passe,
// compte désactivé ou supprimé sur le serveur, compte non importé) donne la
// même réponse `INVALID_CREDENTIALS`, après le même appel au serveur : Hubarr
// ne dit pas si des identifiants sont valides sur le serveur média. Le jeton
// obtenu sert seulement à fermer la session ouverte sur le serveur.

import {
  LOGIN_THROTTLE,
  MEDIA_AUTH_SERVICES,
  mediaAuthSettingsSchema,
  mediaCandidatesResponseSchema,
  mediaImportRequestSchema,
  mediaImportResponseSchema,
  mediaLoginRequestSchema,
  loginResponseSchema,
  quickConnectCheckRequestSchema,
  quickConnectCheckResponseSchema,
  quickConnectStartResponseSchema,
  type MediaAuthService,
} from '@hubarr/shared';
import { eq } from 'drizzle-orm';
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import { users } from '../../db/schema';
import { ApiError } from '../../http/errors';
import type { ZodTypeProvider } from '../../http/zod';
import { UpstreamError } from '../../integrations/http';
import type { MediaAuthenticatedUser } from '../../integrations/activity/media-auth';
import { guardAdminModule } from '../../plugins/access';
import { auditActor, auditSkip } from '../../plugins/audit';
import { LoginThrottle, SlidingWindowLimiter } from '../auth/login-throttle';
import { findUserById, loadAuthUser, type UserRow } from '../users/users';
import {
  canSignInWithMediaServer,
  findUsersByMediaId,
  importMediaUsers,
  isMediaLoginEnabled,
  listMediaCandidates,
  mediaAuthClient,
  readMediaAuthSettings,
  saveMediaAuthSettings,
} from './media-auth';

export interface MediaAuthRoutesOptions {
  version: string;
  now?: () => number;
}

/** Durée de vie d'une demande Quick Connect (Jellyfin les oublie après 10 minutes). */
export const QUICK_CONNECT_TTL_MS = 10 * 60 * 1000;
/** Demandes Quick Connect créées par adresse IP (chacune interroge Jellyfin). */
const QUICK_CONNECT_LIMIT = 20;
/** Sondages par adresse IP et par minute (le front sonde toutes les 2 s). */
const CHECK_LIMIT = 60;

function throttled(reply: FastifyReply, wait: number): ApiError {
  const retryAfter = Math.ceil(wait / 1000);
  void reply.header('retry-after', String(retryAfter));
  return new ApiError(429, 'LOGIN_THROTTLED', { details: { retryAfter } });
}

/** Serveur injoignable ou réponse inattendue : erreur d'API du service. */
function upstreamFailure(service: MediaAuthService, error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (error instanceof UpstreamError && !error.unreachable) {
    return new ApiError(502, 'UPSTREAM_ERROR', {
      service,
      ...(error.info.status === undefined ? {} : { details: { status: error.info.status } }),
    });
  }
  return new ApiError(502, 'SERVICE_UNREACHABLE', { service });
}

export const mediaAuthRoutes: FastifyPluginAsync<MediaAuthRoutesOptions> = async (
  instance,
  options,
) => {
  const now = options.now ?? Date.now;

  // ── Administration ────────────────────────────────────────────────────────
  await instance.register(async (scope) => {
    const app = scope.withTypeProvider<ZodTypeProvider>();
    guardAdminModule(app);

    for (const service of MEDIA_AUTH_SERVICES) {
      app.get(
        `/api/admin/users/${service}/import`,
        { schema: { response: { 200: mediaCandidatesResponseSchema } } },
        async () => ({ users: await listMediaCandidates(instance, service) }),
      );

      app.post(
        `/api/admin/users/${service}/import`,
        {
          config: { audit: { action: `user.import_${service}` } },
          schema: { body: mediaImportRequestSchema, response: { 200: mediaImportResponseSchema } },
        },
        async (request) => importMediaUsers(instance, service, request.body),
      );

      app.get(
        `/api/admin/users/${service}/settings`,
        { schema: { response: { 200: mediaAuthSettingsSchema } } },
        async () => readMediaAuthSettings(instance.db, service),
      );

      app.post(
        `/api/admin/users/${service}/settings`,
        {
          config: { audit: { action: 'settings.update' } },
          schema: { body: mediaAuthSettingsSchema, response: { 200: mediaAuthSettingsSchema } },
        },
        async (request) => {
          saveMediaAuthSettings(instance.db, service, request.body);
          return readMediaAuthSettings(instance.db, service);
        },
      );
    }
  });

  // ── Connexion ─────────────────────────────────────────────────────────────
  const app = instance.withTypeProvider<ZodTypeProvider>();
  const throttle = new LoginThrottle(now);
  const starts = new SlidingWindowLimiter(QUICK_CONNECT_LIMIT, LOGIN_THROTTLE.windowMs, now);
  const checks = new SlidingWindowLimiter(CHECK_LIMIT, 60_000, now);

  const assertEnabled = (service: MediaAuthService) => {
    if (!isMediaLoginEnabled(instance.db, service))
      throw new ApiError(403, 'MEDIA_LOGIN_DISABLED', { service });
  };

  /** Compte de Hubarr lié à l'utilisateur authentifié ; `undefined` si aucun (ou ambigu). */
  const linkedAccount = (
    service: MediaAuthService,
    account: MediaAuthenticatedUser,
  ): UserRow | undefined => {
    if (account.disabled) return undefined;
    const rows = findUsersByMediaId(instance.db, service, account.id);
    // Utilisateur relié à plusieurs comptes par l'admin : aucun n'est choisi.
    return rows.length === 1 ? rows[0] : undefined;
  };

  /** Compte protégé autrement (mot de passe, Plex, OIDC) : connexion par ce moyen seulement. */
  const assertOpenable = (service: MediaAuthService, row: UserRow): void => {
    if (!canSignInWithMediaServer(row))
      throw new ApiError(403, 'MEDIA_LOGIN_PROTECTED', { service });
  };

  /** Session ouverte pour le compte lié. */
  const signIn = (
    request: FastifyRequest,
    reply: FastifyReply,
    row: UserRow,
    remember: boolean,
  ) => {
    instance.db
      .update(users)
      .set({ lastLoginAt: new Date(now()) })
      .where(eq(users.id, row.id))
      .run();
    const started = instance.sessions.start(request, reply, {
      userId: row.id,
      persistent: remember,
    });
    const authUser = loadAuthUser(instance.db, findUserById(instance.db, row.id) ?? row);
    auditActor(request, authUser);
    return { user: authUser, csrfToken: started.data.csrfToken };
  };

  for (const service of MEDIA_AUTH_SERVICES) {
    app.post(
      `/api/auth/${service}/login`,
      {
        config: {
          access: 'public',
          audit: { action: `auth.${service}_login`, fields: ['username'] },
        },
        schema: { body: mediaLoginRequestSchema, response: { 200: loginResponseSchema } },
      },
      async (request, reply) => {
        assertEnabled(service);
        const { username, password, remember } = request.body;
        const key = `${service}:${username.toLowerCase()}`;
        const wait = throttle.attempt(request.ip, key);
        if (wait > 0) throw throttled(reply, wait);

        const client = mediaAuthClient(instance, service, options.version);
        let account: MediaAuthenticatedUser | null;
        try {
          account = await client.authenticateByName(username, password);
        } catch (error) {
          throw upstreamFailure(service, error);
        }
        if (account !== null) await client.logout(account.accessToken);
        const row = account === null ? undefined : linkedAccount(service, account);
        if (row === undefined) throw new ApiError(401, 'INVALID_CREDENTIALS');
        assertOpenable(service, row);

        throttle.succeeded(request.ip, key);
        return signIn(request, reply, row, remember);
      },
    );
  }

  app.post(
    '/api/auth/jellyfin/quick-connect',
    {
      config: { access: 'public', audit: false },
      schema: { response: { 200: quickConnectStartResponseSchema } },
    },
    async (request, reply) => {
      assertEnabled('jellyfin');
      const wait = starts.retryAfter(request.ip);
      if (wait > 0) throw throttled(reply, wait);
      starts.consume(request.ip);
      const client = mediaAuthClient(instance, 'jellyfin', options.version);
      let started;
      try {
        started = await client.quickConnectInitiate();
      } catch (error) {
        throw upstreamFailure('jellyfin', error);
      }
      if (started === null)
        throw new ApiError(403, 'QUICK_CONNECT_DISABLED', { service: 'jellyfin' });
      const expiresAt = now() + QUICK_CONNECT_TTL_MS;
      const session = instance.sessions.ensure(request, reply);
      session.data.quickConnect = { secret: started.secret, expiresAt };
      instance.sessions.save(session);
      return { code: started.code, expiresAt: new Date(expiresAt).toISOString() };
    },
  );

  app.post(
    '/api/auth/jellyfin/quick-connect/check',
    {
      config: { access: 'public', audit: { action: 'auth.jellyfin_login' } },
      schema: {
        body: quickConnectCheckRequestSchema,
        response: { 200: quickConnectCheckResponseSchema },
      },
    },
    async (request, reply) => {
      assertEnabled('jellyfin');
      const wait = checks.retryAfter(request.ip);
      if (wait > 0) throw throttled(reply, wait);
      checks.consume(request.ip);

      const session = request.session;
      const pending = session?.data.quickConnect;
      const forget = () => {
        if (session === null || pending === undefined) return;
        delete session.data.quickConnect;
        instance.sessions.save(session);
      };
      if (session === null || pending === undefined || pending.expiresAt <= now()) {
        forget();
        throw new ApiError(400, 'QUICK_CONNECT_EXPIRED', { service: 'jellyfin' });
      }

      const client = mediaAuthClient(instance, 'jellyfin', options.version);
      let account: MediaAuthenticatedUser | null;
      try {
        const approved = await client.quickConnectApproved(pending.secret);
        if (approved === false) {
          auditSkip(request);
          return { status: 'pending' as const };
        }
        // La demande ne sert qu'une fois, quel que soit le résultat.
        forget();
        account =
          approved === null ? null : await client.authenticateWithQuickConnect(pending.secret);
      } catch (error) {
        throw upstreamFailure('jellyfin', error);
      }
      if (account === null)
        throw new ApiError(400, 'QUICK_CONNECT_EXPIRED', { service: 'jellyfin' });
      await client.logout(account.accessToken);
      const row = linkedAccount('jellyfin', account);
      if (row === undefined)
        throw new ApiError(403, 'MEDIA_ACCOUNT_UNKNOWN', { service: 'jellyfin' });
      assertOpenable('jellyfin', row);
      return { status: 'done' as const, ...signIn(request, reply, row, request.body.remember) };
    },
  );
};
