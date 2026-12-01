// SPDX-License-Identifier: AGPL-3.0-or-later
// Langues automatiques (lot 17) : propagation à la lecture (jeton du lecteur,
// portée, exclusions, choix déjà vu), nouveaux épisodes, routes (gardes,
// utilisateurs, profil), événements du WebSocket de Plex.

import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { PlexLanguageProfile, PlexLanguageResponse } from '@hubarr/shared';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { MockAgent } from 'undici';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { WebSocketServer } from 'ws';
import { buildApp } from '../../../src/app';
import type { AppDatabase } from '../../../src/db/client';
import { users } from '../../../src/db/schema';
import {
  parsePlexNotification,
  plexSocketConnector,
  type PlexNotification,
} from '../../../src/integrations/activity/plex-notifications';
import { applyServicePatch } from '../../../src/modules/services/config';
import {
  PLEX_LANGUAGE_HISTORY_LIMIT,
  readPlexLanguageHistory,
  recordPlexLanguageChange,
  savePlexLanguageSettings,
} from '../../../src/modules/plex-languages/settings';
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
const MACHINE = 'machine-hubarr';
const SERVER_TOKEN = 'server-token';
const CAROL_TOKEN = 'carol-secret-token';
const PASSWORD = 'password-1';
/** 22/11/2026 12:00 UTC. */
const NOW = Date.UTC(2026, 10, 22, 12);

const SHARED_XML = `<?xml version="1.0" encoding="UTF-8"?>
<MediaContainer machineIdentifier="${MACHINE}" size="1">
  <SharedServer id="7" username="carol" userID="101" accessToken="${CAROL_TOKEN}" name="Salon"/>
</MediaContainer>`;

/** Les Veilleurs : S01E01 à S01E03, S02E01. */
const EPISODES = [
  { key: '901', season: 1, index: 1 },
  { key: '902', season: 1, index: 2 },
  { key: '903', season: 1, index: 3 },
  { key: '904', season: 2, index: 1 },
] as const;
const audioFr = (key: string) => Number(key) * 10 + 1;
const audioEn = (key: string) => Number(key) * 10 + 2;
const subFr = (key: string) => Number(key) * 10 + 3;

let temp: ReturnType<typeof createTempDir>;
let database: AppDatabase;
let agent: MockAgent;
let plex: FakeUpstream;
let app: FastifyInstance;
let carolId: number;
/** Pistes choisies par jeton et épisode. */
let selection: Map<string, { audio: number; subtitle: number }>;
/** Dernière lecture par jeton et épisode (secondes). */
let viewed: Map<string, number>;
/** Lecture en cours. */
let session: { key: string; userId: string; title: string } | null;
let addedAt: number;

