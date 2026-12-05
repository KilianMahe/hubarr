// SPDX-License-Identifier: AGPL-3.0-or-later
// Comptes Emby et Jellyfin (lot 29) : en-tête du client, lecture du résultat
// d'authentification, utilisateurs importables, import, réglage, connexion par
// identifiant et mot de passe (refus indiscernables, jeton jamais gardé,
// limitation des essais), Quick Connect de Jellyfin et lien unique.

import type {
  BootstrapResponse,
  ManagedUser,
  MediaCandidatesResponse,
  UserListResponse,
} from '@hubarr/shared';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { MockAgent } from 'undici';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../../src/app';
import type { AppDatabase } from '../../../src/db/client';
import { users } from '../../../src/db/schema';
import {
  authenticatedUser,
  mediaBrowserAuthorization,
} from '../../../src/integrations/activity/media-auth';
import { applyServicePatch } from '../../../src/modules/services/config';
import {
  TestBrowser,
  createClock,
  createTempDir,
  createTestDatabase,
  createUser,
} from '../../helpers';
import { noDns } from '../movies/radarr-env';
import { fakeUpstream, type FakeUpstream, type UpstreamCall } from '../torrents/torrent-env';

const EMBY = 'http://emby.test:8096';
const JELLYFIN = 'http://jellyfin.test:8096';
const PASSWORD = 'password-1';
const ALICE = 'a1'.repeat(16);
const BOB = 'b2'.repeat(16);
const GONE = 'c3'.repeat(16);
const CAROL = 'c0ffee00'.repeat(4);

interface ServerUser {
  id: string;
  name: string;
  password: string;
  admin?: boolean;
  disabled?: boolean;
}

const EMBY_USERS: ServerUser[] = [
  { id: ALICE.toUpperCase(), name: 'Alice', password: 'alice-pw', admin: true },
  { id: BOB, name: 'bob', password: '' },
  { id: GONE, name: 'ancien', password: 'x', disabled: true },
];

describe('client', () => {
  it("en-tête d'un client MediaBrowser, jeton ajouté s'il est connu, guillemets retirés", () => {
    const identity = { deviceId: 'dev"1', version: '1.2.0' };
    expect(mediaBrowserAuthorization(identity)).toBe(
      'MediaBrowser Client="Hubarr", Device="Hubarr", DeviceId="dev1", Version="1.2.0"',
    );
    expect(mediaBrowserAuthorization(identity, 'tok')).toMatch(/, Token="tok"$/);
  });

  it("résultat d'authentification : identifiant en minuscules, compte désactivé, jeton", () => {
    expect(
      authenticatedUser({
        User: { Id: ALICE.toUpperCase(), Name: 'Alice', Policy: { IsDisabled: true } },
        AccessToken: 'tok',
      }),
    ).toEqual({ id: ALICE, name: 'Alice', disabled: true, accessToken: 'tok' });
    expect(authenticatedUser({ User: { Id: 'court', Name: 'x' } })).toBeNull();
    expect(authenticatedUser(null)).toBeNull();
  });
});

let database: AppDatabase;
let agent: MockAgent;
let app: FastifyInstance;
let admin: TestBrowser;
let emby: FakeUpstream;
let jellyfin: FakeUpstream;
let temp: ReturnType<typeof createTempDir>;
let clock: ReturnType<typeof createClock>;
/** Utilisateur Jellyfin qui approuve la demande Quick Connect en cours ; `null` : en attente. */
let quickConnectUser: string | null;
let quickConnectEnabled: boolean;

/** Réponse de `/Users/AuthenticateByName` pour une liste d'utilisateurs. */
function authenticate(list: ServerUser[]) {
  return (call: UpstreamCall) => {
    const body = call.body as { Username?: string; Pw?: string };
    const user = list.find((u) => u.name.toLowerCase() === body.Username?.toLowerCase());
    if (user === undefined || user.password !== body.Pw)
      return { status: 401, text: 'Invalid username or password entered.' };
    if (user.disabled === true) return { status: 403, text: 'User account has been disabled.' };
    return {
      body: {
        User: { Id: user.id, Name: user.name, Policy: {} },
        AccessToken: `token-${user.name}`,
      },
    };
  };
}

function serverUsers(list: ServerUser[]) {
  return list.map((u) => ({
    Id: u.id,
    Name: u.name,
    Policy: { IsAdministrator: u.admin === true, IsDisabled: u.disabled === true },
  }));
}

