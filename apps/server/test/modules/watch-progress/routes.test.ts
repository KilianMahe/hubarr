// SPDX-License-Identifier: AGPL-3.0-or-later
// Suivi de lecture de Plex, d'Emby (lot 8.2) et de Jellyfin (lot 28) : gardes, vue personnelle
// (jeton du propriétaire ou d'un partage), liste légère des utilisateurs
// (historique de Plex, lot 26.1), lien Emby choisi par l'admin, jetons jamais
// renvoyés.

import type {
  MediaServerUsersResponse,
  ManagedUser,
  MyWatchProgress,
  WatchProgressUserDetail,
  WatchProgressUsers,
} from '@hubarr/shared';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { MockAgent } from 'undici';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../../src/app';
import type { AppDatabase } from '../../../src/db/client';
import { users } from '../../../src/db/schema';
import { applyServicePatch } from '../../../src/modules/services/config';
import {
  TestBrowser,
  createTempDir,
  createTestDatabase,
  createUser,
  grantPermissions,
} from '../../helpers';
import { noDns } from '../movies/radarr-env';
import { fakeUpstream, type FakeUpstream } from '../torrents/torrent-env';

const PLEX = 'http://plex.test:32400';
const PLEX_TV = 'https://plex.tv';
const EMBY = 'http://emby.test:8096';
const JELLYFIN = 'http://jellyfin.test:8096';
const JELLYFIN_AUTH = 'MediaBrowser Token="j-key"';
const MACHINE = 'machine-hubarr';
const SERVER_TOKEN = 'server-token';
const CAROL_TOKEN = 'carol-secret-token';
const PASSWORD = 'password-1';
const ALICE = 'a'.repeat(32);
const BOB = 'b'.repeat(32);

const SHARED_XML = `<?xml version="1.0" encoding="UTF-8"?>
<MediaContainer machineIdentifier="${MACHINE}" size="1">
  <SharedServer id="7" username="carol" userID="101" accessToken="${CAROL_TOKEN}" name="Salon"/>
</MediaContainer>`;

let temp: ReturnType<typeof createTempDir>;
let database: AppDatabase;
let agent: MockAgent;
let plex: FakeUpstream;
let plexTv: FakeUpstream;
let emby: FakeUpstream;
let jellyfin: FakeUpstream;
let app: FastifyInstance;
let admin: TestBrowser;
let adminId: number;
let carolId: number;

const now = () => Math.floor(Date.now() / 1000);

async function browserFor(email: string): Promise<TestBrowser> {
  const browser = new TestBrowser(() => app);
  const login = await browser.login({ email, password: PASSWORD });
  expect(login.statusCode).toBe(200);
  return browser;
}

