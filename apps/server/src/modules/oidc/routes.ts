// SPDX-License-Identifier: AGPL-3.0-or-later
// Authentification unique OpenID Connect (lot 40), sur le modèle de la
// connexion avec Plex (lot 7).
//
// Connexion (publiques) :
//   POST /api/auth/oidc/start     transaction (state, nonce, PKCE) gardée en session,
//                                 page d'autorisation du fournisseur
//   GET  /api/auth/oidc/callback  retour du fournisseur : code et state gardés en
//                                 session, puis retour à l'écran de connexion (`login?oidc=1`)
//   POST /api/auth/oidc/complete  échange du code, ID token vérifié, session ouverte
//                                 (journalisée comme les autres connexions)
//
// Liaison depuis le profil (comptes connectés, #237) :
//   GET  /api/profil/oidc                 fournisseur proposé, compte relié ou non
//   POST /api/profil/oidc/link/start      même transaction, marquée du compte à relier ;
//                                         le retour renvoie vers le profil (`profil?oidc=link`)
//   POST /api/profil/oidc/link/complete   identité vérifiée reliée au compte connecté
// Un compte admin ou avec mot de passe n'est jamais relié d'office par son
// adresse : la connexion répond `OIDC_LINK_REQUIRED`.
//
// Le retour ne fait qu'enregistrer : l'échange passe par une requête POST du
// front, avec le jeton CSRF de la session, comme le sondage du PIN Plex.
//
// Administration (admins) :
//   GET|POST /api/admin/users/oidc/settings              réglage (secret jamais renvoyé)
//   GET      /api/admin/users/oidc/requests              demandes en attente
//   POST     /api/admin/users/oidc/requests/:id/approve  validation (rôle et droits)
//   POST     /api/admin/users/oidc/requests/:id/refuse   refus
//
// URL de retour : l'adresse publique des notifications si elle est réglée,
// sinon l'origine de la requête (proxy de confiance compris) suivie du
// préfixe de chemin (`HUBARR_BASE_PATH` ou `X-Forwarded-Prefix`).

import {
  LOGIN_THROTTLE,
  arrOkSchema,
  managedUserSchema,
  oidcApproveRequestSchema,
  oidcCompleteResponseSchema,
  oidcProfileLinkSchema,
  oidcRequestParamsSchema,
  oidcRequestsResponseSchema,
  oidcSettingsSaveSchema,
  oidcSettingsSchema,
  oidcStartRequestSchema,
  oidcStartResponseSchema,
} from '@hubarr/shared';
import { eq } from 'drizzle-orm';
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { users } from '../../db/schema';
import type { PrefixResolver } from '../../http/base-path';
import { ApiError } from '../../http/errors';
import type { ZodTypeProvider } from '../../http/zod';
import type { OidcTransaction } from '../../plugins/sessions';
import { urlBlockedReason } from '../../integrations/http';
import {
  OidcError,
  authorizationUrl,
  clearOidcCache,
  completeLogin,
  discover,
  randomToken,
  type OidcDeps,
  type OidcIdentity,
} from '../../integrations/oidc/client';
import { guardAdminModule } from '../../plugins/access';
import { auditActor, auditDetails, auditTarget } from '../../plugins/audit';
import { SlidingWindowLimiter } from '../auth/login-throttle';
import { readGeneral } from '../notifications/config';
import { toManagedUser } from '../users/routes';
import { findUserById, loadAuthUser } from '../users/users';
import {
  OIDC_REQUESTS_PATH,
  approveOidcRequest,
  deleteOidcRequest,
  findOidcRequest,
  isOidcLoginEnabled,
  linkOidcIdentity,
  listOidcRequests,
  mergeOidcSettings,
  oidcSettingsView,
  providerNameOf,
  readOidcSettings,
  resolveOidcAccount,
  saveOidcSettings,
  type StoredOidcSettings,
} from './oidc';

export interface OidcRoutesOptions {
  prefixOf?: PrefixResolver | undefined;
  now?: () => number;
}

/** Durée d'une transaction : le temps de se connecter chez le fournisseur. */
const TRANSACTION_TTL_MS = 10 * 60_000;
/** Connexions commencées, puis terminées, par adresse IP et par fenêtre. */
const START_LIMIT = 20;
const COMPLETE_LIMIT = 20;

const callbackQuerySchema = z.object({
  code: z.string().max(4096).optional(),
  state: z.string().max(512).optional(),
  error: z.string().max(256).optional(),
});