function episodeBody(token: string, key: string) {
  const ep = EPISODES.find((entry) => entry.key === key);
  if (ep === undefined) return { status: 404, text: 'Not Found' };
  const chosen = selection.get(`${token}:${key}`) ?? { audio: audioFr(key), subtitle: 0 };
  return {
    body: {
      MediaContainer: {
        Metadata: [
          {
            ratingKey: key,
            type: 'episode',
            grandparentRatingKey: '900',
            grandparentTitle: 'Les Veilleurs',
            parentIndex: ep.season,
            index: ep.index,
            addedAt,
            Media: [
              {
                Part: [
                  {
                    id: Number(key) * 10,
                    Stream: [
                      { id: Number(key), streamType: 1, codec: 'h264' },
                      {
                        id: audioFr(key),
                        streamType: 2,
                        languageCode: 'fra',
                        codec: 'aac',
                        channels: 2,
                        selected: chosen.audio === audioFr(key),
                      },
                      {
                        id: audioEn(key),
                        streamType: 2,
                        languageCode: 'eng',
                        codec: 'eac3',
                        channels: 6,
                        selected: chosen.audio === audioEn(key),
                      },
                      {
                        id: subFr(key),
                        streamType: 3,
                        languageCode: 'fra',
                        codec: 'srt',
                        selected: chosen.subtitle === subFr(key),
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    },
  };
}

const tokenOf = (call: { headers: Record<string, string> }) => call.headers['x-plex-token'] ?? '';

beforeEach(async () => {
  temp = createTempDir();
  database = await createTestDatabase();
  agent = new MockAgent();
  agent.disableNetConnect();
  plex = fakeUpstream(agent, PLEX);
  const plexTv = fakeUpstream(agent, PLEX_TV);
  selection = new Map();
  viewed = new Map();
  session = null;
  addedAt = Math.floor(NOW / 1000) - 600;

  plex.on('GET /', { body: { MediaContainer: { machineIdentifier: MACHINE } } });
  plexTv.on('GET /api/v2/user', (call) =>
    tokenOf(call) === SERVER_TOKEN
      ? { body: { id: 1, username: 'owner', title: 'Owner', email: 'admin@example.com' } }
      : { status: 401, text: 'Unauthorized' },
  );
  plexTv.on(`GET /api/servers/${MACHINE}/shared_servers`, { text: SHARED_XML });
  plex.on('GET /status/sessions', (call) =>
    tokenOf(call) !== SERVER_TOKEN
      ? { status: 401, text: 'Unauthorized' }
      : {
          body: {
            MediaContainer: {
              Metadata:
                session === null
                  ? []
                  : [
                      {
                        ratingKey: session.key,
                        type: 'episode',
                        User: { id: session.userId, title: session.title },
                      },
                    ],
            },
          },
        },
  );
  for (const { key } of EPISODES) {
    plex.on(`GET /library/metadata/${key}`, (call) => episodeBody(tokenOf(call), key));
    plex.on(`PUT /library/parts/${String(Number(key) * 10)}`, (call) => {
      const id = `${tokenOf(call)}:${key}`;
      const current = selection.get(id) ?? { audio: audioFr(key), subtitle: 0 };
      const audio = call.query.get('audioStreamID');
      const subtitle = call.query.get('subtitleStreamID');
      if (call.query.get('allParts') !== '1') return { status: 400, text: 'allParts' };
      selection.set(id, {
        audio: audio === null ? current.audio : Number(audio),
        subtitle: subtitle === null ? current.subtitle : Number(subtitle),
      });
      return { text: '' };
    });
  }
  plex.on('GET /library/metadata/900/allLeaves', (call) => ({
    body: {
      MediaContainer: {
        Metadata: EPISODES.map(({ key, season, index }) => ({
          ratingKey: key,
          type: 'episode',
          parentIndex: season,
          index,
          lastViewedAt: viewed.get(`${tokenOf(call)}:${key}`) ?? 0,
        })),
      },
    },
  }));

  app = buildApp({ database, dataDir: temp.path, dispatcher: agent, now: () => NOW, ...noDns });
  const adminId = await createUser(database, { email: 'admin@example.com', password: PASSWORD });
  carolId = await createUser(database, {
    email: 'carol@example.com',
    password: PASSWORD,
    role: 'user',
  });
  grantPermissions(database, carolId, {});
  database.db.update(users).set({ plexId: '1' }).where(eq(users.id, adminId)).run();
  database.db.update(users).set({ plexId: '101' }).where(eq(users.id, carolId)).run();
  applyServicePatch(database.db, 'plex', { url: PLEX, apiKey: SERVER_TOKEN });
  savePlexLanguageSettings(database.db, { enabled: true });
});

afterEach(async () => {
  await app.close();
  await agent.close();
  temp.remove();
});

async function browserFor(email: string): Promise<TestBrowser> {
  const browser = new TestBrowser(() => app);
  expect((await browser.login({ email, password: PASSWORD })).statusCode).toBe(200);
  return browser;
}

/** Carol regarde S01E02 en anglais, sous-titres français. */
function carolPlaysEnglish(): void {
  selection.set(`${CAROL_TOKEN}:902`, { audio: audioEn('902'), subtitle: subFr('902') });
  session = { key: '902', userId: '101', title: 'carol' };
}

const puts = () => plex.calls.filter((call) => call.method === 'PUT');

describe('lecture', () => {
  it('épisodes suivants réglés avec le jeton du lecteur, historique gardé', async () => {
    carolPlaysEnglish();
    await app.plexLanguages.checkSessions();
    for (const key of ['903', '904']) {
      expect(selection.get(`${CAROL_TOKEN}:${key}`)).toEqual({
        audio: audioEn(key),
        subtitle: subFr(key),
      });
    }
    expect(selection.has(`${CAROL_TOKEN}:901`)).toBe(false);
    // Le choix du propriétaire n'est pas touché.
    expect([...selection.keys()].some((key) => key.startsWith(SERVER_TOKEN))).toBe(false);
    expect(puts().every((call) => tokenOf(call) === CAROL_TOKEN)).toBe(true);

    const history = (await app.plexLanguages.response()).history;
    expect(history).toEqual([
      expect.objectContaining({
        trigger: 'play',
        userId: '101',
        userName: 'carol',
        show: 'Les Veilleurs',
        reference: 'S01E02',
        audio: { language: 'eng', label: null },
        subtitle: { language: 'fra', label: null },
        episodes: 2,
      }),
    ]);

    // Même choix relu : rien de plus.
    const before = puts().length;
    await app.plexLanguages.checkSessions();
    expect(puts().length).toBe(before);
  });

  it('portée « saison » ; sous-titres non suivis', async () => {
    savePlexLanguageSettings(database.db, { scope: 'season', subtitles: false });
    carolPlaysEnglish();
    await app.plexLanguages.checkSessions();
    expect(selection.get(`${CAROL_TOKEN}:901`)).toEqual({ audio: audioEn('901'), subtitle: 0 });
    expect(selection.get(`${CAROL_TOKEN}:903`)).toEqual({ audio: audioEn('903'), subtitle: 0 });
    expect(selection.has(`${CAROL_TOKEN}:904`)).toBe(false);
  });

  it('propriétaire : compte local n° 1, jeton du service', async () => {
    selection.set(`${SERVER_TOKEN}:903`, { audio: audioEn('903'), subtitle: 0 });
    session = { key: '903', userId: '1', title: 'Owner' };
    await app.plexLanguages.checkSessions();
    expect(selection.get(`${SERVER_TOKEN}:904`)).toEqual({ audio: audioEn('904'), subtitle: 0 });
  });

  it('utilisateur exclu ou fonction coupée : rien', async () => {
    carolPlaysEnglish();
    savePlexLanguageSettings(database.db, { excludedUsers: ['101'] });
    await app.plexLanguages.checkSessions();
    savePlexLanguageSettings(database.db, { excludedUsers: [], enabled: false });
    await app.plexLanguages.checkSessions();
    expect(puts()).toEqual([]);
  });
});

describe('nouveaux épisodes', () => {
  it('réglés d’après le dernier épisode vu de chaque utilisateur', async () => {
    selection.set(`${CAROL_TOKEN}:902`, { audio: audioEn('902'), subtitle: subFr('902') });
    viewed.set(`${CAROL_TOKEN}:901`, 1000);
    viewed.set(`${CAROL_TOKEN}:902`, 2000);
    await app.plexLanguages.newEpisodes(['904']);
    expect(selection.get(`${CAROL_TOKEN}:904`)).toEqual({
      audio: audioEn('904'),
      subtitle: subFr('904'),
    });
    // Seul l'épisode ajouté est touché ; le propriétaire n'a rien vu.
    expect(selection.has(`${CAROL_TOKEN}:903`)).toBe(false);
    expect(puts().every((call) => tokenOf(call) === CAROL_TOKEN)).toBe(true);
    expect((await app.plexLanguages.response()).history[0]).toMatchObject({
      trigger: 'new_episode',
      episodes: 1,
    });
  });

  it('épisode ancien, ou réglage coupé : ignoré', async () => {
    selection.set(`${CAROL_TOKEN}:902`, { audio: audioEn('902'), subtitle: 0 });
    viewed.set(`${CAROL_TOKEN}:902`, 2000);
    addedAt = Math.floor(NOW / 1000) - 3 * 86_400;
    await app.plexLanguages.newEpisodes(['904']);
    addedAt = Math.floor(NOW / 1000);
    savePlexLanguageSettings(database.db, { newEpisodes: false });
    await app.plexLanguages.newEpisodes(['903']);
    expect(puts()).toEqual([]);
  });
});

describe('routes', () => {
  it('réglages admin : utilisateurs du serveur et exclusions ; refusés aux autres', async () => {
    const admin = await browserFor('admin@example.com');
    const response = await admin.get('/api/admin/settings/plex-languages');
    expect(response.statusCode).toBe(200);
    expect(response.body).not.toContain(CAROL_TOKEN);
    const data = response.json<PlexLanguageResponse>();
    expect(data).toMatchObject({ configured: true, listener: 'stopped', history: [] });
    expect(data.users).toEqual([
      { id: '1', name: 'Owner', owner: true, enabled: true },
      { id: '101', name: 'carol', owner: false, enabled: true },
    ]);

    const saved = await admin.post('/api/admin/settings/plex-languages', {
      scope: 'show',
      excludedUsers: ['101'],
    });
    expect(saved.json<PlexLanguageResponse>().settings).toMatchObject({
      enabled: true,
      scope: 'show',
      excludedUsers: ['101'],
    });
    expect(saved.json<PlexLanguageResponse>().users?.[1]?.enabled).toBe(false);
    expect(
      (await admin.post('/api/admin/settings/plex-languages', { scope: 'all' })).statusCode,
    ).toBe(400);

    const carol = await browserFor('carol@example.com');
    expect((await carol.get('/api/admin/settings/plex-languages')).statusCode).toBe(403);
  });

  it('profil : un compte relié à Plex s’exclut lui-même', async () => {
    const carol = await browserFor('carol@example.com');
    expect((await carol.get('/api/profil/plex-languages')).json<PlexLanguageProfile>()).toEqual({
      available: true,
      enabled: true,
    });
    const off = await carol.post('/api/profil/plex-languages', { enabled: false });
    expect(off.json<PlexLanguageProfile>()).toEqual({ available: true, enabled: false });
    expect(app.plexLanguages.settings().excludedUsers).toEqual(['101']);
    await carol.post('/api/profil/plex-languages', { enabled: true });
    expect(app.plexLanguages.settings().excludedUsers).toEqual([]);

    // Fonction coupée, ou compte non relié : indisponible.
    savePlexLanguageSettings(database.db, { enabled: false });
    expect((await carol.post('/api/profil/plex-languages', { enabled: false })).statusCode).toBe(
      404,
    );
    savePlexLanguageSettings(database.db, { enabled: true });
    database.db.update(users).set({ plexId: null }).where(eq(users.id, carolId)).run();
    expect((await carol.get('/api/profil/plex-languages')).json<PlexLanguageProfile>()).toEqual({
      available: false,
      enabled: false,
    });
  });
});

describe('WebSocket de Plex', () => {
  it('événements utiles seulement', () => {
    const wrap = (body: Record<string, unknown>) => JSON.stringify({ NotificationContainer: body });
    expect(
      parsePlexNotification(
        wrap({ type: 'playing', PlaySessionStateNotification: [{ ratingKey: '902' }] }),
      ),
    ).toEqual({ type: 'playing' });
    expect(
      parsePlexNotification(
        wrap({
          type: 'timeline',
          TimelineEntry: [
            { identifier: 'com.plexapp.plugins.library', itemID: 904, type: 4, state: 5 },
            { identifier: 'com.plexapp.plugins.library', itemID: 905, type: 4, state: 0 },
            { identifier: 'com.plexapp.plugins.library', itemID: 906, type: 1, state: 5 },
          ],
        }),
      ),
    ).toEqual({ type: 'timeline', items: ['904'] });
    expect(parsePlexNotification(wrap({ type: 'activity' }))).toBeNull();
    expect(parsePlexNotification('pas du JSON')).toBeNull();
  });

  it('connexion avec le jeton en en-tête, messages transmis, coupure signalée', async () => {
    const server: Server = createServer();
    const wss = new WebSocketServer({ noServer: true });
    let token: string | undefined;
    server.on('upgrade', (request, socket, head) => {
      if (request.url !== '/:/websockets/notifications') {
        socket.destroy();
        return;
      }
      token = request.headers['x-plex-token'] as string | undefined;
      wss.handleUpgrade(request, socket, head, (ws) => {
        ws.send(
          JSON.stringify({
            NotificationContainer: { type: 'playing', PlaySessionStateNotification: [{}] },
          }),
        );
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    const received: PlexNotification[] = [];
    let closed = false;
    const connect = plexSocketConnector(noDns);
    const gotMessage = new Promise<void>((resolve) => {
      void connect(
        { url: `http://127.0.0.1:${String(port)}/`, token: SERVER_TOKEN },
        {
          message: (notification) => {
            received.push(notification);
            resolve();
          },
          closed: () => {
            closed = true;
          },
        },
      );
    });
    await gotMessage;
    expect(token).toBe(SERVER_TOKEN);
    expect(received).toEqual([{ type: 'playing' }]);
    const lost = new Promise<void>((resolve) => {
      const check = setInterval(() => {
        if (closed) {
          clearInterval(check);
          resolve();
        }
      }, 10);
    });
    for (const client of wss.clients) client.terminate();
    await lost;
    wss.close();
    await new Promise<void>((resolve) =>
      server.close(() => {
        resolve();
      }),
    );
  });
});

describe('historique', () => {
  it('seuls les 20 derniers changements sont gardés, du plus récent au plus ancien', () => {
    for (let i = 0; i < 25; i += 1) {
      recordPlexLanguageChange(database.db, {
        at: new Date(NOW + i * 1000).toISOString(),
        trigger: 'play',
        userId: '101',
        userName: 'carol',
        show: `Série ${String(i)}`,
        reference: 'S01E01',
        audio: null,
        subtitle: null,
        episodes: 1,
      });
    }
    const history = readPlexLanguageHistory(database.db);
    expect(history).toHaveLength(PLEX_LANGUAGE_HISTORY_LIMIT);
    expect(PLEX_LANGUAGE_HISTORY_LIMIT).toBe(20);
    expect(history[0]?.show).toBe('Série 24');
  });
});
