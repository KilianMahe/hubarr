// SPDX-License-Identifier: AGPL-3.0-or-later
// Comptes Plex (lot 7).
//
// Administration (admins) :
//   GET  /api/admin/users/plex           utilisateurs Plex importables
//   POST /api/admin/users/plex/import    import (création, liaison, mise à jour)
//   GET  /api/admin/users/plex/settings  réglage de la connexion avec Plex
//   POST /api/admin/users/plex/settings
//   POST /api/admin/settings/plex/pin      configuration du service Plex (lot 7.4) :
//   POST /api/admin/settings/plex/servers  PIN plex.tv, puis serveurs possédés
//
// Configuration du service : le jeton du compte Plex de l'admin ne sert qu'à
// lire ses serveurs ; il n'est ni conservé ni renvoyé. Seuls les serveurs dont
// le compte est propriétaire sont proposés, avec leur propre jeton, que l'admin
// enregistre ensuite par le formulaire habituel du service.
//
// Connexion (publiques) :
//   POST /api/auth/plex/pin    nouveau PIN plex.tv, gardé dans la session
//   POST /api/auth/plex/check  sondage du PIN ; une fois autorisé, session ouverte
//
// À la connexion, le jeton Plex de l'utilisateur ne sert qu'à lire son compte
// et les serveurs qu'il peut joindre ; il n'est jamais conservé. Le compte
// doit avoir été importé et avoir toujours accès au serveur configuré.

import {
  plexAuthSettingsSchema,
  plexCandidatesResponseSchema,
  plexCheckRequestSchema,
  plexCheckResponseSchema,
  plexImportRequestSchema,
  plexImportResponseSchema,
  plexPinResponseSchema,
  plexServersResponseSchema,
  LOGIN_THROTTLE,
} from '@hubarr/shared';
import { eq } from 'drizzle-orm';
import type { FastifyPluginAsync, FastifyReply } from 'fastify';
import { users } from '../../db/schema';
import { ApiError } from '../../http/errors';
import type { ZodTypeProvider } from '../../http/zod';
import {
  account,
  createPin,
  ownedServers,
  pinToken,
  plexAuthUrl,
  reachableServers,
} from '../../integrations/plex-tv/client';
import { guardAdminModule } from '../../plugins/access';
import { auditActor, auditSkip } from '../../plugins/audit';
import { SlidingWindowLimiter } from '../auth/login-throttle';
import { AvatarStore } from '../profile/avatars';
import { loadAuthUser } from '../users/users';
import {
  findUserByPlexId,
  importPlexUsers,
  isPlexLoginEnabled,
  listPlexCandidates,
  plexTvDeps,
  plexUnreachable,
  readPlexAuthSettings,
  savePlexAuthSettings,
  serverMachineId,
  syncPlexAvatar,
} from './plex-auth';

export interface PlexAuthRoutesOptions {
  avatarsDir: string;
  now?: () => number;
}

/** PIN créés par adresse IP (chacun interroge plex.tv). */
const PIN_LIMIT = 20;
/** Sondages par adresse IP et par minute (le front sonde toutes les 2 s). */
const CHECK_LIMIT = 60;

function throttled(reply: FastifyReply, wait: number): ApiError {
  const retryAfter = Math.ceil(wait / 1000);
  void reply.header('retry-after', String(retryAfter));
  return new ApiError(429, 'LOGIN_THROTTLED', { details: { retryAfter } });
}