beforeEach(async () => {
  temp = createTempDir();
  database = await createTestDatabase();
  agent = new MockAgent();
  agent.disableNetConnect();
  plex = fakeUpstream(agent, PLEX);
  plexTv = fakeUpstream(agent, PLEX_TV);
  emby = fakeUpstream(agent, EMBY);
  jellyfin = fakeUpstream(agent, JELLYFIN);

  plex.on('GET /', { body: { MediaContainer: { machineIdentifier: MACHINE } } });
  plexTv.on('GET /api/v2/user', (call) =>
    call.headers['x-plex-token'] === SERVER_TOKEN
      ? { body: { id: 1, username: 'owner', title: 'Owner', email: 'admin@example.com' } }
      : { status: 401, text: 'Unauthorized' },
  );
  plexTv.on(`GET /api/servers/${MACHINE}/shared_servers`, (call) =>
    call.headers['x-plex-token'] === SERVER_TOKEN
      ? { text: SHARED_XML }
      : { status: 401, text: 'Unauthorized' },
  );
  plex.on('GET /library/onDeck', (call) => {
    const token = call.headers['x-plex-token'];
    if (token === SERVER_TOKEN) {
      return {
        body: {
          MediaContainer: {
            Metadata: [
              {
                ratingKey: '10',
                type: 'movie',
                title: 'Orbite Basse',
                duration: 6_000_000,
                viewOffset: 3_000_000,
              },
            ],
          },
        },
      };
    }
    if (token === CAROL_TOKEN) {
      return {
        body: {
          MediaContainer: {
            Metadata: [
              {
                ratingKey: '21',
                type: 'episode',
                title: 'Pilote',
                grandparentTitle: 'Les Veilleurs',
                grandparentRatingKey: '20',
                parentIndex: 1,
                index: 2,
              },
            ],
          },
        },
      };
    }
    return { status: 401, text: 'Unauthorized' };
  });
  plex.on('GET /library/sections', {
    body: {
      MediaContainer: {
        Directory: [
          { key: '1', type: 'movie', title: 'Films' },
          { key: '2', type: 'show', title: 'Séries' },
        ],
      },
    },
  });
  plex.on('GET /library/sections/2/all', (call) => ({
    body: {
      MediaContainer: {
        Metadata: [
          {
            ratingKey: '20',
            title: 'Les Veilleurs',
            leafCount: 10,
            viewedLeafCount: call.headers['x-plex-token'] === CAROL_TOKEN ? 3 : 10,
          },
          // Commencée par Carol, absente de son « À suivre » : en pause.
          {
            ratingKey: '25',
            title: 'Brumes',
            leafCount: 8,
            viewedLeafCount: call.headers['x-plex-token'] === CAROL_TOKEN ? 2 : 0,
          },
        ],
      },
    },
  }));
  plex.on('GET /status/sessions/history/all', {
    body: {
      MediaContainer: {
        Metadata: [
          { accountID: 1, ratingKey: '10', viewedAt: now() - 3_600 },
          { accountID: 101, ratingKey: '21', viewedAt: now() - 7_200 },
          { accountID: 101, ratingKey: '21', viewedAt: now() - 86_400 },
          { accountID: 101, ratingKey: '99', viewedAt: now() - 90_000 },
          // Avant la période : la lecture s'arrête là.
          { accountID: 1, ratingKey: '10', viewedAt: now() - 40 * 86_400 },
        ],
      },
    },
  });
  plex.on('GET /library/metadata/10,21,99', {
    body: {
      MediaContainer: {
        Metadata: [
          { ratingKey: '10', duration: 6_000_000 },
          { ratingKey: '21', duration: 1_800_000 },
        ],
      },
    },
  });

  emby.on('GET /emby/Users', {
    body: [
      { Id: ALICE, Name: 'alice', LastActivityDate: '2026-12-01T20:00:00.0000000Z' },
      { Id: BOB, Name: 'bob' },
    ],
  });
  emby.on(`GET /emby/Users/${ALICE}/Items/Resume`, {
    body: {
      Items: [
        {
          Id: '3001',
          Type: 'Movie',
          Name: 'Le Phare des Brumes',
          RunTimeTicks: 60_000_000_000,
          UserData: { PlaybackPositionTicks: 12_000_000_000, PlayedPercentage: 20 },
        },
      ],
    },
  });
  emby.on(`GET /emby/Users/${BOB}/Items/Resume`, { body: { Items: [] } });
  emby.on('GET /emby/Shows/NextUp', (call) => ({
    body: {
      Items:
        call.query.get('UserId') === ALICE
          ? [
              {
                Id: '3002',
                Type: 'Episode',
                Name: 'La Relève',
                SeriesName: 'Marées',
                SeriesId: '3100',
              },
            ]
          : [],
    },
  }));
  emby.on(`GET /emby/Users/${ALICE}/Items`, {
    body: {
      Items: [
        { Id: '3100', Name: 'Marées', UserData: { PlayedPercentage: 50, UnplayedItemCount: 4 } },
        { Id: '3200', Name: 'Brumes', UserData: { PlayedPercentage: 30, UnplayedItemCount: 7 } },
      ],
    },
  });
  emby.on(`GET /emby/Users/${BOB}/Items`, { body: { Items: [] } });

  // Jellyfin : mêmes réponses qu'Emby, chemins de Jellyfin 10.9+ et jeton
  // `MediaBrowser` ; un autre en-tête est refusé.
  const jellyfinAuth =
    (respond: (call: { query: URLSearchParams }) => unknown) =>
    (call: { query: URLSearchParams; headers: Record<string, string> }) =>
      call.headers.authorization === JELLYFIN_AUTH
        ? { body: respond(call) }
        : { status: 401, text: 'Unauthorized' };
  jellyfin.on(
    'GET /Users',
    jellyfinAuth(() => [{ Id: ALICE, Name: 'alice' }]),
  );
  jellyfin.on(
    'GET /UserItems/Resume',
    jellyfinAuth((call) => ({
      Items:
        call.query.get('userId') === ALICE
          ? [
              {
                Id: 'f'.repeat(32),
                Type: 'Movie',
                Name: 'Film',
                UserData: { PlayedPercentage: 30, PlaybackPositionTicks: 5 },
              },
            ]
          : [],
    })),
  );
  jellyfin.on(
    'GET /Shows/NextUp',
    jellyfinAuth(() => ({ Items: [] })),
  );
  jellyfin.on(
    'GET /Items',
    jellyfinAuth((call) => ({
      Items:
        call.query.get('userId') === ALICE
          ? [
              {
                Id: 'e'.repeat(32),
                Type: 'Series',
                Name: 'Série',
                UserData: { PlayedPercentage: 50, UnplayedItemCount: 2 },
              },
            ]
          : [],
    })),
  );

  app = buildApp({ database, dataDir: temp.path, dispatcher: agent, ...noDns });
  adminId = await createUser(database, { email: 'admin@example.com', password: PASSWORD });
  carolId = await createUser(database, {
    email: 'carol@example.com',
    password: PASSWORD,
    role: 'user',
  });
  grantPermissions(database, carolId, { plex: 'read', emby: 'read' });
  database.db.update(users).set({ plexId: '1' }).where(eq(users.id, adminId)).run();
  database.db.update(users).set({ plexId: '101' }).where(eq(users.id, carolId)).run();
  applyServicePatch(database.db, 'plex', { url: PLEX, apiKey: SERVER_TOKEN });
  applyServicePatch(database.db, 'emby', { url: EMBY, apiKey: 'e-key' });
  applyServicePatch(database.db, 'jellyfin', { url: JELLYFIN, apiKey: 'j-key' });
  admin = await browserFor('admin@example.com');
});