beforeEach(async () => {
  temp = createTempDir();
  clock = createClock();
  database = await createTestDatabase();
  agent = new MockAgent();
  agent.disableNetConnect();
  emby = fakeUpstream(agent, EMBY);
  jellyfin = fakeUpstream(agent, JELLYFIN);
  emby.on('GET /emby/Users', (call) =>
    call.headers['x-emby-token'] === 'emby-key'
      ? { body: serverUsers(EMBY_USERS) }
      : { status: 401, text: 'Unauthorized' },
  );
  emby.on('POST /emby/Users/AuthenticateByName', authenticate(EMBY_USERS));
  emby.on('POST /emby/Sessions/Logout', { status: 204, text: '' });

  const jellyfinUsers: ServerUser[] = [
    { id: CAROL, name: 'carol', password: 'carol-pw' },
    { id: 'd'.repeat(32), name: 'dave', password: 'dave-pw' },
  ];
  quickConnectUser = null;
  quickConnectEnabled = true;
  jellyfin.on('GET /Users', { body: serverUsers(jellyfinUsers) });
  jellyfin.on('POST /Users/AuthenticateByName', authenticate(jellyfinUsers));
  jellyfin.on('POST /Sessions/Logout', { status: 204, text: '' });
  jellyfin.on('POST /QuickConnect/Initiate', () =>
    quickConnectEnabled
      ? { body: { Secret: 'secret-1', Code: '123456', Authenticated: false } }
      : { status: 401, text: 'Quick connect is disabled' },
  );
  jellyfin.on('GET /QuickConnect/Connect', (call) =>
    call.query.get('Secret') === 'secret-1'
      ? { body: { Authenticated: quickConnectUser !== null } }
      : { status: 404, text: 'Unknown' },
  );
  jellyfin.on('POST /Users/AuthenticateWithQuickConnect', () => {
    const user = jellyfinUsers.find((u) => u.id === quickConnectUser);
    return user === undefined
      ? { status: 400, text: 'Unknown secret' }
      : { body: { User: { Id: user.id, Name: user.name }, AccessToken: `token-${user.name}` } };
  });

  app = buildApp({
    database,
    dataDir: temp.path,
    dispatcher: agent,
    now: clock.now,
    version: '1.4.0',
    ...noDns,
  });
  await createUser(database, { email: 'admin@example.com', password: PASSWORD });
  applyServicePatch(database.db, 'emby', { url: EMBY, apiKey: 'emby-key' });
  applyServicePatch(database.db, 'jellyfin', { url: JELLYFIN, apiKey: 'jellyfin-key' });
  admin = new TestBrowser(() => app);
  expect((await admin.login({ email: 'admin@example.com', password: PASSWORD })).statusCode).toBe(
    200,
  );
});

afterEach(async () => {
  await app.close();
  await agent.close();
  temp.remove();
});

async function candidates(service: 'emby' | 'jellyfin') {
  const response = await admin.get(`/api/admin/users/${service}/import`);
  expect(response.statusCode).toBe(200);
  return response.json<MediaCandidatesResponse>().users;
}

async function listUsers(): Promise<ManagedUser[]> {
  return (await admin.get('/api/admin/users')).json<UserListResponse>().users;
}

async function enableLogin(service: 'emby' | 'jellyfin') {
  const response = await admin.post(`/api/admin/users/${service}/settings`, {
    loginEnabled: true,
  });
  expect(response.statusCode).toBe(200);
}

async function importUsers(service: 'emby' | 'jellyfin', userIds: string[]) {
  const response = await admin.post(`/api/admin/users/${service}/import`, {
    userIds,
    permissions: { [service]: 'personal' },
  });
  expect(response.statusCode).toBe(200);
  return response.json<{ created: number; updated: number }>();
}

async function visitor(): Promise<TestBrowser> {
  const browser = new TestBrowser(() => app);
  await browser.fetchCsrf();
  return browser;
}

