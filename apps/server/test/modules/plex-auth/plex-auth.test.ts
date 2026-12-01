// SPDX-License-Identifier: AGPL-3.0-or-later
// Comptes Plex (lot 7) : lecture XML de `/api/users`, utilisateurs
// importables, import (création, liaison, mise à jour, avatar), réglage,
// connexion par PIN et ses refus, mot de passe local absent.

import type {
  BootstrapResponse,
  ManagedUser,
  PlexCandidatesResponse,
  UserListResponse,
} from '@hubarr/shared';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { MockAgent } from 'undici';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../../src/app';
import type { AppDatabase } from '../../../src/db/client';
import { users } from '../../../src/db/schema';
import { parseSharedUsers, plexAuthUrl } from '../../../src/integrations/plex-tv/client';
import { applyServicePatch, readServiceConfig } from '../../../src/modules/services/config';
import {
  TestBrowser,
  createClock,
  createTempDir,
  createTestDatabase,
  createUser,
} from '../../helpers';
import { noDns } from '../movies/radarr-env';
import { fakeUpstream, type FakeUpstream } from '../torrents/torrent-env';

const PLEX = 'http://plex.test:32400';
const PLEX_TV = 'https://plex.tv';
const ASSETS = 'https://assets.plex.tv';
const MACHINE = 'machine-hubarr';
const SERVER_TOKEN = 'server-token';
const PASSWORD = 'password-1';
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);

const OWNER = {
  id: 1,
  username: 'owner',
  title: 'Owner',
  email: 'admin@example.com',
  thumb: `${PLEX_TV}/users/owner/avatar`,
};

/** Ressources du propriétaire : son serveur, un serveur partagé, un lecteur. */
const OWNER_RESOURCES = [
  { name: 'Téléphone', clientIdentifier: 'player-1', provides: 'client,player', owned: true },
  {
    name: 'Salon',
    clientIdentifier: MACHINE,
    provides: 'server',
    owned: true,
    accessToken: 'owned-token',
    connections: [
      { uri: 'https://relay.plex.direct:8443', local: false, relay: true },
      { uri: 'https://1-2-3-4.abc.plex.direct:32400', local: false, relay: false },
      { uri: 'http://192.168.1.10:32400', local: true, relay: false },
      { uri: 'ftp://ailleurs', local: true, relay: false },
    ],
  },
  {
    name: 'Chez un ami',
    clientIdentifier: 'friend-machine',
    provides: 'server',
    owned: false,
    accessToken: 'shared-token',
    connections: [{ uri: 'https://5-6-7-8.def.plex.direct:32400', local: false, relay: false }],
  },
];

const USERS_XML = `<?xml version="1.0" encoding="UTF-8"?>
<MediaContainer friendlyName="myPlex" identifier="com.plexapp.plugins.myplex" size="4">
  <User id="101" title="Carol &amp; Co" username="carol" email="Carol@Example.com" thumb="${PLEX_TV}/users/carol/avatar" home="0">
    <Server id="9" machineIdentifier="${MACHINE}" name="Hubarr" owned="0"/>
  </User>
  <User id="102" title="Dave" username="" email="" thumb="" home="1">
    <Server id="10" machineIdentifier="${MACHINE}" name="Hubarr"/>
  </User>
  <User id="103" title="Erin" username="erin" email="erin@example.com">
    <Server id="11" machineIdentifier="other-machine" name="Ailleurs"/>
  </User>
  <User id="1" title="Owner" username="owner" email="admin@example.com"/>
</MediaContainer>`;

describe('parseSharedUsers', () => {
  it('lit les comptes et leurs serveurs, entités décodées', () => {
    const parsed = parseSharedUsers(USERS_XML);
    expect(parsed.map((u) => u.id)).toEqual(['101', '102', '103', '1']);
    expect(parsed[0]).toMatchObject({
      title: 'Carol & Co',
      username: 'carol',
      email: 'Carol@Example.com',
      servers: [MACHINE],
    });
    // Utilisateur géré de Plex Home : ni nom d'utilisateur ni adresse.
    expect(parsed[1]).toMatchObject({ username: 'Dave', email: null, thumb: null });
    expect(parsed[3]?.servers).toEqual([]);
  });

  it('ignore un élément sans identifiant numérique et ne lève jamais', () => {
    expect(parseSharedUsers('<User id="x" title="?"/><broken')).toEqual([]);
    expect(parseSharedUsers('')).toEqual([]);
  });

  it("page d'autorisation avec l'identifiant client et le code", () => {
    const url = plexAuthUrl('client-1', 'CODE');
    expect(url.startsWith('https://app.plex.tv/auth#?')).toBe(true);
    expect(url).toContain('clientID=client-1');
    expect(url).toContain('code=CODE');
  });
});

