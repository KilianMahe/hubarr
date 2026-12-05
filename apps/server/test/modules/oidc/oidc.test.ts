// SPDX-License-Identifier: AGPL-3.0-or-later
// Authentification unique OpenID Connect (lot 40) : contrôle de l'ID token,
// réglage (secret jamais renvoyé, découverte vérifiée), flux complet avec un
// faux fournisseur (PKCE, state, nonce, signature), comptes reliés par `sub`
// ou par adresse vérifiée (jamais d'office pour un admin ou un compte avec
// mot de passe, PT-GRIS-03), liaison depuis le profil, demandes en attente,
// validation et refus, préfixe de chemin.

import { generateKeyPairSync, sign, type KeyObject } from 'node:crypto';
import type {
  BootstrapResponse,
  ManagedUser,
  OidcRequestsResponse,
  OidcSettings,
  UserListResponse,
} from '@hubarr/shared';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { MockAgent } from 'undici';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../../../src/app';
import type { AppDatabase } from '../../../src/db/client';
import { users } from '../../../src/db/schema';
import { saveGeneral } from '../../../src/modules/notifications/config';
import {
  OidcError,
  checkClaims,
  clearOidcCache,
  decodeJwt,
  pkceChallenge,
} from '../../../src/integrations/oidc/client';
import {
  TestBrowser,
  createClock,
  createTestDatabase,
  createUser,
  UNUSED_DATA_DIR,
} from '../../helpers';
import { noDns } from '../movies/radarr-env';
import { fakeUpstream, type FakeUpstream } from '../torrents/torrent-env';

const ISSUER = 'https://idp.test/application/o/hubarr/';
const ORIGIN = 'https://idp.test';
const CLIENT_ID = 'hubarr-client';
const CLIENT_SECRET = 'secret value';
const PASSWORD = 'password-1';
const FRANK = 'frank@example.com';

const b64 = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

function signJwt(
  payload: Record<string, unknown>,
  key: KeyObject,
  header: Record<string, unknown> = { alg: 'RS256', kid: 'k1', typ: 'JWT' },
): string {
  const data = `${b64(header)}.${b64(payload)}`;
  return `${data}.${sign('sha256', Buffer.from(data), key).toString('base64url')}`;
}

describe('checkClaims', () => {
  const now = Date.UTC(2026, 11, 4, 12);
  const base = {
    iss: ISSUER,
    aud: CLIENT_ID,
    sub: 'u1',
    nonce: 'n',
    exp: now / 1000 + 300,
    iat: now / 1000,
  };
  const expected = { issuer: ISSUER, clientId: CLIENT_ID, nonce: 'n', now };

  it('accepte un jeton conforme, audience multiple avec azp', () => {
    expect(() => {
      checkClaims(base, expected);
    }).not.toThrow();
    expect(() => {
      checkClaims({ ...base, aud: [CLIENT_ID, 'autre'], azp: CLIENT_ID }, expected);
    }).not.toThrow();
  });

  it.each([
    ['émetteur', { iss: 'https://ailleurs' }],
    ['audience', { aud: 'autre' }],
    ['azp absent pour plusieurs audiences', { aud: [CLIENT_ID, 'autre'] }],
    ['expiré', { exp: now / 1000 - 600 }],
    ['émis dans le futur', { iat: now / 1000 + 600 }],
    ['nonce', { nonce: 'autre' }],
    ['sub absent', { sub: '' }],
  ])('refuse : %s', (_label, change) => {
    expect(() => {
      checkClaims({ ...base, ...change }, expected);
    }).toThrow(OidcError);
  });

  it('jeton illisible', () => {
    expect(() => decodeJwt('a.b')).toThrow(OidcError);
    expect(() => decodeJwt('a.b.c')).toThrow(OidcError);
  });

  it('défi PKCE S256 (RFC 7636, annexe B)', () => {
    expect(pkceChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    );
  });
});

let database: AppDatabase;
let agent: MockAgent;
let app: FastifyInstance;
let admin: TestBrowser;
let idp: FakeUpstream;
let clock: ReturnType<typeof createClock>;
let privateKey: KeyObject;
/** Identité que le prochain code délivre. */
let identity: Record<string, unknown>;
/** Claims servis par userinfo (`null` : point absent du jeton d'accès). */
let userinfoClaims: Record<string, unknown> | null;
/** Dernière demande d'autorisation (paramètres de l'URL). */
let authorize: URLSearchParams;
let tokenAuthMethods: string[] | undefined;
let tamper: ((token: string) => string) | null;