function throttled(reply: FastifyReply, wait: number): ApiError {
  const retryAfter = Math.ceil(wait / 1000);
  void reply.header('retry-after', String(retryAfter));
  return new ApiError(429, 'LOGIN_THROTTLED', { details: { retryAfter } });
}

/**
 * Erreur du client OIDC → erreur d'API. Le détail (URL du fournisseur, erreur
 * réseau) ne va qu'au journal : ces routes sont publiques (#246).
 */
function oidcFailure(request: FastifyRequest, error: unknown): ApiError {
  if (!(error instanceof OidcError)) throw error;
  request.log.warn({ kind: error.kind, detail: error.message }, 'OIDC : échec');
  return error.kind === 'unreachable'
    ? new ApiError(502, 'OIDC_UNREACHABLE')
    : new ApiError(401, 'OIDC_FAILED');
}

export const oidcRoutes: FastifyPluginAsync<OidcRoutesOptions> = async (instance, options) => {
  const now = options.now ?? Date.now;
  const prefixOf = options.prefixOf ?? (() => '');
  const deps = (): OidcDeps => ({ dispatcher: instance.upstream.dispatcher, now });

  /** Ouvre une transaction en session et renvoie la page d'autorisation. */
  const beginTransaction = async (
    request: FastifyRequest,
    reply: FastifyReply,
    settings: StoredOidcSettings,
    extra: Pick<OidcTransaction, 'remember' | 'linkUserId'>,
  ): Promise<{ authUrl: string }> => {
    let provider;
    try {
      provider = await discover(settings.issuerUrl, deps());
    } catch (error) {
      throw oidcFailure(request, error);
    }
    const transaction: OidcTransaction = {
      state: randomToken(),
      nonce: randomToken(),
      verifier: randomToken(),
      redirectUri: redirectUriOf(request),
      expiresAt: now() + TRANSACTION_TTL_MS,
      ...extra,
    };
    const session = instance.sessions.ensure(request, reply);
    session.data.oidc = transaction;
    instance.sessions.save(session);
    return {
      authUrl: authorizationUrl(provider, {
        clientId: settings.clientId,
        redirectUri: transaction.redirectUri,
        state: transaction.state,
        nonce: transaction.nonce,
        codeVerifier: transaction.verifier,
      }),
    };
  };

  /**
   * Termine la transaction de la session (une seule fois, quel que soit le
   * résultat) : identité vérifiée du fournisseur. `linkUserId` : compte à
   * relier attendu, `undefined` pour une connexion.
   */
  const finishTransaction = async (
    request: FastifyRequest,
    settingsOf: () => StoredOidcSettings,
    linkUserId: number | undefined,
  ): Promise<{
    identity: OidcIdentity;
    transaction: OidcTransaction;
    settings: StoredOidcSettings;
  }> => {
    const session = request.session;
    const transaction = session?.data.oidc;
    if (session === null || transaction === undefined) throw new ApiError(400, 'OIDC_EXPIRED');
    delete session.data.oidc;
    instance.sessions.save(session);

    const settings = settingsOf();
    const result = transaction.result;
    if (
      transaction.expiresAt <= now() ||
      result === undefined ||
      transaction.linkUserId !== linkUserId
    ) {
      throw new ApiError(400, 'OIDC_EXPIRED');
    }
    if (result.state !== transaction.state) {
      throw new ApiError(401, 'OIDC_FAILED');
    }
    if (result.error !== undefined) {
      // Paramètre `error` du retour : choisi par qui forge le lien, jamais renvoyé.
      request.log.info({ error: result.error.slice(0, 100) }, 'OIDC : refus du fournisseur');
      throw new ApiError(403, 'OIDC_DENIED');
    }
    if (result.code === undefined || result.code === '') {
      throw new ApiError(401, 'OIDC_FAILED');
    }
    try {
      const identity = await completeLogin(
        settings.issuerUrl,
        { clientId: settings.clientId, clientSecret: settings.clientSecret },
        {
          code: result.code,
          redirectUri: transaction.redirectUri,
          codeVerifier: transaction.verifier,
          nonce: transaction.nonce,
        },
        deps(),
      );
      return { identity, transaction, settings };
    } catch (error) {
      throw oidcFailure(request, error);
    }
  };

  /** URL de retour à déclarer chez le fournisseur. */
  const redirectUriOf = (request: FastifyRequest): string => {
    const publicUrl = readGeneral(instance.db).publicUrl;
    const base =
      publicUrl !== ''
        ? publicUrl
        : `${request.protocol}://${request.host}${prefixOf(request.raw)}`;
    return `${base}/api/auth/oidc/callback`;
  };

  // ── Administration ────────────────────────────────────────────────────────
  await instance.register(async (scope) => {
    const app = scope.withTypeProvider<ZodTypeProvider>();
    guardAdminModule(app);

    app.get(
      '/api/admin/users/oidc/settings',
      { schema: { response: { 200: oidcSettingsSchema } } },
      async (request) => oidcSettingsView(readOidcSettings(app.db), redirectUriOf(request)),
    );

    app.post(
      '/api/admin/users/oidc/settings',
      {
        config: {
          audit: { action: 'settings.update', fields: ['enabled', 'providerName', 'issuerUrl'] },
        },
        schema: { body: oidcSettingsSaveSchema, response: { 200: oidcSettingsSchema } },
      },
      async (request) => {
        const next = mergeOidcSettings(readOidcSettings(app.db), request.body);
        if (next.issuerUrl !== '') {
          const blocked = await urlBlockedReason(next.issuerUrl, instance.upstream.resolve);
          if (blocked !== null) {
            throw new ApiError(400, 'VALIDATION', {
              details: [{ path: 'issuerUrl', message: 'users.oidc.issuer_invalid' }],
            });
          }
        }
        clearOidcCache();
        // Activée : le fournisseur doit répondre, pour que l'erreur se voie ici.
        if (isOidcLoginEnabled(next)) {
          try {
            await discover(next.issuerUrl, deps());
          } catch (error) {
            if (error instanceof OidcError) {
              throw new ApiError(502, 'OIDC_UNREACHABLE', { message: error.message });
            }
            throw error;
          }
        }
        saveOidcSettings(app.db, next);
        return oidcSettingsView(next, redirectUriOf(request));
      },
    );

    app.get(
      '/api/admin/users/oidc/requests',
      { schema: { response: { 200: oidcRequestsResponseSchema } } },
      async () => ({ requests: listOidcRequests(app.db) }),
    );

    app.post(
      '/api/admin/users/oidc/requests/:id/approve',
      {
        config: { audit: { action: 'user.oidc_approve', fields: ['role'] } },
        schema: {
          params: oidcRequestParamsSchema,
          body: oidcApproveRequestSchema,
          response: { 200: managedUserSchema },
        },
      },
      async (request) => {
        const pending = findOidcRequest(app.db, request.params.id);
        if (pending === undefined) throw new ApiError(404, 'NOT_FOUND');
        auditTarget(request, { label: pending.name });
        const created = approveOidcRequest(instance, pending, request.body);
        return toManagedUser(app.db, created);
      },
    );

    app.post(
      '/api/admin/users/oidc/requests/:id/refuse',
      {
        config: { audit: { action: 'user.oidc_refuse' } },
        schema: { params: oidcRequestParamsSchema, response: { 200: arrOkSchema } },
      },
      async (request) => {
        const pending = findOidcRequest(app.db, request.params.id);
        if (pending === undefined) throw new ApiError(404, 'NOT_FOUND');
        auditTarget(request, { label: pending.name });
        deleteOidcRequest(app.db, pending.id);
        return { ok: true as const };
      },
    );
  });

  // ── Connexion ─────────────────────────────────────────────────────────────
  const app = instance.withTypeProvider<ZodTypeProvider>();
  const starts = new SlidingWindowLimiter(START_LIMIT, LOGIN_THROTTLE.windowMs, now);
  const completions = new SlidingWindowLimiter(COMPLETE_LIMIT, LOGIN_THROTTLE.windowMs, now);

  const enabledSettings = () => {
    const settings = readOidcSettings(app.db);
    if (!app.setup.isCompleted() || !isOidcLoginEnabled(settings)) {
      throw new ApiError(403, 'OIDC_LOGIN_DISABLED');
    }
    return settings;
  };

  app.post(
    '/api/auth/oidc/start',
    {
      config: { access: 'public', audit: false },
      schema: { body: oidcStartRequestSchema, response: { 200: oidcStartResponseSchema } },
    },
    async (request, reply) => {
      const settings = enabledSettings();
      const wait = starts.retryAfter(request.ip);
      if (wait > 0) throw throttled(reply, wait);
      starts.consume(request.ip);
      return beginTransaction(request, reply, settings, { remember: request.body.remember });
    },
  );

  app.get(
    '/api/auth/oidc/callback',
    { config: { access: 'public' }, schema: { querystring: callbackQuerySchema } },
    async (request, reply) => {
      const session = request.session;
      const transaction = session?.data.oidc;
      // Sans transaction, `complete` répondra `OIDC_EXPIRED`.
      const link = transaction?.linkUserId !== undefined;
      if (session !== null && transaction !== undefined) {
        const { code, state, error } = request.query;
        transaction.result = {
          ...(code === undefined ? {} : { code }),
          ...(state === undefined ? {} : { state }),
          ...(error === undefined ? {} : { error }),
        };
        app.sessions.save(session);
      }
      return reply
        .header('cache-control', 'no-store')
        .redirect(`${prefixOf(request.raw)}${link ? '/profil?oidc=link' : '/login?oidc=1'}`, 303);
    },
  );

  app.post(
    '/api/auth/oidc/complete',
    {
      config: { access: 'public', audit: { action: 'auth.oidc_login' } },
      schema: { response: { 200: oidcCompleteResponseSchema } },
    },
    async (request, reply) => {
      const wait = completions.retryAfter(request.ip);
      if (wait > 0) throw throttled(reply, wait);
      completions.consume(request.ip);

      const { identity, transaction, settings } = await finishTransaction(
        request,
        enabledSettings,
        undefined,
      );

      const account = resolveOidcAccount(app.db, identity, new Date(now()));
      if (account.status === 'link_required') throw new ApiError(403, 'OIDC_LINK_REQUIRED');
      if (account.status === 'pending') {
        auditTarget(request, { label: account.request.name });
        if (account.created) {
          void app.notifications.emit('oidc_pending', {
            key: `${identity.issuer}|${identity.subject}`,
            values: { name: account.request.name, provider: providerNameOf(settings) },
            path: OIDC_REQUESTS_PATH,
          });
        }
        throw new ApiError(403, 'OIDC_PENDING');
      }

      const row = account.user;
      if (account.linked) auditDetails(request, { linked: true });
      const [updated] = app.db
        .update(users)
        .set({ lastLoginAt: new Date(now()) })
        .where(eq(users.id, row.id))
        .returning()
        .all();
      const started = app.sessions.start(request, reply, {
        userId: row.id,
        persistent: transaction.remember,
      });
      const authUser = loadAuthUser(app.db, updated ?? row);
      auditActor(request, authUser);
      return { user: authUser, csrfToken: started.data.csrfToken };
    },
  );

  // ── Liaison depuis le profil ──────────────────────────────────────────────
  /** Réglage actif, pour un compte connecté (pas de contrôle de l'assistant). */
  const linkSettings = () => {
    const settings = readOidcSettings(app.db);
    if (!isOidcLoginEnabled(settings)) throw new ApiError(403, 'OIDC_LOGIN_DISABLED');
    return settings;
  };
  const userIdOf = (request: FastifyRequest): number => {
    if (request.user === null) throw new ApiError(401, 'UNAUTHENTICATED');
    return request.user.id;
  };
  const profileLinkOf = (userId: number) => {
    const settings = readOidcSettings(app.db);
    const row = findUserById(app.db, userId);
    return {
      provider: isOidcLoginEnabled(settings) ? providerNameOf(settings) : null,
      linked: row !== undefined && row.oidcSubject !== null,
    };
  };

  app.get(
    '/api/profil/oidc',
    { config: { access: 'user' }, schema: { response: { 200: oidcProfileLinkSchema } } },
    async (request) => profileLinkOf(userIdOf(request)),
  );

  app.post(
    '/api/profil/oidc/link/start',
    {
      config: { access: 'user', audit: false },
      schema: { response: { 200: oidcStartResponseSchema } },
    },
    async (request, reply) => {
      const userId = userIdOf(request);
      const settings = linkSettings();
      const wait = starts.retryAfter(request.ip);
      if (wait > 0) throw throttled(reply, wait);
      starts.consume(request.ip);
      return beginTransaction(request, reply, settings, { remember: false, linkUserId: userId });
    },
  );

  app.post(
    '/api/profil/oidc/link/complete',
    {
      config: { access: 'user', audit: { action: 'profile.oidc_link' } },
      schema: { response: { 200: oidcProfileLinkSchema } },
    },
    async (request, reply) => {
      const userId = userIdOf(request);
      const wait = completions.retryAfter(request.ip);
      if (wait > 0) throw throttled(reply, wait);
      completions.consume(request.ip);

      const { identity } = await finishTransaction(request, linkSettings, userId);
      const result = linkOidcIdentity(app.db, userId, identity);
      if (result.status === 'taken') throw new ApiError(409, 'OIDC_IDENTITY_TAKEN');
      return profileLinkOf(userId);
    },
  );
};