afterEach(async () => {
  await app.close();
  await agent.close();
  temp.remove();
});

describe('gardes', () => {
  it('vue personnelle : droit de lecture (ou personnel) ; vue globale : écriture (#418)', async () => {
    const carol = await browserFor('carol@example.com');
    expect((await carol.get('/api/plex/progress/me')).statusCode).toBe(200);
    expect((await carol.get('/api/plex/progress/users')).statusCode).toBe(403);
    expect((await carol.get('/api/emby/progress/users')).statusCode).toBe(403);
    expect((await carol.get('/api/admin/users/emby')).statusCode).toBe(403);
    grantPermissions(database, carolId, { plex: 'write', emby: 'read' });
    expect((await carol.get('/api/plex/progress/users')).statusCode).not.toBe(403);
    expect((await carol.get('/api/emby/progress/users')).statusCode).toBe(403);
    expect((await carol.get('/api/admin/users/emby')).statusCode).toBe(403);
    grantPermissions(database, carolId, {});
    expect((await carol.get('/api/plex/progress/me')).statusCode).toBe(403);
  });

  it('niveau personnel : son suivi, ses affiches et l’aperçu rapide, rien du serveur', async () => {
    grantPermissions(database, carolId, { plex: 'personal', emby: 'personal' });
    const carol = await browserFor('carol@example.com');
    for (const service of ['plex', 'emby']) {
      expect((await carol.get(`/api/${service}/progress/me`)).statusCode).toBe(200);
      expect((await carol.get(`/api/${service}/image?item=1`)).statusCode).not.toBe(403);
      expect((await carol.get(`/api/${service}/quicklook/1`)).statusCode).not.toBe(403);
      for (const path of ['activity', 'latest', 'progress/users']) {
        expect((await carol.get(`/api/${service}/${path}`)).statusCode).toBe(403);
      }
    }
    for (const path of ['libraries', 'summary', 'locate?title=x']) {
      expect((await carol.get(`/api/plex/${path}`)).statusCode).toBe(403);
    }
    // Page Activité : aucune lecture du serveur pour un compte au niveau personnel.
    const history = await carol.get('/api/activite/historique');
    expect(history.statusCode).toBe(200);
    expect(history.json<{ rows: unknown[] }>().rows).toEqual([]);
  });
});