describe('import', () => {
  it('utilisateurs actifs du serveur ; compte relié par l’admin (lot 8.2) vu comme importé', async () => {
    database.db
      .update(users)
      .set({ embyUserId: BOB })
      .where(eq(users.email, 'admin@example.com'))
      .run();
    expect(await candidates('emby')).toEqual([
      { id: ALICE, name: 'Alice', admin: true, state: 'new', accountId: null },
      { id: BOB, name: 'bob', admin: false, state: 'imported', accountId: 1 },
    ]);
  });

  it('crée les comptes avec les droits choisis, puis met à jour le nom sans toucher aux droits', async () => {
    // L'utilisateur désactivé est ignoré malgré la demande.
    expect(await importUsers('emby', [ALICE, GONE])).toEqual({ created: 1, updated: 0 });
    const alice = (await listUsers()).find((u) => u.email === `emby-${ALICE}@emby.invalid`);
    expect(alice).toMatchObject({
      displayName: 'Alice',
      role: 'user',
      permissions: { emby: 'personal' },
      embyUserId: ALICE,
      hasPassword: false,
    });

    database.db
      .update(users)
      .set({ displayName: 'Ancien' })
      .where(eq(users.embyUserId, ALICE))
      .run();
    const again = await admin.post('/api/admin/users/emby/import', {
      userIds: [ALICE.toUpperCase()],
      role: 'admin',
    });
    expect(again.json()).toEqual({ created: 0, updated: 1 });
    expect((await listUsers()).find((u) => u.embyUserId === ALICE)).toMatchObject({
      displayName: 'Alice',
      role: 'user',
      permissions: { emby: 'personal' },
    });
  });

  it('service non configuré ou injoignable ; réservé aux admins', async () => {
    emby.on('GET /emby/Users', { status: 500, text: 'boom' });
    expect((await admin.get('/api/admin/users/emby/import')).json()).toMatchObject({
      code: 'SERVICE_UNREACHABLE',
      service: 'emby',
    });
    applyServicePatch(database.db, 'jellyfin', { url: '', apiKey: '' });
    expect((await admin.get('/api/admin/users/jellyfin/import')).json()).toMatchObject({
      code: 'SERVICE_NOT_CONFIGURED',
    });

    await createUser(database, { email: 'u@example.com', password: PASSWORD, role: 'user' });
    const user = new TestBrowser(() => app);
    await user.login({ email: 'u@example.com', password: PASSWORD });
    expect((await user.get('/api/admin/users/emby/import')).statusCode).toBe(403);
    expect((await user.post('/api/admin/users/emby/import', { userIds: [ALICE] })).statusCode).toBe(
      403,
    );
    expect(
      (await user.post('/api/admin/users/jellyfin/settings', { loginEnabled: true })).statusCode,
    ).toBe(403);
  });

  it('un utilisateur du serveur ne se relie qu’à un seul compte', async () => {
    await importUsers('emby', [ALICE]);
    const response = await admin.post('/api/admin/users/1/save', { embyUserId: ALICE });
    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({ code: 'MEDIA_USER_TAKEN', service: 'emby' });
    // Le compte déjà relié peut se réenregistrer avec le même utilisateur.
    const self = (await listUsers()).find((u) => u.embyUserId === ALICE);
    expect(
      (await admin.post(`/api/admin/users/${String(self?.id)}/save`, { embyUserId: ALICE }))
        .statusCode,
    ).toBe(200);
  });
});

