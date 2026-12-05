// SPDX-License-Identifier: AGPL-3.0-or-later
// « Vu » de l'utilisateur connecté (lot 30) : union de Tracearr, de Plex (jeton
// du compte), d'Emby et de Jellyfin ; sources filtrées selon les droits, cache
// court par utilisateur, panne d'une source sans effet sur les autres.

import type { Watched } from '@hubarr/shared';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { MockAgent } from 'undici';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../../src/app';
import type { AppDatabase } from '../../../src/db/client';
import { users } from '../../../src/db/schema';
import { applyServicePatch } from '../../../src/modules/services/config';
import { mergeWatched } from '../../../src/modules/watched/watched';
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
const MACHINE = 'machine-hubarr';
const SERVER_TOKEN = 'server-token';
const CAROL_TOKEN = 'carol-secret-token';
const PASSWORD = 'password-1';
const ALICE = 'a'.repeat(32);

const SHARED_XML = `<?xml version="1.0" encoding="UTF-8"?>
<MediaContainer machineIdentifier="${MACHINE}" size="1">
  <SharedServer id="7" username="carol" userID="101" accessToken="${CAROL_TOKEN}" name="Salon"/>
</MediaContainer>`;

let temp: ReturnType<typeof createTempDir>;
let database: AppDatabase;
let agent: MockAgent;
let plex: FakeUpstream;
let emby: FakeUpstream;
let jellyfin: FakeUpstream;
let app: FastifyInstance;
let adminId: number;
let carolId: number;

async function browserFor(email: string): Promise<TestBrowser> {
  const browser = new TestBrowser(() => app);
  const login = await browser.login({ email, password: PASSWORD });
  expect(login.statusCode).toBe(200);
  return browser;
}

const watchedOf = async (browser: TestBrowser) => {
  const response = await browser.get('/api/watched');
  expect(response.statusCode).toBe(200);
  return response.json<Watched>();
};

/** Pages de Plex : `X-Plex-Container-Start` au-delà des éléments → page vide. */
const page = (call: { query: URLSearchParams }, metadata: unknown[]) =>
  Number(call.query.get('X-Plex-Container-Start') ?? 0) > 0
    ? { body: { MediaContainer: { Metadata: [] } } }
    : { body: { MediaContainer: { Metadata: metadata } } };

beforeEach(async () => {
  temp = createTempDir();
  database = await createTestDatabase();
  agent = new MockAgent();
  agent.disableNetConnect();
  plex = fakeUpstream(agent, PLEX);
  const plexTv = fakeUpstream(agent, PLEX_TV);
  emby = fakeUpstream(agent, EMBY);
  jellyfin = fakeUpstream(agent, JELLYFIN);

  plex.on('GET /', { body: { MediaContainer: { machineIdentifier: MACHINE } } });
  plexTv.on('GET /api/v2/user', { body: { id: 1, username: 'owner', title: 'Owner' } });
  plexTv.on(`GET /api/servers/${MACHINE}/shared_servers`, { text: SHARED_XML });
  plex.on('GET /library/sections', {
    body: {
      MediaContainer: {
        Directory: [
          { key: '1', type: 'movie' },
          { key: '2', type: 'show' },
          { key: '3', type: 'artist' },
        ],
      },
    },
  });
  plex.on('GET /library/sections/1/all', (call) => {
    const owner = call.headers['x-plex-token'] === SERVER_TOKEN;
    return page(call, [
      { ratingKey: '10', viewCount: owner ? 1 : 0, Guid: [{ id: 'tmdb://603' }] },
      // Ancien agent : identifiant dans `guid`.
      { ratingKey: '11', viewCount: 2, guid: 'com.plexapp.agents.themoviedb://604?lang=fr' },
      // Sans identifiant externe : ignoré.
      { ratingKey: '12', viewCount: 1 },
    ]);
  });
  plex.on('GET /library/sections/2/all', (call) => {
    if (call.query.get('type') === '2') {
      return page(call, [
        { ratingKey: '20', Guid: [{ id: 'tvdb://121361' }, { id: 'tmdb://1399' }] },
      ]);
    }
    const carol = call.headers['x-plex-token'] === CAROL_TOKEN;
    return page(call, [
      { grandparentRatingKey: '20', parentIndex: 1, index: 1, viewCount: 1 },
      { grandparentRatingKey: '20', parentIndex: 1, index: 2, viewCount: carol ? 1 : 0 },
      // Série inconnue : ignorée.
      { grandparentRatingKey: '99', parentIndex: 1, index: 1, viewCount: 1 },
    ]);
  });

  const embyItems = (type: string | null) =>
    type === 'Movie'
      ? [{ Id: '1', Type: 'Movie', ProviderIds: { Tmdb: '605' }, UserData: { Played: true } }]
      : type === 'Episode'
        ? [{ Id: '2', SeriesId: '30', ParentIndexNumber: 1, IndexNumber: 3 }]
        : [{ Id: '30', Type: 'Series', ProviderIds: { Tvdb: '121361', Imdb: 'TT0944947' } }];
  emby.on(`GET /emby/Users/${ALICE}/Items`, (call) => {
    const items = embyItems(call.query.get('IncludeItemTypes'));
    return { body: { Items: items, TotalRecordCount: items.length } };
  });
  jellyfin.on('GET /Items', (call) => {
    if (call.query.get('userId') !== ALICE) return { status: 400, text: 'Bad Request' };
    const items =
      call.query.get('IncludeItemTypes') === 'Movie'
        ? [{ Id: '1', ProviderIds: { tmdb: '606' } }]
        : [];
    return { body: { Items: items, TotalRecordCount: items.length } };
  });

  app = buildApp({ database, dataDir: temp.path, dispatcher: agent, ...noDns });
  adminId = await createUser(database, { email: 'admin@example.com', password: PASSWORD });
  carolId = await createUser(database, {
    email: 'carol@example.com',
    password: PASSWORD,
    role: 'user',
  });
  grantPermissions(database, carolId, { plex: 'personal' });
  database.db.update(users).set({ plexId: '101' }).where(eq(users.id, carolId)).run();
  applyServicePatch(database.db, 'plex', { url: PLEX, apiKey: SERVER_TOKEN });
  applyServicePatch(database.db, 'emby', { url: EMBY, apiKey: 'e-key' });
  applyServicePatch(database.db, 'jellyfin', { url: JELLYFIN, apiKey: 'j-key' });
});