describe('Plex', () => {
  it('propriétaire : son jeton de service ; « Reprendre » rempli', async () => {
    const mine = (await admin.get('/api/plex/progress/me')).json<MyWatchProgress>();
    expect(mine).toMatchObject({ linked: true, available: true, nextUp: [] });
    expect(mine.resume).toEqual([
      expect.objectContaining({ id: '10', title: 'Orbite Basse', progressPercent: 50 }),
    ]);
  });

  it('utilisateur partagé : jeton lu sur plex.tv, jamais renvoyé', async () => {
    const carol = await browserFor('carol@example.com');
    const response = await carol.get('/api/plex/progress/me');
    expect(response.body).not.toContain(CAROL_TOKEN);
    const mine = response.json<MyWatchProgress>();
    expect(mine.resume).toEqual([]);
    expect(mine.nextUp).toEqual([
      expect.objectContaining({ id: '21', seriesName: 'Les Veilleurs', episodeCode: 'S01E02' }),
    ]);
    // Séries lues avec son propre jeton ; « Les Veilleurs » est dans « À suivre » :
    // seule « Brumes » est en pause.
    expect(mine.nextUp[0]?.seriesId).toBe('20');
    expect(mine.paused).toEqual([expect.objectContaining({ id: '25', remaining: 6, percent: 25 })]);
    // Jetons gardés en mémoire : plex.tv n'est relu qu'une fois.
    await carol.get('/api/plex/progress/me');
    expect(plexTv.callsTo(`GET /api/servers/${MACHINE}/shared_servers`)).toHaveLength(1);
  });

  it('compte sans Plex, ou compte Plex sans accès au serveur → non relié', async () => {
    database.db.update(users).set({ plexId: null }).where(eq(users.id, adminId)).run();
    expect((await admin.get('/api/plex/progress/me')).json<MyWatchProgress>()).toEqual({
      linked: false,
      available: true,
      resume: [],
      nextUp: [],
      paused: [],
    });
    database.db.update(users).set({ plexId: '999' }).where(eq(users.id, adminId)).run();
    expect((await admin.get('/api/plex/progress/me')).json<MyWatchProgress>().linked).toBe(false);
  });

  it('liste légère : utilisateurs et historique sur 30 jours, sans lire leur suivi', async () => {
    const response = await admin.get('/api/plex/progress/users');
    expect(response.body).not.toContain(CAROL_TOKEN);
    expect(response.body).not.toContain(SERVER_TOKEN);
    const list = response.json<WatchProgressUsers>();
    expect(list.history).toEqual({
      days: 30,
      plays: 4,
      watchTimeMs: 6_000_000 + 2 * 1_800_000,
      viewers: 2,
      truncated: false,
    });
    expect(list.users.map((user) => user.name)).toEqual(['carol', 'Owner']);
    const [carol, owner] = list.users;
    expect(carol).toEqual({
      id: '101',
      name: 'carol',
      account: { id: carolId, displayName: 'carol@example.com' },
      lastActivityAt: expect.any(String) as unknown,
      plays: 3,
      watchTimeMs: 3_600_000,
    });
    // Dernière activité : la lecture la plus récente de l'historique (il y a 2 h).
    const age = Date.now() - Date.parse(carol?.lastActivityAt ?? '');
    expect(age).toBeGreaterThanOrEqual(7_200_000 - 5_000);
    expect(age).toBeLessThan(7_200_000 + 5_000);
    expect(owner).toMatchObject({ id: '1', plays: 1, watchTimeMs: 6_000_000 });
    // Mesure : aucun appel de suivi par utilisateur (auparavant, pour ces deux
    // utilisateurs, 2 « onDeck », 2 lectures des bibliothèques et 2 de leurs séries).
    expect(plex.callsTo('GET /library/onDeck')).toHaveLength(0);
    expect(plex.callsTo('GET /library/sections')).toHaveLength(0);
    expect(plex.callsTo('GET /library/sections/2/all')).toHaveLength(0);
    // Gardée quelques minutes : l'historique n'est relu qu'une fois.
    await admin.get('/api/plex/progress/users');
    expect(plex.callsTo('GET /status/sessions/history/all')).toHaveLength(1);
  });

  it('page d’un utilisateur : résumé, titres, jeton jamais renvoyé ; inconnu → 404', async () => {
    const response = await admin.get('/api/plex/progress/users/101');
    expect(response.body).not.toContain(CAROL_TOKEN);
    const detail = response.json<WatchProgressUserDetail>();
    expect(detail.days).toBe(30);
    expect(detail.user).toMatchObject({ id: '101', name: 'carol', plays: 3 });
    expect(detail.progress.nextUp).toEqual([expect.objectContaining({ id: '21' })]);
    expect(detail.progress.paused).toEqual([expect.objectContaining({ id: '25' })]);
    expect((await admin.get('/api/plex/progress/users/999')).statusCode).toBe(404);
    expect((await admin.get('/api/plex/progress/users/..%2Fx')).statusCode).toBe(400);
    const carol = await browserFor('carol@example.com');
    expect((await carol.get('/api/plex/progress/users/101')).statusCode).toBe(403);
  });

  it('page d’un utilisateur : seul son suivi est lu, gardé une minute', async () => {
    await admin.get('/api/plex/progress/users/101');
    await admin.get('/api/plex/progress/users/101');
    // Celui de Carol seulement, une fois : pas celui du propriétaire.
    const deck = plex.callsTo('GET /library/onDeck');
    expect(deck).toHaveLength(1);
    expect(deck[0]?.headers['x-plex-token']).toBe(CAROL_TOKEN);
  });

  it('partages illisibles : le propriétaire seul', async () => {
    plexTv.on(`GET /api/servers/${MACHINE}/shared_servers`, { status: 500, text: 'oops' });
    const list = (await admin.get('/api/plex/progress/users')).json<WatchProgressUsers>();
    expect(list.users.map((user) => user.id)).toEqual(['1']);
  });

  it('Plex injoignable : indisponible, sans garder l’échec', async () => {
    plex.on('GET /', { status: 500, text: 'oops' });
    expect((await admin.get('/api/plex/progress/users')).json<WatchProgressUsers>()).toEqual({
      available: false,
      users: [],
      history: null,
    });
    expect((await admin.get('/api/plex/progress/me')).json<MyWatchProgress>()).toMatchObject({
      linked: true,
      available: false,
    });
    plex.on('GET /', { body: { MediaContainer: { machineIdentifier: MACHINE } } });
    expect((await admin.get('/api/plex/progress/users')).json<WatchProgressUsers>().available).toBe(
      true,
    );
  });
});