function discovery() {
  return {
    issuer: ISSUER,
    authorization_endpoint: `${ORIGIN}/authorize`,
    token_endpoint: `${ORIGIN}/token`,
    userinfo_endpoint: `${ORIGIN}/userinfo`,
    jwks_uri: `${ORIGIN}/jwks`,
    ...(tokenAuthMethods === undefined
      ? {}
      : { token_endpoint_auth_methods_supported: tokenAuthMethods }),
  };
}

async function setup(options: { basePath?: string } = {}) {
  clearOidcCache();
  clock = createClock(Date.UTC(2026, 11, 4, 12));
  database = await createTestDatabase();
  agent = new MockAgent();
  agent.disableNetConnect();
  idp = fakeUpstream(agent, ORIGIN);
  const keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
  privateKey = keys.privateKey;
  const jwk = { ...keys.publicKey.export({ format: 'jwk' }), kid: 'k1', use: 'sig', alg: 'RS256' };
  identity = { sub: 'sub-carol', email: 'carol@example.com', email_verified: true, name: 'Carol' };
  userinfoClaims = null;
  tokenAuthMethods = undefined;
  tamper = null;
  idp.on('GET /application/o/hubarr/.well-known/openid-configuration', () => ({
    body: discovery(),
  }));
  idp.on('GET /jwks', { body: { keys: [jwk] } });
  idp.on('POST /token', (call) => {
    const body = call.body as Record<string, string>;
    if (body.code !== 'good-code') return { status: 400, body: { error: 'invalid_grant' } };
    if (pkceChallenge(body.code_verifier ?? '') !== authorize.get('code_challenge')) {
      return { status: 400, body: { error: 'invalid_grant' } };
    }
    if (body.redirect_uri !== authorize.get('redirect_uri')) {
      return { status: 400, body: { error: 'invalid_grant' } };
    }
    const nowS = Math.floor(clock.now() / 1000);
    const token = signJwt(
      {
        iss: ISSUER,
        aud: CLIENT_ID,
        iat: nowS,
        exp: nowS + 300,
        nonce: authorize.get('nonce'),
        ...identity,
      },
      privateKey,
    );
    return {
      body: {
        access_token: 'access-1',
        token_type: 'Bearer',
        id_token: tamper === null ? token : tamper(token),
      },
    };
  });
  idp.on('GET /userinfo', (call) =>
    call.headers.authorization === 'Bearer access-1' && userinfoClaims !== null
      ? { body: userinfoClaims }
      : { status: 401, body: {} },
  );

  app = buildApp({
    database,
    dataDir: UNUSED_DATA_DIR,
    dispatcher: agent,
    now: clock.now,
    watchSyncIntervalMs: 0,
    ...noDns,
    ...(options.basePath === undefined ? {} : { basePath: options.basePath }),
  });
  await createUser(database, { email: 'admin@example.com', password: PASSWORD });
  // Compte sans mot de passe local (importé d'un serveur média, par exemple).
  database.db.insert(users).values({ email: FRANK, passwordHash: '', role: 'user' }).run();
  admin = new TestBrowser(() => app);
  const login = await admin.login({ email: 'admin@example.com', password: PASSWORD });
  expect(login.statusCode).toBe(200);
}

async function configure(patch: Record<string, unknown> = {}) {
  const response = await admin.post('/api/admin/users/oidc/settings', {
    enabled: true,
    providerName: 'Authentik',
    issuerUrl: ISSUER,
    clientId: CLIENT_ID,
    clientSecret: CLIENT_SECRET,
    ...patch,
  });
  expect(response.statusCode).toBe(200);
  return response.json<OidcSettings>();
}