describe('connexion avec Emby', () => {
  async function bootstrap(browser: TestBrowser): Promise<BootstrapResponse> {
    return (await browser.get('/api/bootstrap')).json<BootstrapResponse>();
  }

  it('désactivée par défaut ; bouton annoncé une fois activée', async () => {
    const browser = await visitor();
    expect(await bootstrap(browser)).toMatchObject({ embyLogin: false, jellyfinLogin: false });
    const refused = await browser.post('/api/auth/emby/login', {
      username: 'Alice',
      password: 'alice-pw',
    });
    expect(refused.statusCode).toBe(403);
    expect(refused.json()).toMatchObject({ code: 'MEDIA_LOGIN_DISABLED', service: 'emby' });
    expect(emby.callsTo('POST /emby/Users/AuthenticateByName')).toHaveLength(0);
    await enableLogin('emby');
    expect(await bootstrap(browser)).toMatchObject({ embyLogin: true, jellyfinLogin: false });
  });

  it('session ouverte pour un compte importé ; jeton fermé aussitôt, jamais gardé', async () => {
    await importUsers('emby', [ALICE]);
    await enableLogin('emby');
    const browser = await visitor();
    const response = await browser.post('/api/auth/emby/login', {
      username: 'alice',
      password: 'alice-pw',
      remember: true,
    });
    expect(response.statusCode).toBe(200);
    const body = response.json<{ user: { displayName: string }; csrfToken: string }>();
    expect(body.user.displayName).toBe('Alice');
    browser.csrf = body.csrfToken;
    expect((await bootstrap(browser)).user?.displayName).toBe('Alice');

    // Hubarr s'annonce comme client, sans la clé d'API du service.
    const [call] = emby.callsTo('POST /emby/Users/AuthenticateByName');
    expect(call?.headers['x-emby-authorization']).toMatch(
      /^MediaBrowser Client="Hubarr", Device="Hubarr", DeviceId="hubarr-[0-9a-f-]{36}", Version="1\.4\.0"$/,
    );
    expect(call?.headers['x-emby-token']).toBeUndefined();
    expect(call?.body).toEqual({ Username: 'alice', Pw: 'alice-pw' });
    const [logout] = emby.callsTo('POST /emby/Sessions/Logout');
    expect(logout?.headers['x-emby-authorization']).toContain('Token="token-Alice"');

    const row = database.db.select().from(users).where(eq(users.embyUserId, ALICE)).get();
    expect(row?.lastLoginAt).not.toBeNull();
    const dump = JSON.stringify(database.sqlite.prepare('select * from session').all());
    expect(dump + JSON.stringify(row)).not.toContain('token-Alice');
    // Ni le mot de passe ni le jeton dans le journal d'activité.
    const audit = JSON.stringify(database.sqlite.prepare('select * from audit_log').all());
    expect(audit).toContain('auth.emby_login');
    expect(audit).not.toContain('alice-pw');
  });

  it('mot de passe faux, compte non importé, désactivé ou relié deux fois : même refus', async () => {
    await importUsers('emby', [ALICE]);
    await enableLogin('emby');
    const browser = await visitor();
    const attempts = [
      { username: 'alice', password: 'faux' },
      // Identifiants valides sur Emby, mais compte non importé.
      { username: 'bob', password: '' },
      { username: 'ancien', password: 'x' },
      { username: 'inconnu', password: 'x' },
    ];
    for (const attempt of attempts) {
      const response = await browser.post('/api/auth/emby/login', attempt);
      expect(response.statusCode).toBe(401);
      expect(response.json()).toEqual({ code: 'INVALID_CREDENTIALS' });
    }
    // Le jeton ouvert pour bob est fermé malgré le refus.
    expect(emby.callsTo('POST /emby/Sessions/Logout')).toHaveLength(1);

    database.db
      .insert(users)
      .values({ email: 'double@example.com', passwordHash: '', embyUserId: ALICE })
      .run();
    const ambiguous = await browser.post('/api/auth/emby/login', {
      username: 'alice',
      password: 'alice-pw',
    });
    expect(ambiguous.json()).toEqual({ code: 'INVALID_CREDENTIALS' });
    expect((await bootstrap(browser)).user).toBeNull();
  });

  it('compte protégé relié (mot de passe, admin aussi relié à Plex) : pas de session (#243)', async () => {
    await importUsers('emby', [ALICE]);
    await enableLogin('emby');
    const browser = await visitor();
    const login = () =>
      browser.post('/api/auth/emby/login', { username: 'alice', password: 'alice-pw' });
    const set = (values: Partial<typeof users.$inferInsert>) =>
      database.db.update(users).set(values).where(eq(users.embyUserId, ALICE)).run();

    set({ passwordHash: 'argon2-hash' });
    for (const role of ['user', 'admin'] as const) {
      set({ role });
      const refused = await login();
      expect(refused.statusCode).toBe(403);
      expect(refused.json()).toEqual({ code: 'MEDIA_LOGIN_PROTECTED', service: 'emby' });
    }
    set({ passwordHash: '', plexId: 'plex-1' });
    expect((await login()).json()).toEqual({ code: 'MEDIA_LOGIN_PROTECTED', service: 'emby' });
    expect((await bootstrap(browser)).user).toBeNull();

    // Admin importé d'Emby, sans autre moyen de connexion : session ouverte.
    set({ plexId: null });
    const admitted = await login();
    expect(admitted.statusCode).toBe(200);
    expect(admitted.json()).toMatchObject({ user: { role: 'admin' } });
  });

  it('essais limités comme la connexion locale ; serveur injoignable', async () => {
    await enableLogin('emby');
    const browser = await visitor();
    for (let i = 0; i < 5; i += 1) {
      await browser.post('/api/auth/emby/login', { username: 'alice', password: 'faux' });
    }
    const throttled = await browser.post('/api/auth/emby/login', {
      username: 'Alice',
      password: 'alice-pw',
    });
    expect(throttled.statusCode).toBe(429);
    expect(throttled.json()).toMatchObject({ code: 'LOGIN_THROTTLED' });
    expect(emby.callsTo('POST /emby/Users/AuthenticateByName')).toHaveLength(5);

    emby.on('POST /emby/Users/AuthenticateByName', { status: 500, text: 'boom' });
    const down = await browser.post('/api/auth/emby/login', { username: 'bob', password: '' });
    expect(down.statusCode).toBe(502);
    expect(down.json()).toMatchObject({ code: 'UPSTREAM_ERROR', service: 'emby' });
  });
});