describe('Emby', () => {
  it('lien choisi par l’admin, puis « Reprendre » et « À suivre »', async () => {
    const list = await admin.get('/api/admin/users/emby');
    expect(list.json<MediaServerUsersResponse>().users).toEqual([
      { id: ALICE, name: 'alice' },
      { id: BOB, name: 'bob' },
    ]);
    expect((await admin.get('/api/emby/progress/me')).json<MyWatchProgress>().linked).toBe(false);

    const saved = await admin.post(`/api/admin/users/${String(adminId)}/save`, {
      embyUserId: ALICE.toUpperCase(),
    });
    expect(saved.json<ManagedUser>().embyUserId).toBe(ALICE);
    expect(
      (await admin.post(`/api/admin/users/${String(adminId)}/save`, { embyUserId: 'x' }))
        .statusCode,
    ).toBe(400);

    const mine = (await admin.get('/api/emby/progress/me')).json<MyWatchProgress>();
    expect(mine).toMatchObject({ linked: true, available: true });
    expect(mine.resume).toEqual([expect.objectContaining({ id: '3001', progressPercent: 20 })]);
    expect(mine.nextUp).toEqual([expect.objectContaining({ id: '3002', seriesName: 'Marées' })]);
    // « Marées » est dans « À suivre » : seule « Brumes » est en pause.
    expect(mine.paused).toEqual([expect.objectContaining({ id: '3200', remaining: 7 })]);
  });

  it('liste légère : sans historique, dernière activité du compte, lien relu malgré le cache', async () => {
    await admin.get('/api/emby/progress/users');
    database.db.update(users).set({ embyUserId: ALICE }).where(eq(users.id, carolId)).run();
    const list = (await admin.get('/api/emby/progress/users')).json<WatchProgressUsers>();
    expect(list.history).toBeNull();
    expect(list.users).toEqual([
      {
        id: ALICE,
        name: 'alice',
        account: { id: carolId, displayName: 'carol@example.com' },
        lastActivityAt: '2026-12-01T20:00:00.0000000Z',
        plays: null,
        watchTimeMs: null,
      },
      expect.objectContaining({ id: BOB, account: null, lastActivityAt: null }),
    ]);
    // Aucun suivi lu pour la liste.
    expect(emby.callsTo(`GET /emby/Users/${ALICE}/Items/Resume`)).toHaveLength(0);
    expect(emby.callsTo('GET /emby/Shows/NextUp')).toHaveLength(0);
  });

  it('Emby injoignable : liste des utilisateurs en erreur, progression indisponible', async () => {
    emby.on('GET /emby/Users', { status: 500, text: 'oops' });
    expect((await admin.get('/api/admin/users/emby')).statusCode).toBe(502);
    expect((await admin.get('/api/emby/progress/users')).json<WatchProgressUsers>().available).toBe(
      false,
    );
  });
});