/** Connexion complète d'un navigateur anonyme : start, fournisseur, retour, complete. */
async function signIn(
  browser: TestBrowser,
  callback: (state: string) => string = (state) => `code=good-code&state=${state}`,
  prefix = '',
) {
  await browser.fetchCsrf();
  const start = await browser.post('/api/auth/oidc/start', { remember: true });
  expect(start.statusCode).toBe(200);
  const url = new URL(start.json<{ authUrl: string }>().authUrl);
  authorize = url.searchParams;
  const back = await browser.get(
    `${prefix}/api/auth/oidc/callback?${callback(url.searchParams.get('state') ?? '')}`,
  );
  expect(back.statusCode).toBe(303);
  expect(back.headers.location).toBe(`${prefix}/login?oidc=1`);
  const response = await browser.post('/api/auth/oidc/complete');
  // Session régénérée : nouveau jeton CSRF.
  if (response.statusCode === 200) browser.csrf = response.json<{ csrfToken: string }>().csrfToken;
  return response;
}

/** Liaison depuis le profil d'un navigateur connecté : start, fournisseur, retour, complete. */
async function linkFromProfile(browser: TestBrowser) {
  const start = await browser.post('/api/profil/oidc/link/start');
  expect(start.statusCode).toBe(200);
  const url = new URL(start.json<{ authUrl: string }>().authUrl);
  authorize = url.searchParams;
  const back = await browser.get(
    `/api/auth/oidc/callback?code=good-code&state=${url.searchParams.get('state') ?? ''}`,
  );
  expect(back.statusCode).toBe(303);
  expect(back.headers.location).toBe('/profil?oidc=link');
  return browser.post('/api/profil/oidc/link/complete');
}

afterEach(async () => {
  // Les tests de `checkClaims` ne démarrent pas d'application.
  await (app as FastifyInstance | undefined)?.close();
  await (agent as MockAgent | undefined)?.close();
});

describe('réglage', () => {
  beforeEach(async () => {
    await setup();
  });

  it('enregistre sans jamais renvoyer le secret, URL de retour calculée', async () => {
    const saved = await configure();
    expect(saved).toEqual({
      enabled: true,
      providerName: 'Authentik',
      issuerUrl: 'https://idp.test/application/o/hubarr',
      clientId: CLIENT_ID,
      hasClientSecret: true,
      redirectUri: 'http://localhost:80/api/auth/oidc/callback',
    });
    expect(JSON.stringify(saved)).not.toContain(CLIENT_SECRET);
    // Secret vide : conservé ; `clearClientSecret` : effacé.
    expect((await configure({ clientSecret: '' })).hasClientSecret).toBe(true);
    expect((await configure({ clearClientSecret: true })).hasClientSecret).toBe(false);

    const read = await admin.get('/api/admin/users/oidc/settings');
    expect(read.json<OidcSettings>().hasClientSecret).toBe(false);
  });

  it('activée : émetteur et client requis, découverte vérifiée', async () => {
    const missing = await admin.post('/api/admin/users/oidc/settings', {
      enabled: true,
      providerName: '',
      issuerUrl: '',
      clientId: '',
    });
    expect(missing.statusCode).toBe(400);

    const wrong = await admin.post('/api/admin/users/oidc/settings', {
      enabled: true,
      providerName: '',
      issuerUrl: 'https://idp.test/ailleurs',
      clientId: CLIENT_ID,
    });
    expect(wrong.statusCode).toBe(502);
    expect(wrong.json<{ code: string }>().code).toBe('OIDC_UNREACHABLE');

    // Désactivée : enregistrée sans appeler le fournisseur.
    const before = idp.calls.length;
    const off = await admin.post('/api/admin/users/oidc/settings', {
      enabled: false,
      providerName: '',
      issuerUrl: 'https://idp.test/ailleurs',
      clientId: CLIENT_ID,
    });
    expect(off.statusCode).toBe(200);
    expect(idp.calls.length).toBe(before);
  });

  it('bouton de l’écran de connexion : nom du fournisseur, « SSO » à défaut', async () => {
    const anonymous = new TestBrowser(() => app);
    const read = async () => (await anonymous.get('/api/bootstrap')).json<BootstrapResponse>();
    expect((await read()).oidcLogin).toBeNull();
    await configure();
    expect((await read()).oidcLogin).toBe('Authentik');
    await configure({ providerName: '' });
    expect((await read()).oidcLogin).toBe('SSO');
    await configure({ enabled: false });
    expect((await read()).oidcLogin).toBeNull();
    await anonymous.fetchCsrf();
    const start = await anonymous.post('/api/auth/oidc/start', {});
    expect(start.json<{ code: string }>().code).toBe('OIDC_LOGIN_DISABLED');
  });

  it('réservé aux admins', async () => {
    const anonymous = new TestBrowser(() => app);
    expect((await anonymous.get('/api/admin/users/oidc/settings')).statusCode).toBe(401);
  });
});

