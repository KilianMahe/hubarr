// SPDX-License-Identifier: AGPL-3.0-or-later
// Faux fournisseur OpenID Connect (lot 40), monté sous `/oidc` : découverte,
// clés (RS256, tirées au démarrage), autorisation accordée aussitôt au nom du
// compte choisi par `POST /__login-as` (Frank par défaut), ou refusée après
// `POST /__deny`, jeton (code à usage unique, PKCE S256, `client_secret_basic`
// du client `hubarr-e2e`), userinfo. L'émetteur est `http://<hôte>/oidc`.

import { createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import type { FastifyPluginAsync, FastifyRequest } from 'fastify';

export const OIDC_CLIENT_ID = 'hubarr-e2e';
export const OIDC_CLIENT_SECRET = 'e2e-oidc-secret';

export interface OidcAccount {
  sub: string;
  name: string;
  email: string;
  email_verified: boolean;
  preferred_username?: string;
}

/** Compte inconnu de Hubarr par défaut : sa première connexion attend une validation. */
export const OIDC_FRANK: OidcAccount = {
  sub: 'oidc-frank',
  name: 'Frank',
  email: 'frank@oidc.test',
  email_verified: true,
  preferred_username: 'frank',
};

interface Grant {
  account: OidcAccount;
  clientId: string;
  redirectUri: string;
  challenge: string;
  nonce: string | null;
}

const b64url = (value: Buffer | string) => Buffer.from(value).toString('base64url');

export const oidcMock: FastifyPluginAsync = async (app) => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'e2e-1', use: 'sig', alg: 'RS256' };
  let account: OidcAccount = OIDC_FRANK;
  let deny = false;
  const codes = new Map<string, Grant>();
  const tokens = new Map<string, OidcAccount>();

  const issuer = (request: FastifyRequest) =>
    `http://${request.headers.host ?? 'e2e-mocks:7171'}/oidc`;

  app.addContentTypeParser(
    'application/x-www-form-urlencoded',
    { parseAs: 'string' },
    (_request, body, done) => {
      done(null, Object.fromEntries(new URLSearchParams(String(body))));
    },
  );

  app.post('/__reset', async () => {
    account = OIDC_FRANK;
    deny = false;
    codes.clear();
    tokens.clear();
    return { ok: true };
  });
  app.post<{ Body: OidcAccount }>('/__login-as', async (request) => {
    account = request.body;
    deny = false;
    return { ok: true };
  });
  app.post('/__deny', async () => {
    deny = true;
    return { ok: true };
  });

  app.get('/.well-known/openid-configuration', async (request) => {
    const base = issuer(request);
    return {
      issuer: base,
      authorization_endpoint: `${base}/authorize`,
      token_endpoint: `${base}/token`,
      userinfo_endpoint: `${base}/userinfo`,
      jwks_uri: `${base}/jwks`,
      response_types_supported: ['code'],
      subject_types_supported: ['public'],
      id_token_signing_alg_values_supported: ['RS256'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['client_secret_basic'],
    };
  });

  app.get('/jwks', async () => ({ keys: [jwk] }));

  app.get<{ Querystring: Record<string, string | undefined> }>(
    '/authorize',
    async (request, reply) => {
      const query = request.query;
      const redirect = query.redirect_uri;
      if (
        query.client_id !== OIDC_CLIENT_ID ||
        redirect === undefined ||
        query.response_type !== 'code' ||
        query.code_challenge_method !== 'S256' ||
        query.code_challenge === undefined
      ) {
        return reply.code(400).send({ error: 'invalid_request' });
      }
      const back = new URL(redirect);
      if (query.state !== undefined) back.searchParams.set('state', query.state);
      if (deny) {
        back.searchParams.set('error', 'access_denied');
        return reply.redirect(back.toString(), 302);
      }
      const code = b64url(randomBytes(16));
      codes.set(code, {
        account,
        clientId: query.client_id,
        redirectUri: redirect,
        challenge: query.code_challenge,
        nonce: query.nonce ?? null,
      });
      back.searchParams.set('code', code);
      return reply.redirect(back.toString(), 302);
    },
  );

  app.post<{ Body: Record<string, string | undefined> }>('/token', async (request, reply) => {
    const expected = `Basic ${Buffer.from(`${OIDC_CLIENT_ID}:${OIDC_CLIENT_SECRET}`).toString('base64')}`;
    if (request.headers.authorization !== expected) {
      return reply.code(401).send({ error: 'invalid_client' });
    }
    const body = request.body;
    const grant = body.code === undefined ? undefined : codes.get(body.code);
    if (body.code !== undefined) codes.delete(body.code);
    const verifier = body.code_verifier ?? '';
    if (
      grant === undefined ||
      body.grant_type !== 'authorization_code' ||
      body.redirect_uri !== grant.redirectUri ||
      b64url(createHash('sha256').update(verifier).digest()) !== grant.challenge
    ) {
      return reply.code(400).send({ error: 'invalid_grant' });
    }
    const now = Math.floor(Date.now() / 1000);
    const header = b64url(JSON.stringify({ alg: 'RS256', kid: 'e2e-1', typ: 'JWT' }));
    const payload = b64url(
      JSON.stringify({
        iss: issuer(request),
        aud: grant.clientId,
        iat: now,
        exp: now + 300,
        ...(grant.nonce === null ? {} : { nonce: grant.nonce }),
        sub: grant.account.sub,
        name: grant.account.name,
        email: grant.account.email,
        email_verified: grant.account.email_verified,
        ...(grant.account.preferred_username === undefined
          ? {}
          : { preferred_username: grant.account.preferred_username }),
      }),
    );
    const signature = b64url(sign('sha256', Buffer.from(`${header}.${payload}`), privateKey));
    const accessToken = b64url(randomBytes(16));
    tokens.set(accessToken, grant.account);
    return {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: 300,
      id_token: `${header}.${payload}.${signature}`,
    };
  });

  app.get('/userinfo', async (request, reply) => {
    const token = /^Bearer (.+)$/.exec(request.headers.authorization ?? '')?.[1];
    const owner = token === undefined ? undefined : tokens.get(token);
    if (owner === undefined) return reply.code(401).send({ error: 'invalid_token' });
    return owner;
  });
};