export const plexAuthRoutes: FastifyPluginAsync<PlexAuthRoutesOptions> = async (
  instance,
  options,
) => {
  const now = options.now ?? Date.now;
  const avatars = new AvatarStore(options.avatarsDir);

  // ── Administration ────────────────────────────────────────────────────────
  await instance.register(async (scope) => {
    const app = scope.withTypeProvider<ZodTypeProvider>();
    guardAdminModule(app);

    app.get(
      '/api/admin/users/plex',
      { schema: { response: { 200: plexCandidatesResponseSchema } } },
      async () => ({ users: await listPlexCandidates(instance) }),
    );

    app.post(
      '/api/admin/users/plex/import',
      {
        config: { audit: { action: 'user.import_plex' } },
        schema: { body: plexImportRequestSchema, response: { 200: plexImportResponseSchema } },
      },
      async (request) => importPlexUsers(instance, avatars, request.body),
    );

    app.get(
      '/api/admin/users/plex/settings',
      { schema: { response: { 200: plexAuthSettingsSchema } } },
      async () => readPlexAuthSettings(instance.db),
    );

    app.post(
      '/api/admin/users/plex/settings',
      {
        config: { audit: { action: 'settings.update' } },
        schema: { body: plexAuthSettingsSchema, response: { 200: plexAuthSettingsSchema } },
      },
      async (request) => {
        savePlexAuthSettings(instance.db, request.body);
        return readPlexAuthSettings(instance.db);
      },
    );

    app.post(
      '/api/admin/settings/plex/pin',
      { config: { audit: false }, schema: { response: { 200: plexPinResponseSchema } } },
      async (request, reply) => {
        const deps = plexTvDeps(instance);
        let pin;
        try {
          pin = await createPin(deps, now());
        } catch (error) {
          throw plexUnreachable(error);
        }
        const session = instance.sessions.ensure(request, reply);
        session.data.plexSetupPin = { id: pin.id, expiresAt: pin.expiresAt };
        instance.sessions.save(session);
        return {
          authUrl: plexAuthUrl(deps.clientId, pin.code),
          expiresAt: new Date(pin.expiresAt).toISOString(),
        };
      },
    );

    app.post(
      '/api/admin/settings/plex/servers',
      { config: { audit: false }, schema: { response: { 200: plexServersResponseSchema } } },
      async (request) => {
        const session = request.session;
        const pin = session?.data.plexSetupPin;
        if (session === null || pin === undefined || pin.expiresAt <= now()) {
          if (session !== null && pin !== undefined) {
            delete session.data.plexSetupPin;
            instance.sessions.save(session);
          }
          throw new ApiError(400, 'PLEX_PIN_EXPIRED');
        }
        const deps = plexTvDeps(instance);
        let token: string | null;
        try {
          token = await pinToken(deps, pin.id);
        } catch (error) {
          throw plexUnreachable(error);
        }
        if (token === null) return { status: 'pending' as const };
        // Le PIN ne sert qu'une fois ; le jeton du compte est oublié après la lecture.
        delete session.data.plexSetupPin;
        instance.sessions.save(session);
        try {
          return { status: 'done' as const, ...(await ownedServers(deps, token)) };
        } catch (error) {
          throw plexUnreachable(error);
        }
      },
    );
  });

  // ── Connexion ─────────────────────────────────────────────────────────────
  const app = instance.withTypeProvider<ZodTypeProvider>();
  const pins = new SlidingWindowLimiter(PIN_LIMIT, LOGIN_THROTTLE.windowMs, now);
  const checks = new SlidingWindowLimiter(CHECK_LIMIT, 60_000, now);

  const assertEnabled = () => {
    if (!isPlexLoginEnabled(instance.db)) throw new ApiError(403, 'PLEX_LOGIN_DISABLED');
  };

  app.post(
    '/api/auth/plex/pin',
    { config: { access: 'public' }, schema: { response: { 200: plexPinResponseSchema } } },
    async (request, reply) => {
      assertEnabled();
      const wait = pins.retryAfter(request.ip);
      if (wait > 0) throw throttled(reply, wait);
      pins.consume(request.ip);
      const deps = plexTvDeps(instance);
      let pin;
      try {
        pin = await createPin(deps, now());
      } catch (error) {
        throw plexUnreachable(error);
      }
      const session = instance.sessions.ensure(request, reply);
      session.data.plexPin = { id: pin.id, expiresAt: pin.expiresAt };
      instance.sessions.save(session);
      return {
        authUrl: plexAuthUrl(deps.clientId, pin.code),
        expiresAt: new Date(pin.expiresAt).toISOString(),
      };
    },
  );

  app.post(
    '/api/auth/plex/check',
    {
      config: { access: 'public', audit: { action: 'auth.plex_login' } },
      schema: { body: plexCheckRequestSchema, response: { 200: plexCheckResponseSchema } },
    },
    async (request, reply) => {
      assertEnabled();
      const wait = checks.retryAfter(request.ip);
      if (wait > 0) throw throttled(reply, wait);
      checks.consume(request.ip);

      const session = request.session;
      const pin = session?.data.plexPin;
      if (session === null || pin === undefined || pin.expiresAt <= now()) {
        if (session !== null && pin !== undefined) {
          delete session.data.plexPin;
          instance.sessions.save(session);
        }
        throw new ApiError(400, 'PLEX_PIN_EXPIRED');
      }
      const deps = plexTvDeps(instance);
      let token: string | null;
      try {
        token = await pinToken(deps, pin.id);
      } catch (error) {
        throw plexUnreachable(error);
      }
      if (token === null) {
        auditSkip(request);
        return { status: 'pending' as const };
      }

      // Le PIN ne sert qu'une fois, quel que soit le résultat.
      delete session.data.plexPin;
      instance.sessions.save(session);

      let plexAccount;
      try {
        plexAccount = await account(deps, token);
      } catch (error) {
        throw plexUnreachable(error);
      }
      const row = findUserByPlexId(instance.db, plexAccount.id);
      if (row === undefined) throw new ApiError(403, 'PLEX_ACCOUNT_UNKNOWN');
      const machineId = await serverMachineId(instance);
      let servers: string[];
      try {
        servers = await reachableServers(deps, token);
      } catch (error) {
        throw plexUnreachable(error);
      }
      if (!servers.includes(machineId)) throw new ApiError(403, 'PLEX_NO_ACCESS');

      const [updated] = instance.db
        .update(users)
        .set({ lastLoginAt: new Date(now()), plexUsername: plexAccount.username })
        .where(eq(users.id, row.id))
        .returning()
        .all();
      const current = updated ?? row;
      await syncPlexAvatar(instance, avatars, current, plexAccount.thumb).catch(() => undefined);
      const started = instance.sessions.start(request, reply, {
        userId: row.id,
        persistent: request.body.remember,
      });
      const fresh = instance.db.select().from(users).where(eq(users.id, row.id)).get() ?? current;
      const authUser = loadAuthUser(instance.db, fresh);
      auditActor(request, authUser);
      return {
        status: 'done' as const,
        user: authUser,
        csrfToken: started.data.csrfToken,
      };
    },
  );
};
