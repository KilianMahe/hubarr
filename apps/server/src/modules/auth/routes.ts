// SPDX-License-Identifier: AGPL-3.0-or-later
// Connexion et déconnexion (`SecurityController` + `form_login` d'origine, P0.6).
//   GET  /api/auth/csrf    jeton CSRF (crée une session anonyme au besoin)
//   POST /api/auth/login   e-mail + mot de passe → session régénérée
//   POST /api/auth/logout  supprime la session (route source `GET /logout`)

import {
  csrfTokenResponseSchema,
  loginRequestSchema,
  loginResponseSchema,
  logoutRequestSchema,
} from '@hubarr/shared';
import { eq } from 'drizzle-orm';
import type { FastifyPluginAsync } from 'fastify';
import { users } from '../../db/schema';
import { ApiError } from '../../http/errors';
import type { ZodTypeProvider } from '../../http/zod';
import { auditActor } from '../../plugins/audit';
import { deleteDeviceByEndpoint } from '../notifications/web-push';
import { getDummyHash, verifyPassword } from '../../security/password';
import { findUserByEmail, loadAuthUser, normalizeEmail } from '../users/users';
import { LoginThrottle } from './login-throttle';

export interface AuthRoutesOptions {
  now?: () => number;
}

export const authRoutes: FastifyPluginAsync<AuthRoutesOptions> = async (instance, options) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  const now = options.now ?? Date.now;
  const throttle = new LoginThrottle(now);

  app.get(
    '/api/auth/csrf',
    { config: { access: 'public' }, schema: { response: { 200: csrfTokenResponseSchema } } },
    async (request, reply) => ({ token: app.sessions.ensure(request, reply).data.csrfToken }),
  );

  app.post(
    '/api/auth/login',
    {
      config: { access: 'public', audit: { action: 'auth.login', fields: ['email'] } },
      schema: { body: loginRequestSchema, response: { 200: loginResponseSchema } },
    },
    async (request, reply) => {
      const email = normalizeEmail(request.body.email);
      const wait = throttle.attempt(request.ip, email);
      if (wait > 0) {
        const retryAfter = Math.ceil(wait / 1000);
        void reply.header('retry-after', String(retryAfter));
        throw new ApiError(429, 'LOGIN_THROTTLED', { details: { retryAfter } });
      }

      const user = findUserByEmail(app.db, email);
      // Compte importé de Plex sans mot de passe local : même délai qu'un
      // compte inconnu, puis refus.
      const hash = user === undefined || user.passwordHash === '' ? undefined : user.passwordHash;
      const valid = await verifyPassword(hash ?? (await getDummyHash()), request.body.password);
      if (user === undefined || hash === undefined || !valid)
        throw new ApiError(401, 'INVALID_CREDENTIALS');

      throttle.succeeded(request.ip, email);
      app.db
        .update(users)
        .set({ lastLoginAt: new Date(now()) })
        .where(eq(users.id, user.id))
        .run();
      const session = app.sessions.start(request, reply, {
        userId: user.id,
        persistent: request.body.remember,
      });
      const authUser = loadAuthUser(app.db, user);
      auditActor(request, authUser);
      return { user: authUser, csrfToken: session.data.csrfToken };
    },
  );

  app.post(
    '/api/auth/logout',
    { config: { access: 'public', audit: { action: 'auth.logout' } } },
    async (request, reply) => {
      // Appareil partagé : ce navigateur ne reçoit plus les notifications du
      // compte. Corps facultatif, lu sans validation bloquante : la
      // déconnexion n'échoue jamais pour lui.
      const parsed = logoutRequestSchema.safeParse(request.body ?? {});
      const endpoint = parsed.success ? parsed.data.pushEndpoint : undefined;
      if (request.user !== null && endpoint !== undefined)
        deleteDeviceByEndpoint(app.db, request.user.id, endpoint);
      app.sessions.destroy(request, reply);
      return reply.code(204).send();
    },
  );
};