afterEach(async () => {
  await app.close();
  await agent.close();
  temp.remove();
});

describe('GET /api/watched', () => {
  it('compte relié à aucune source : rien, sans lire les serveurs', async () => {
    const admin = await browserFor('admin@example.com');
    expect(await watchedOf(admin)).toEqual({ linked: false, movies: [], shows: [] });
    expect(plex.calls).toHaveLength(0);
    expect(emby.calls).toHaveLength(0);
  });

  it('Plex, propriétaire : jeton du service, films et épisodes vus', async () => {
    database.db.update(users).set({ plexId: '1' }).where(eq(users.id, adminId)).run();
    const admin = await browserFor('admin@example.com');
    expect(await watchedOf(admin)).toEqual({
      linked: true,
      movies: [603, 604],
      shows: [{ tmdbId: 1399, tvdbId: 121361, episodes: [[1, 1]] }],
    });
    // Filtre « vu » demandé à Plex ; la musique n'est pas lue.
    const episodes = plex.callsTo('GET /library/sections/2/all');
    expect(episodes.some((call) => call.query.get('viewCount>>') === '0')).toBe(true);
    expect(plex.callsTo('GET /library/sections/3/all')).toHaveLength(0);
  });

  it('Plex, utilisateur partagé : son jeton, jamais renvoyé ; gardé quelques minutes', async () => {
    const carol = await browserFor('carol@example.com');
    const response = await carol.get('/api/watched');
    expect(response.body).not.toContain(CAROL_TOKEN);
    expect(response.json<Watched>()).toEqual({
      linked: true,
      movies: [604],
      shows: [
        {
          tmdbId: 1399,
          tvdbId: 121361,
          episodes: [
            [1, 1],
            [1, 2],
          ],
        },
      ],
    });
    const tokens = plex.callsTo('GET /library/sections').map((c) => c.headers['x-plex-token']);
    expect(tokens).toEqual([CAROL_TOKEN]);
    await watchedOf(carol);
    expect(plex.callsTo('GET /library/sections')).toHaveLength(1);
  });

  it('sans accès au service : la source n’est pas lue', async () => {
    grantPermissions(database, carolId, {});
    const carol = await browserFor('carol@example.com');
    expect(await watchedOf(carol)).toEqual({ linked: false, movies: [], shows: [] });
    expect(plex.calls).toHaveLength(0);
  });

  it('Emby et Jellyfin : utilisateur relié, union avec Plex (vu sur l’un = vu)', async () => {
    database.db
      .update(users)
      .set({ plexId: '1', embyUserId: ALICE, jellyfinUserId: ALICE })
      .where(eq(users.id, adminId))
      .run();
    const admin = await browserFor('admin@example.com');
    expect(await watchedOf(admin)).toEqual({
      linked: true,
      movies: [603, 604, 605, 606],
      shows: [
        {
          tmdbId: 1399,
          tvdbId: 121361,
          episodes: [[1, 1]],
        },
        // Emby ne connaît que le TVDB de la série : fiche à part, réunie par le client.
        { tmdbId: null, tvdbId: 121361, episodes: [[1, 3]] },
      ],
    });
    const played = emby
      .callsTo(`GET /emby/Users/${ALICE}/Items`)
      .filter((call) => call.query.get('IsPlayed') === 'true')
      .map((call) => call.query.get('IncludeItemTypes'))
      .sort();
    expect(played).toEqual(['Episode', 'Movie']);
  });

  it('panne d’une source : les autres restent, la panne n’est pas gardée', async () => {
    database.db
      .update(users)
      .set({ plexId: '1', embyUserId: ALICE })
      .where(eq(users.id, adminId))
      .run();
    let down = true;
    plex.on('GET /library/sections', () =>
      down
        ? { status: 500, text: 'boom' }
        : { body: { MediaContainer: { Directory: [{ key: '1', type: 'movie' }] } } },
    );
    const admin = await browserFor('admin@example.com');
    const first = await watchedOf(admin);
    expect(first.linked).toBe(true);
    expect(first.movies).toEqual([605]);
    down = false;
    expect((await watchedOf(admin)).movies).toEqual([603, 604, 605]);
  });
});

describe('mergeWatched', () => {
  it('films par TMDB, séries par TMDB et TVDB, épisodes sans doublon', () => {
    expect(
      mergeWatched({ movies: [1], shows: [{ tmdbId: 5, tvdbId: null, episodes: [[1, 1]] }] }, [
        {
          movies: [['imdb://tt1'], ['tmdb://2', 'imdb://tt2'], ['tmdb://1']],
          episodes: [
            { showIds: ['tmdb://5'], season: 1, episode: 1 },
            { showIds: ['tmdb://5'], season: 1, episode: 2 },
            { showIds: ['imdb://tt9'], season: 1, episode: 1 },
          ],
          recent: [],
        },
      ]),
    ).toEqual({
      movies: [1, 2],
      shows: [
        {
          tmdbId: 5,
          tvdbId: null,
          episodes: [
            [1, 1],
            [1, 2],
          ],
        },
      ],
    });
  });
});