describe('Jellyfin', () => {
  it('lien choisi par l’admin, distinct de celui d’Emby, puis le suivi par les chemins de Jellyfin', async () => {
    const list = await admin.get('/api/admin/users/jellyfin');
    expect(list.json<MediaServerUsersResponse>().users).toEqual([{ id: ALICE, name: 'alice' }]);

    const saved = await admin.post(`/api/admin/users/${String(adminId)}/save`, {
      jellyfinUserId: ALICE.toUpperCase(),
    });
    expect(saved.json<ManagedUser>()).toMatchObject({ jellyfinUserId: ALICE, embyUserId: null });
    // Le lien Jellyfin ne relie pas le compte à Emby.
    expect((await admin.get('/api/emby/progress/me')).json<MyWatchProgress>().linked).toBe(false);

    const mine = (await admin.get('/api/jellyfin/progress/me')).json<MyWatchProgress>();
    expect(mine).toMatchObject({ linked: true, available: true, nextUp: [] });
    expect(mine.resume).toEqual([
      expect.objectContaining({
        id: 'f'.repeat(32),
        progressPercent: 30,
        poster: `api/jellyfin/image?item=${'f'.repeat(32)}`,
      }),
    ]);
    expect(mine.paused).toEqual([expect.objectContaining({ id: 'e'.repeat(32), remaining: 2 })]);
    // Aucune route `/Users/<id>/…` d'Emby.
    expect(jellyfin.callsTo(`GET /Users/${ALICE}/Items/Resume`)).toHaveLength(0);
  });

  it('droit propre à Jellyfin ; injoignable → 502 pour la liste des utilisateurs', async () => {
    const carol = await browserFor('carol@example.com');
    expect((await carol.get('/api/jellyfin/progress/me')).statusCode).toBe(403);
    jellyfin.on('GET /Users', { status: 500, text: 'oops' });
    expect((await admin.get('/api/admin/users/jellyfin')).statusCode).toBe(502);
  });
});