let database: AppDatabase;
let agent: MockAgent;
let app: FastifyInstance;
let admin: TestBrowser;
let plex: FakeUpstream;
let plexTv: FakeUpstream;
let temp: ReturnType<typeof createTempDir>;
let clock: ReturnType<typeof createClock>;
/** Compte que le prochain PIN autorise (jeton `user-<id>`). */
let pinUser: number | null;

function accountFor(token: string | undefined) {
  if (token === SERVER_TOKEN || token === 'user-1') return OWNER;
  if (token === 'user-101')
    return { id: 101, username: 'carol', title: 'Carol', email: 'carol@example.com', thumb: null };
  if (token === 'user-103')
    return { id: 103, username: 'erin', title: 'Erin', email: 'erin@example.com', thumb: null };
  return null;
}

beforeEach(async () => {
  temp = createTempDir();
  clock = createClock();
  database = await createTestDatabase();
  agent = new MockAgent();
  agent.disableNetConnect();
  plex = fakeUpstream(agent, PLEX);
  plexTv = fakeUpstream(agent, PLEX_TV);
  agent
    .get(ASSETS)
    .intercept({ path: () => true })
    .reply(200, PNG, { headers: { 'content-type': 'image/png' } })
    .persist();
  plex.on('GET /', { body: { MediaContainer: { machineIdentifier: MACHINE } } });
  plexTv.on('GET /api/v2/user', (call) => {
    const found = accountFor(call.headers['x-plex-token']);
    return found === null ? { status: 401, text: 'Unauthorized' } : { body: found };
  });
  plexTv.on('GET /api/users', (call) =>
    call.headers['x-plex-token'] === SERVER_TOKEN
      ? { text: USERS_XML }
      : { status: 401, text: 'Unauthorized' },
  );
  plexTv.on('GET /users/carol/avatar', {
    status: 302,
    text: '',
    headers: { location: `${ASSETS}/avatars/carol.png` },
  });
  plexTv.on('GET /users/owner/avatar', {
    status: 302,
    text: '',
    headers: { location: `${ASSETS}/avatars/owner.png` },
  });
  plexTv.on('POST /api/v2/pins', { body: { id: 42, code: 'ABCD', expiresIn: 900 } });
  plexTv.on('GET /api/v2/pins/42', () => ({
    body: { id: 42, authToken: pinUser === null ? null : `user-${String(pinUser)}` },
  }));
  plexTv.on('GET /api/v2/resources', (call) => {
    const token = call.headers['x-plex-token'];
    if (token === 'user-1') return { body: OWNER_RESOURCES };
    return {
      body: [
        { clientIdentifier: 'player-1', provides: 'player' },
        {
          clientIdentifier: token === 'user-101' ? MACHINE : 'other-machine',
          provides: 'server',
        },
      ],
    };
  });
  pinUser = null;

  app = buildApp({
    database,
    dataDir: temp.path,
    dispatcher: agent,
    now: clock.now,
    ...noDns,
  });
  await createUser(database, { email: 'admin@example.com', password: PASSWORD });
  applyServicePatch(database.db, 'plex', { url: PLEX, apiKey: SERVER_TOKEN });
  admin = new TestBrowser(() => app);
  const login = await admin.login({ email: 'admin@example.com', password: PASSWORD });
  expect(login.statusCode).toBe(200);
});

afterEach(async () => {
  await app.close();
  await agent.close();
  temp.remove();
});

async function candidates(): Promise<PlexCandidatesResponse['users']> {
  const response = await admin.get('/api/admin/users/plex');
  expect(response.statusCode).toBe(200);
  return response.json<PlexCandidatesResponse>().users;
}