describe('connexion avec Jellyfin', () => {
  it('identifiant et mot de passe : en-tête Authorization du client', async () => {
    await importUsers('jellyfin', [CAROL]);
    await enableLogin('jellyfin');
    const browser = await visitor();
    const response = await browser.post('/api/auth/jellyfin/login', {
      username: 'carol',
      password: 'carol-pw',
    });
    expect(response.statusCode).toBe(200);
    const [call] = jellyfin.callsTo('POST /Users/AuthenticateByName');
    expect(call?.headers.authorization).toMatch(/^MediaBrowser Client="Hubarr"/);
    expect(call?.headers.authorization).not.toContain('jellyfin-key');
    expect(jellyfin.callsTo('POST /Sessions/Logout')[0]?.headers.authorization).toContain(
      'Token="token-carol"',
    );
  });

  it('Quick Connect : code, attente, approbation, session ouverte une seule fois', async () => {
    await importUsers('jellyfin', [CAROL]);
    await enableLogin('jellyfin');
    const browser = await visitor();
    const started = await browser.post('/api/auth/jellyfin/quick-connect');
    expect(started.statusCode).toBe(200);
    expect(started.json()).toEqual({
      code: '123456',
      expiresAt: new Date(clock.now() + 600_000).toISOString(),
    });
    // Le secret reste côté serveur.
    expect(started.body).not.toContain('secret-1');

    expect((await browser.post('/api/auth/jellyfin/quick-connect/check', {})).json()).toEqual({
      status: 'pending',
    });
    quickConnectUser = CAROL;
    const done = await browser.post('/api/auth/jellyfin/quick-connect/check', { remember: true });
    expect(done.statusCode).toBe(200);
    expect(done.json()).toMatchObject({ status: 'done', user: { displayName: 'carol' } });
    expect(jellyfin.callsTo('POST /Sessions/Logout')).toHaveLength(1);
    browser.csrf = done.json<{ csrfToken: string }>().csrfToken;
    const again = await browser.post('/api/auth/jellyfin/quick-connect/check', {});
    expect(again.json()).toMatchObject({ code: 'QUICK_CONNECT_EXPIRED' });
  });

  it('Quick Connect : compte non importé, code expiré, Quick Connect désactivé', async () => {
    await enableLogin('jellyfin');
    const browser = await visitor();
    await browser.post('/api/auth/jellyfin/quick-connect');
    quickConnectUser = CAROL;
    const unknown = await browser.post('/api/auth/jellyfin/quick-connect/check', {});
    expect(unknown.statusCode).toBe(403);
    expect(unknown.json()).toMatchObject({ code: 'MEDIA_ACCOUNT_UNKNOWN', service: 'jellyfin' });

    quickConnectUser = null;
    await browser.post('/api/auth/jellyfin/quick-connect');
    clock.advance(601_000);
    expect((await browser.post('/api/auth/jellyfin/quick-connect/check', {})).json()).toMatchObject(
      { code: 'QUICK_CONNECT_EXPIRED' },
    );

    quickConnectEnabled = false;
    const disabled = await browser.post('/api/auth/jellyfin/quick-connect');
    expect(disabled.statusCode).toBe(403);
    expect(disabled.json()).toMatchObject({ code: 'QUICK_CONNECT_DISABLED' });
  });

  it('Quick Connect : compte relié protégé par un mot de passe refusé (#243)', async () => {
    await importUsers('jellyfin', [CAROL]);
    await enableLogin('jellyfin');
    database.db
      .update(users)
      .set({ passwordHash: 'argon2-hash' })
      .where(eq(users.jellyfinUserId, CAROL))
      .run();
    const browser = await visitor();
    await browser.post('/api/auth/jellyfin/quick-connect');
    quickConnectUser = CAROL;
    const refused = await browser.post('/api/auth/jellyfin/quick-connect/check', {});
    expect(refused.statusCode).toBe(403);
    expect(refused.json()).toEqual({ code: 'MEDIA_LOGIN_PROTECTED', service: 'jellyfin' });
  });

  it('pas de Quick Connect pour Emby', async () => {
    await enableLogin('emby');
    const browser = await visitor();
    expect((await browser.post('/api/auth/emby/quick-connect')).statusCode).toBe(404);
  });
});