describe('connexion', () => {
  beforeEach(async () => {
    await setup();
    await configure();
  });

  it('page d’autorisation : code, PKCE S256, state et nonce, scopes', async () => {
    const browser = new TestBrowser(() => app);
    await browser.fetchCsrf();
    const start = await browser.post('/api/auth/oidc/start', {});
    const url = new URL(start.json<{ authUrl: string }>().authUrl);
    expect(url.origin + url.pathname).toBe(`${ORIGIN}/authorize`);
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      response_type: 'code',
      client_id: CLIENT_ID,
      redirect_uri: 'http://localhost:80/api/auth/oidc/callback',
      scope: 'openid profile email',
      code_challenge_method: 'S256',
    });
    expect(url.searchParams.get('state')).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(url.searchParams.get('nonce')).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(url.searchParams.get('code_challenge')).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('compte inconnu : demande en attente, notification, puis validation et connexion', async () => {
    const emit = vi.spyOn(app.notifications, 'emit');
    identity = { sub: 'sub-dave', email: 'dave@example.com', email_verified: false, name: 'Dave' };
    const browser = new TestBrowser(() => app);
    const first = await signIn(browser);
    expect(first.statusCode).toBe(403);
    expect(first.json<{ code: string }>().code).toBe('OIDC_PENDING');
    expect(emit).toHaveBeenCalledWith(
      'oidc_pending',
      expect.objectContaining({
        values: { name: 'Dave', provider: 'Authentik' },
        path: '/admin/settings/users',
      }),
    );
    // Nouvelle tentative : la même demande, sans nouvelle notification.
    expect((await signIn(browser)).statusCode).toBe(403);
    expect(emit.mock.calls.filter(([event]) => event === 'oidc_pending')).toHaveLength(1);

    const list = (await admin.get('/api/admin/users/oidc/requests')).json<OidcRequestsResponse>();
    expect(list.requests).toHaveLength(1);
    expect(list.requests[0]).toMatchObject({
      name: 'Dave',
      email: 'dave@example.com',
      emailVerified: false,
    });
    const id = list.requests[0]?.id ?? 0;

    const approved = await admin.post(`/api/admin/users/oidc/requests/${String(id)}/approve`, {
      role: 'user',
      permissions: { prowlarr: 'read' },
    });
    expect(approved.statusCode).toBe(200);
    expect(approved.json<ManagedUser>()).toMatchObject({
      email: 'dave@example.com',
      displayName: 'Dave',
      hasPassword: false,
      oidcLinked: true,
      permissions: { prowlarr: 'read' },
    });
    expect(
      (await admin.get('/api/admin/users/oidc/requests')).json<OidcRequestsResponse>().requests,
    ).toEqual([]);

    const ok = await signIn(browser);
    expect(ok.statusCode).toBe(200);
    expect(ok.json<{ user: { email: string } }>().user.email).toBe('dave@example.com');
    const me = (await browser.get('/api/bootstrap')).json<BootstrapResponse>();
    expect(me.user?.displayName).toBe('Dave');
  });

  it('refus : demande supprimée', async () => {
    identity = { sub: 'sub-erin', name: 'Erin' };
    await signIn(new TestBrowser(() => app));
    const [request] = (
      await admin.get('/api/admin/users/oidc/requests')
    ).json<OidcRequestsResponse>().requests;
    const refused = await admin.post(
      `/api/admin/users/oidc/requests/${String(request?.id)}/refuse`,
    );
    expect(refused.statusCode).toBe(200);
    expect(
      (await admin.get('/api/admin/users/oidc/requests')).json<OidcRequestsResponse>().requests,
    ).toEqual([]);
    const missing = await admin.post(
      `/api/admin/users/oidc/requests/${String(request?.id)}/refuse`,
    );
    expect(missing.statusCode).toBe(404);
  });

  it('adresse vérifiée d’un compte sans mot de passe : relié, puis retrouvé par sub', async () => {
    identity = { sub: 'sub-frank', email: 'Frank@Example.com', email_verified: true };
    const browser = new TestBrowser(() => app);
    const first = await signIn(browser);
    expect(first.statusCode).toBe(200);
    expect(first.json<{ user: { email: string } }>().user.email).toBe(FRANK);
    const row = database.db.select().from(users).where(eq(users.email, FRANK)).get();
    expect(row).toMatchObject({ oidcIssuer: ISSUER, oidcSubject: 'sub-frank' });

    // Adresse changée chez le fournisseur : le sub suffit.
    identity = { sub: 'sub-frank', email: 'nouvelle@example.com', email_verified: true };
    expect((await signIn(new TestBrowser(() => app))).statusCode).toBe(200);

    // Un autre sub avec la même adresse ne reprend pas le compte relié.
    identity = { sub: 'sub-intrus', email: FRANK, email_verified: true };
    const intruder = await signIn(new TestBrowser(() => app));
    expect(intruder.json<{ code: string }>().code).toBe('OIDC_PENDING');

    const list = (await admin.get('/api/admin/users')).json<UserListResponse>();
    expect(list.users.find((user) => user.email === FRANK)?.oidcLinked).toBe(true);
  });

  it.each([
    ['admin', 'admin@example.com'],
    ['compte avec mot de passe', 'grace@example.com'],
  ])('adresse vérifiée d’un %s : jamais relié d’office (PT-GRIS-03)', async (_label, email) => {
    await createUser(database, { email: 'grace@example.com', password: PASSWORD, role: 'user' });
    const emit = vi.spyOn(app.notifications, 'emit');
    identity = { sub: 'sub-homonyme', email, email_verified: true };
    const response = await signIn(new TestBrowser(() => app));
    expect(response.statusCode).toBe(403);
    expect(response.json<{ code: string }>().code).toBe('OIDC_LINK_REQUIRED');
    const row = database.db.select().from(users).where(eq(users.email, email)).get();
    expect(row?.oidcSubject).toBeNull();
    // Ni demande en attente, ni notification.
    expect(
      (await admin.get('/api/admin/users/oidc/requests')).json<OidcRequestsResponse>().requests,
    ).toEqual([]);
    expect(emit).not.toHaveBeenCalledWith('oidc_pending', expect.anything());
  });

  it('liaison depuis le profil, puis connexion par le fournisseur', async () => {
    expect((await admin.get('/api/profil/oidc')).json()).toEqual({
      provider: 'Authentik',
      linked: false,
    });
    // Demande en attente du même sub : supprimée par la liaison.
    identity = { sub: 'sub-admin', name: 'Admin' };
    await signIn(new TestBrowser(() => app));
    expect(
      (await admin.get('/api/admin/users/oidc/requests')).json<OidcRequestsResponse>().requests,
    ).toHaveLength(1);

    const linked = await linkFromProfile(admin);
    expect(linked.statusCode).toBe(200);
    expect(linked.json()).toEqual({ provider: 'Authentik', linked: true });
    expect(
      (await admin.get('/api/admin/users/oidc/requests')).json<OidcRequestsResponse>().requests,
    ).toEqual([]);
    const row = database.db.select().from(users).where(eq(users.email, 'admin@example.com')).get();
    expect(row).toMatchObject({ oidcIssuer: ISSUER, oidcSubject: 'sub-admin' });

    const login = await signIn(new TestBrowser(() => app));
    expect(login.statusCode).toBe(200);
    expect(login.json<{ user: { role: string } }>().user.role).toBe('admin');

    // Le même sub ne se relie pas à un second compte.
    await createUser(database, { email: 'grace@example.com', password: PASSWORD, role: 'user' });
    const grace = new TestBrowser(() => app);
    await grace.login({ email: 'grace@example.com', password: PASSWORD });
    const taken = await linkFromProfile(grace);
    expect(taken.statusCode).toBe(409);
    expect(taken.json<{ code: string }>().code).toBe('OIDC_IDENTITY_TAKEN');
  });

  it('liaison : compte connecté requis, transaction propre à la liaison', async () => {
    const anonymous = new TestBrowser(() => app);
    await anonymous.fetchCsrf();
    expect((await anonymous.post('/api/profil/oidc/link/start')).statusCode).toBe(401);
    expect((await anonymous.post('/api/profil/oidc/link/complete')).statusCode).toBe(401);

    // Transaction de liaison terminée par la connexion : refusée, et inversement.
    identity = { sub: 'sub-admin' };
    const start = await admin.post('/api/profil/oidc/link/start');
    const state = new URL(start.json<{ authUrl: string }>().authUrl).searchParams.get('state');
    await admin.get(`/api/auth/oidc/callback?code=good-code&state=${state ?? ''}`);
    const wrong = await admin.post('/api/auth/oidc/complete');
    expect(wrong.json<{ code: string }>().code).toBe('OIDC_EXPIRED');

    const login = await admin.post('/api/auth/oidc/start', {});
    const loginState = new URL(login.json<{ authUrl: string }>().authUrl).searchParams.get('state');
    const back = await admin.get(
      `/api/auth/oidc/callback?code=good-code&state=${loginState ?? ''}`,
    );
    expect(back.headers.location).toBe('/login?oidc=1');
    const crossed = await admin.post('/api/profil/oidc/link/complete');
    expect(crossed.json<{ code: string }>().code).toBe('OIDC_EXPIRED');
  });

  it('liaison : fournisseur désactivé', async () => {
    await configure({ enabled: false });
    expect((await admin.get('/api/profil/oidc')).json()).toEqual({
      provider: null,
      linked: false,
    });
    const start = await admin.post('/api/profil/oidc/link/start');
    expect(start.json<{ code: string }>().code).toBe('OIDC_LOGIN_DISABLED');
  });

  it('adresse non vérifiée : jamais reliée', async () => {
    identity = { sub: 'sub-x', email: 'admin@example.com', email_verified: false };
    const response = await signIn(new TestBrowser(() => app));
    expect(response.json<{ code: string }>().code).toBe('OIDC_PENDING');
  });

  it('adresse et vérification lues dans userinfo pour le même sub', async () => {
    identity = { sub: 'sub-frank' };
    userinfoClaims = { sub: 'sub-frank', email: FRANK, email_verified: true };
    expect((await signIn(new TestBrowser(() => app))).statusCode).toBe(200);
  });

  it('userinfo d’un autre sub ignoré', async () => {
    identity = { sub: 'sub-y' };
    userinfoClaims = { sub: 'autre', email: 'admin@example.com', email_verified: true };
    const response = await signIn(new TestBrowser(() => app));
    expect(response.json<{ code: string }>().code).toBe('OIDC_PENDING');
  });

  it('client confidentiel : client_secret_basic, ou post si seul accepté', async () => {
    identity = { sub: 'sub-frank', email: FRANK, email_verified: true };
    await signIn(new TestBrowser(() => app));
    const [basic] = idp.callsTo('POST /token');
    expect(basic?.headers.authorization).toBe(
      `Basic ${Buffer.from(`${CLIENT_ID}:secret+value`).toString('base64')}`,
    );
    expect(basic?.body).not.toHaveProperty('client_secret');

    clearOidcCache();
    tokenAuthMethods = ['client_secret_post'];
    await signIn(new TestBrowser(() => app));
    const post = idp.callsTo('POST /token').at(-1);
    expect(post?.headers.authorization).toBeUndefined();
    expect(post?.body).toMatchObject({ client_id: CLIENT_ID, client_secret: CLIENT_SECRET });
  });

  it('client public : client_id seul', async () => {
    await configure({ clearClientSecret: true });
    identity = { sub: 'sub-frank', email: FRANK, email_verified: true };
    expect((await signIn(new TestBrowser(() => app))).statusCode).toBe(200);
    const call = idp.callsTo('POST /token').at(-1);
    expect(call?.headers.authorization).toBeUndefined();
    expect(call?.body).toMatchObject({ client_id: CLIENT_ID });
    expect(call?.body).not.toHaveProperty('client_secret');
  });

  it.each([
    ['state inattendu', (state: string) => `code=good-code&state=${state}x`, 'OIDC_FAILED'],
    [
      'refus du fournisseur',
      (state: string) => `error=access_denied&state=${state}`,
      'OIDC_DENIED',
    ],
    ['code refusé', (state: string) => `code=bad&state=${state}`, 'OIDC_FAILED'],
  ])('échec : %s', async (_label, callback, code) => {
    const response = await signIn(new TestBrowser(() => app), callback);
    // Code seul : ni paramètre `error` reçu, ni détail du fournisseur (#246).
    expect(response.json()).toEqual({ code });
  });

  it('fournisseur injoignable : code seul, sans URL ni adresse (#246)', async () => {
    clearOidcCache();
    idp.on('GET /application/o/hubarr/.well-known/openid-configuration', {
      status: 500,
      text: 'upstream 10.0.0.5:9091 down',
    });
    const browser = new TestBrowser(() => app);
    await browser.fetchCsrf();
    const start = await browser.post('/api/auth/oidc/start', { remember: true });
    expect(start.statusCode).toBe(502);
    expect(start.json()).toEqual({ code: 'OIDC_UNREACHABLE' });
  });

  it.each([
    ['signature altérée', (token: string) => `${token.slice(0, -4)}AAAA`],
    [
      'algorithme none',
      (token: string) => {
        const [, payload] = token.split('.');
        return `${b64({ alg: 'none' })}.${payload ?? ''}.`;
      },
    ],
  ])('ID token refusé : %s', async (_label, change) => {
    tamper = change;
    const response = await signIn(new TestBrowser(() => app));
    expect(response.statusCode).toBe(401);
    expect(response.json<{ code: string }>().code).toBe('OIDC_FAILED');
  });

  it('nonce d’une autre transaction refusé', async () => {
    tamper = () =>
      signJwt(
        {
          iss: ISSUER,
          aud: CLIENT_ID,
          iat: Math.floor(clock.now() / 1000),
          exp: Math.floor(clock.now() / 1000) + 300,
          nonce: 'autre',
          sub: 'sub-admin',
        },
        privateKey,
      );
    const response = await signIn(new TestBrowser(() => app));
    expect(response.json<{ code: string }>().code).toBe('OIDC_FAILED');
  });

  it('transaction à usage unique, expirée après 10 minutes', async () => {
    identity = { sub: 'sub-frank', email: FRANK, email_verified: true };
    const browser = new TestBrowser(() => app);
    expect((await signIn(browser)).statusCode).toBe(200);
    const again = await browser.post('/api/auth/oidc/complete');
    expect(again.json<{ code: string }>().code).toBe('OIDC_EXPIRED');

    const late = new TestBrowser(() => app);
    await late.fetchCsrf();
    const start = await late.post('/api/auth/oidc/start', {});
    const state = new URL(start.json<{ authUrl: string }>().authUrl).searchParams.get('state');
    await late.get(`/api/auth/oidc/callback?code=good-code&state=${state ?? ''}`);
    clock.advance(11 * 60_000);
    const expired = await late.post('/api/auth/oidc/complete');
    expect(expired.json<{ code: string }>().code).toBe('OIDC_EXPIRED');
  });

  it('retour sans transaction : vers l’écran de connexion, puis OIDC_EXPIRED', async () => {
    const browser = new TestBrowser(() => app);
    const back = await browser.get('/api/auth/oidc/callback?code=good-code&state=x');
    expect(back.statusCode).toBe(303);
    await browser.fetchCsrf();
    const response = await browser.post('/api/auth/oidc/complete');
    expect(response.json<{ code: string }>().code).toBe('OIDC_EXPIRED');
  });
});

describe('préfixe de chemin', () => {
  beforeEach(async () => {
    await setup({ basePath: '/hubarr' });
    await configure();
  });

  it('URL de retour et retour vers l’écran de connexion sous le préfixe', async () => {
    const settings = (await admin.get('/api/admin/users/oidc/settings')).json<OidcSettings>();
    expect(settings.redirectUri).toBe('http://localhost:80/hubarr/api/auth/oidc/callback');
    identity = { sub: 'sub-frank', email: FRANK, email_verified: true };
    const response = await signIn(new TestBrowser(() => app), undefined, '/hubarr');
    expect(response.statusCode).toBe(200);
  });

  it('adresse publique des notifications prioritaire', async () => {
    saveGeneral(database.db, { publicUrl: 'https://hubarr.example.com/media' });
    const settings = (await admin.get('/api/admin/users/oidc/settings')).json<OidcSettings>();
    expect(settings.redirectUri).toBe('https://hubarr.example.com/media/api/auth/oidc/callback');
  });
});