async function listUsers(): Promise<ManagedUser[]> {
  return (await admin.get('/api/admin/users')).json<UserListResponse>().users;
}

async function enableLogin(enabled = true) {
  const response = await admin.post('/api/admin/users/plex/settings', { loginEnabled: enabled });
  expect(response.statusCode).toBe(200);
}

describe('import', () => {
  it("propose le propriétaire et les utilisateurs du serveur, pas ceux d'un autre", async () => {
    const list = await candidates();
    expect(list.map((u) => [u.plexId, u.state, u.owner])).toEqual([
      ['1', 'linkable', true],
      ['101', 'new', false],
      ['102', 'new', false],
    ]);
    // Jeton du service sur plex.tv, identifiant client stable.
    const [first] = plexTv.callsTo('GET /api/users');
    expect(first?.headers['x-plex-token']).toBe(SERVER_TOKEN);
    const clientId = first?.headers['x-plex-client-identifier'];
    expect(clientId).toMatch(/^[0-9a-f-]{36}$/);
    await candidates();
    expect(plexTv.callsTo('GET /api/users')[1]?.headers['x-plex-client-identifier']).toBe(clientId);
  });

  it('crée, lie et met à jour ; droits choisis pour les seuls comptes créés', async () => {
    const response = await admin.post('/api/admin/users/plex/import', {
      plexIds: ['1', '101', '102', '103'],
      role: 'user',
      permissions: { plex: 'read' },
    });
    expect(response.statusCode).toBe(200);
    // Erin (autre serveur) est ignorée malgré la demande.
    expect(response.json()).toEqual({ created: 2, updated: 0, linked: 1 });

    const list = await listUsers();
    const owner = list.find((u) => u.email === 'admin@example.com');
    expect(owner).toMatchObject({ role: 'admin', plexUsername: 'owner', hasPassword: true });
    // L'avatar de Plex est repris (redirection vers assets.plex.tv suivie).
    expect(owner?.avatarUrl).toMatch(/^api\/profil\/avatar\/file\//);
    const carol = list.find((u) => u.email === 'carol@example.com');
    expect(carol).toMatchObject({
      displayName: 'Carol & Co',
      role: 'user',
      permissions: { plex: 'read' },
      plexUsername: 'carol',
      hasPassword: false,
    });
    expect(carol?.avatarUrl).not.toBeNull();
    const dave = list.find((u) => u.email === 'plex-102@plex.invalid');
    expect(dave).toMatchObject({ displayName: 'Dave', avatarUrl: null, hasPassword: false });

    // Ré-import : nom mis à jour, droits inchangés.
    database.db.update(users).set({ displayName: 'Ancien' }).where(eq(users.plexId, '101')).run();
    const again = await admin.post('/api/admin/users/plex/import', {
      plexIds: ['101'],
      role: 'admin',
      permissions: {},
    });
    expect(again.json()).toEqual({ created: 0, updated: 1, linked: 0 });
    const updated = (await listUsers()).find((u) => u.plexUsername === 'carol');
    expect(updated).toMatchObject({
      displayName: 'Carol & Co',
      role: 'user',
      permissions: { plex: 'read' },
    });
    expect((await candidates()).find((u) => u.plexId === '101')?.state).toBe('imported');
  });

  it('ne remplace pas un avatar choisi dans le profil', async () => {
    await admin.post('/api/admin/users/plex/import', { plexIds: ['101'] });
    database.db
      .update(users)
      .set({ avatarFile: '5-abcdef01.png', plexThumb: null })
      .where(eq(users.plexId, '101'))
      .run();
    await admin.post('/api/admin/users/plex/import', { plexIds: ['101'] });
    const row = database.db.select().from(users).where(eq(users.plexId, '101')).get();
    expect(row?.avatarFile).toBe('5-abcdef01.png');
  });

  it('Plex non configuré ou injoignable', async () => {
    plex.on('GET /', { status: 500, text: 'boom' });
    const down = await admin.get('/api/admin/users/plex');
    expect(down.statusCode).toBe(502);
    expect(down.json()).toMatchObject({ code: 'SERVICE_UNREACHABLE', service: 'plex' });
    applyServicePatch(database.db, 'plex', { url: '', apiKey: '' });
    expect((await admin.get('/api/admin/users/plex')).json()).toMatchObject({
      code: 'SERVICE_NOT_CONFIGURED',
    });
  });

  it('réservé aux admins', async () => {
    await createUser(database, { email: 'u@example.com', password: PASSWORD, role: 'user' });
    const user = new TestBrowser(() => app);
    await user.login({ email: 'u@example.com', password: PASSWORD });
    expect((await user.get('/api/admin/users/plex')).statusCode).toBe(403);
    expect(
      (await user.post('/api/admin/users/plex/settings', { loginEnabled: true })).statusCode,
    ).toBe(403);
  });
});

describe('connexion avec Plex', () => {
  async function importCarol() {
    const response = await admin.post('/api/admin/users/plex/import', {
      plexIds: ['101'],
      permissions: { plex: 'read' },
    });
    expect(response.statusCode).toBe(200);
  }

  async function bootstrap(browser: TestBrowser): Promise<BootstrapResponse> {
    return (await browser.get('/api/bootstrap')).json<BootstrapResponse>();
  }

  it('désactivée par défaut ; bouton annoncé une fois activée', async () => {
    const visitor = new TestBrowser(() => app);
    expect((await bootstrap(visitor)).plexLogin).toBe(false);
    await visitor.fetchCsrf();
    expect((await visitor.post('/api/auth/plex/pin')).json()).toMatchObject({
      code: 'PLEX_LOGIN_DISABLED',
    });
    await enableLogin();
    expect((await bootstrap(visitor)).plexLogin).toBe(true);
  });

  it('PIN, attente, puis session ouverte pour un compte importé', async () => {
    await importCarol();
    await enableLogin();
    const visitor = new TestBrowser(() => app);
    await visitor.fetchCsrf();
    const pin = await visitor.post('/api/auth/plex/pin');
    expect(pin.statusCode).toBe(200);
    expect(pin.json<{ authUrl: string }>().authUrl).toContain('code=ABCD');

    expect((await visitor.post('/api/auth/plex/check', {})).json()).toEqual({
      status: 'pending',
    });
    pinUser = 101;
    const done = await visitor.post('/api/auth/plex/check', { remember: true });
    expect(done.statusCode).toBe(200);
    const body = done.json<{ status: string; user: { email: string }; csrfToken: string }>();
    expect(body).toMatchObject({ status: 'done', user: { email: 'carol@example.com' } });
    visitor.csrf = body.csrfToken;
    expect((await bootstrap(visitor)).user?.email).toBe('carol@example.com');
    // Le PIN ne sert qu'une fois.
    expect((await visitor.post('/api/auth/plex/check', {})).json()).toMatchObject({
      code: 'PLEX_PIN_EXPIRED',
    });
    // Le jeton de l'utilisateur n'est jamais conservé.
    const row = database.db.select().from(users).where(eq(users.plexId, '101')).get();
    expect(JSON.stringify(row)).not.toContain('user-101');
    expect(row?.lastLoginAt).not.toBeNull();
  });

  it('refuse un compte non importé, puis un compte sans accès au serveur', async () => {
    await enableLogin();
    const visitor = new TestBrowser(() => app);
    await visitor.fetchCsrf();
    await visitor.post('/api/auth/plex/pin');
    pinUser = 101;
    const unknown = await visitor.post('/api/auth/plex/check', {});
    expect(unknown.statusCode).toBe(403);
    expect(unknown.json()).toMatchObject({ code: 'PLEX_ACCOUNT_UNKNOWN' });

    // Erin a été importée par le passé, mais n'a plus accès au serveur.
    database.db
      .insert(users)
      .values({ email: 'erin@example.com', passwordHash: '', plexId: '103', role: 'user' })
      .run();
    await visitor.post('/api/auth/plex/pin');
    pinUser = 103;
    const noAccess = await visitor.post('/api/auth/plex/check', {});
    expect(noAccess.statusCode).toBe(403);
    expect(noAccess.json()).toMatchObject({ code: 'PLEX_NO_ACCESS' });
    expect((await bootstrap(visitor)).user).toBeNull();
  });

  it('PIN expiré', async () => {
    await importCarol();
    await enableLogin();
    const visitor = new TestBrowser(() => app);
    await visitor.fetchCsrf();
    await visitor.post('/api/auth/plex/pin');
    clock.advance(901_000);
    pinUser = 101;
    expect((await visitor.post('/api/auth/plex/check', {})).json()).toMatchObject({
      code: 'PLEX_PIN_EXPIRED',
    });
  });

  it('un compte sans mot de passe local ne se connecte pas par mot de passe', async () => {
    await importCarol();
    const visitor = new TestBrowser(() => app);
    for (const password of ['', 'x']) {
      const response = await visitor.login({ email: 'carol@example.com', password });
      expect(response.statusCode).toBe(password === '' ? 400 : 401);
    }
  });
});

describe('configuration du service Plex par le compte Plex', () => {
  it('PIN, attente, puis serveurs possédés seulement, jeton du compte oublié', async () => {
    const pin = await admin.post('/api/admin/settings/plex/pin');
    expect(pin.statusCode).toBe(200);
    expect(pin.json<{ authUrl: string }>().authUrl).toContain('code=ABCD');
    expect((await admin.post('/api/admin/settings/plex/servers')).json()).toEqual({
      status: 'pending',
    });

    pinUser = 1;
    const done = await admin.post('/api/admin/settings/plex/servers');
    expect(done.statusCode).toBe(200);
    expect(done.json()).toEqual({
      status: 'done',
      shared: 1,
      servers: [
        {
          id: MACHINE,
          name: 'Salon',
          accessToken: 'owned-token',
          // Locale, distante, relais ; adresse non HTTP écartée.
          connections: [
            { uri: 'http://192.168.1.10:32400', local: true, relay: false },
            { uri: 'https://1-2-3-4.abc.plex.direct:32400', local: false, relay: false },
            { uri: 'https://relay.plex.direct:8443', local: false, relay: true },
          ],
        },
      ],
    });
    expect(JSON.stringify(done.json())).not.toContain('user-1');
    // Le PIN ne sert qu'une fois.
    expect((await admin.post('/api/admin/settings/plex/servers')).json()).toMatchObject({
      code: 'PLEX_PIN_EXPIRED',
    });
    // Rien n'est enregistré tant que l'admin n'a pas validé le formulaire.
    const settings = await admin.get('/api/admin/settings');
    expect(JSON.stringify(settings.json())).not.toContain('owned-token');
  });

  it('PIN expiré, plex.tv injoignable', async () => {
    await admin.post('/api/admin/settings/plex/pin');
    clock.advance(901_000);
    expect((await admin.post('/api/admin/settings/plex/servers')).json()).toMatchObject({
      code: 'PLEX_PIN_EXPIRED',
    });
    plexTv.on('POST /api/v2/pins', { status: 503, text: 'down' });
    const down = await admin.post('/api/admin/settings/plex/pin');
    expect(down.statusCode).toBe(502);
    expect(down.json()).toMatchObject({ code: 'SERVICE_UNREACHABLE', service: 'plex' });
  });

  it('réservée aux admins ; la connexion avec Plex ne touche jamais au jeton du service', async () => {
    await createUser(database, { email: 'u@example.com', password: PASSWORD, role: 'user' });
    const user = new TestBrowser(() => app);
    await user.login({ email: 'u@example.com', password: PASSWORD });
    expect((await user.post('/api/admin/settings/plex/pin')).statusCode).toBe(403);
    expect((await user.post('/api/admin/settings/plex/servers')).statusCode).toBe(403);

    // Le propriétaire se connecte avec Plex : le jeton du service reste celui enregistré.
    await admin.post('/api/admin/users/plex/import', { plexIds: ['1'] });
    await enableLogin();
    const owner = new TestBrowser(() => app);
    await owner.fetchCsrf();
    await owner.post('/api/auth/plex/pin');
    plexTv.on('GET /api/v2/resources', {
      body: [{ clientIdentifier: MACHINE, provides: 'server', owned: true, accessToken: 'x' }],
    });
    pinUser = 1;
    expect((await owner.post('/api/auth/plex/check', {})).json()).toMatchObject({
      status: 'done',
    });
    expect(readServiceConfig(database.db, 'plex').apiKey).toBe(SERVER_TOKEN);
  });
});
