// SPDX-License-Identifier: AGPL-3.0-or-later
// Activité fusionnée (lot 9 Activité) : dédoublonnage des lectures en cours et
// de l'historique, statistiques recalculées, et routes `/api/activite/*`
// (droits par source, filtre par serveur).

import type {
  ActivitySession,
  ActivityHub,
  DashboardActivity,
  HubHistory,
  HubNow,
  HubStats,
  HubSummary,
  UserPermissions,
} from '@hubarr/shared';
import type { MockAgent } from 'undici';
import { afterEach, describe, expect, it } from 'vitest';
import {
  hubStats,
  mediaKey,
  mergePlays,
  mergeSessions,
  peakConcurrent,
  sessionMedia,
  type SourcePlay,
  type SourceSession,
} from '../../../src/modules/activity/hub';
import { splitTracearrTitle } from '../../../src/modules/activity/hub-sources';
import { applyServicePatch } from '../../../src/modules/services/config';
import { torrentEnv, type TorrentEnv } from '../torrents/torrent-env';

/** Mercredi 25 novembre 2026, 21 h, heure locale du serveur. */
const NOW = Math.floor(new Date(2026, 10, 25, 21, 0, 0).getTime() / 1000);
const HOUR = 3_600;
const DAY = 86_400;

function play(partial: Partial<SourcePlay> & Pick<SourcePlay, 'source' | 'startedAt'>): SourcePlay {
  return {
    serverKind: null,
    serverName: 'Salon',
    mediaType: 'movie',
    title: 'Orbite Basse',
    showTitle: null,
    episodeCode: null,
    year: null,
    poster: null,
    quickLook: null,
    ratingKey: null,
    ratingSource: null,
    userName: 'alice',
    userKey: null,
    stoppedAt: null,
    watchedMs: HOUR * 1000,
    totalDurationMs: null,
    percentComplete: null,
    platform: null,
    product: null,
    player: null,
    device: null,
    quality: null,
    transcodeDecision: null,
    videoDecision: null,
    audioDecision: null,
    bitrateKbps: null,
    watched: null,
    ...partial,
  };
}

function session(partial: Partial<ActivitySession>): ActivitySession {
  return {
    sessionKey: null,
    ratingKey: null,
    quickLook: null,
    state: 'playing',
    title: 'Orbite Basse',
    grandparentTitle: null,
    episodeCode: null,
    year: null,
    mediaType: 'movie',
    poster: null,
    serverName: null,
    userDisplayName: 'alice',
    product: null,
    player: null,
    device: null,
    platform: null,
    quality: null,
    videoDecision: null,
    audioDecision: null,
    subtitleDecision: null,
    dynamicRange: null,
    videoCodec: null,
    streamVideoCodec: null,
    audioCodec: null,
    streamAudioCodec: null,
    transcodeDecision: 'direct play',
    location: null,
    bandwidthKbps: 0,
    progressPercent: 40,
    ...partial,
  };
}

const entry = (source: SourceSession['source'], s: ActivitySession, serverName = 'Salon') => ({
  source,
  session: s,
  serverName,
  serverKind: null,
});

describe('identité d’un média', () => {
  it('épisode : série et code, quelle que soit la forme du titre', () => {
    const key = mediaKey({
      mediaType: 'episode',
      title: 'Le Guet',
      showTitle: 'Les Veilleurs',
      episodeCode: 'S01E03',
    });
    expect(
      mediaKey(
        sessionMedia(session({ mediaType: 'episode', title: 'Les Veilleurs — S01E03 · Le Guet' })),
      ),
    ).toBe(key);
    expect(
      mediaKey({
        mediaType: 'episode',
        title: 'Le guet',
        showTitle: 'Les veilleurs',
        episodeCode: 's1e3',
      }),
    ).toBe(key);
    expect(splitTracearrTitle('Les Veilleurs — S01E03 · Le Guet', 'Les Veilleurs')).toEqual({
      title: 'Le Guet',
      episodeCode: 'S01E03',
    });
  });

  it('film : sans casse, accents ni ponctuation', () => {
    expect(
      mediaKey({ mediaType: 'movie', title: 'Été : la Fin !', showTitle: null, episodeCode: null }),
    ).toBe(
      mediaKey({ mediaType: 'movie', title: 'ete la fin', showTitle: null, episodeCode: null }),
    );
  });
});

describe('dédoublonnage de l’historique', () => {
  const start = NOW - 2 * HOUR;

  it('une lecture vue par Tracearr, Tautulli et Plex compte une fois, champs les plus riches', () => {
    const rows = mergePlays([
      play({
        source: 'plex',
        startedAt: start - 300,
        stoppedAt: start + HOUR,
        estimatedStart: true,
        ratingKey: '10',
        ratingSource: 'plex',
        serverName: 'salon',
      }),
      play({
        source: 'tautulli',
        startedAt: start + 60,
        platform: 'Roku',
        userName: 'Alice',
        ratingKey: '10',
        ratingSource: 'tautulli',
      }),
      play({
        source: 'tracearr',
        startedAt: start,
        transcodeDecision: 'transcode',
        userKey: 'k1',
        platform: 'Plex Web',
      }),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      sources: ['tracearr', 'tautulli', 'plex'],
      startedAt: start,
      platform: 'Plex Web',
      transcodeDecision: 'transcode',
      userKey: 'k1',
      ratingKey: '10',
      ratingSource: 'tautulli',
      serverKey: 'salon',
    });
  });

  it('jamais deux lectures d’une même source ; serveurs différents ; plages éloignées', () => {
    expect(
      mergePlays([
        play({ source: 'tracearr', startedAt: start }),
        play({ source: 'tracearr', startedAt: start + 60 }),
      ]),
    ).toHaveLength(2);
    // Même début, même spectateur, même titre : deux lignes aux identifiants distincts.
    const twins = mergePlays([
      play({ source: 'tracearr', startedAt: start }),
      play({ source: 'tracearr', startedAt: start }),
    ]);
    expect(twins).toHaveLength(2);
    expect(new Set(twins.map((row) => row.id)).size).toBe(2);
    expect(
      mergePlays([
        play({ source: 'tracearr', startedAt: start, serverName: 'Salon' }),
        play({ source: 'tautulli', startedAt: start, serverName: 'Chalet' }),
      ]),
    ).toHaveLength(2);
    expect(
      mergePlays([
        play({ source: 'tracearr', startedAt: start }),
        play({ source: 'tautulli', startedAt: start + 3 * HOUR }),
      ]),
    ).toHaveLength(2);
  });

  it('noms différents : fusion si seule candidate, sinon le même nom l’emporte', () => {
    expect(
      mergePlays([
        play({ source: 'tracearr', startedAt: start, userName: 'alice' }),
        play({ source: 'tautulli', startedAt: start, userName: 'Alice D.' }),
      ]),
    ).toHaveLength(1);
    const two = mergePlays([
      play({ source: 'tracearr', startedAt: start, userName: 'alice' }),
      play({ source: 'tracearr', startedAt: start + 30, userName: 'bob' }),
      play({ source: 'tautulli', startedAt: start + 60, userName: 'bob' }),
    ]);
    expect(two).toHaveLength(2);
    expect(two.find((row) => row.userName === 'bob')?.sources).toEqual(['tracearr', 'tautulli']);
  });
});

describe('dédoublonnage des lectures en cours', () => {
  it('même lecture vue par trois sources : une carte, arrêt par Tracearr, aperçu par Tautulli', () => {
    const merged = mergeSessions([
      entry('plex', session({ ratingKey: '10', progressPercent: 41, bandwidthKbps: 8000 })),
      entry('tautulli', session({ ratingKey: '10', progressPercent: 42 })),
      entry(
        'tracearr',
        session({
          sessionKey: 'trr-1',
          progressPercent: 40,
          serverName: 'Salon',
          transcodeDecision: 'transcode',
        }),
        'Salon',
      ),
    ]);
    expect(merged).toHaveLength(1);
    expect(merged[0]).toMatchObject({
      sources: ['tracearr', 'tautulli', 'plex'],
      terminateId: 'trr-1',
      ratingKey: '10',
      ratingSource: 'tautulli',
      transcodeDecision: 'transcode',
      bandwidthKbps: 8000,
    });
  });

  it('avancements trop éloignés ou deux spectateurs : lectures distinctes', () => {
    expect(
      mergeSessions([
        entry('tracearr', session({ progressPercent: 10 })),
        entry('tautulli', session({ progressPercent: 70 })),
      ]),
    ).toHaveLength(2);
    expect(
      mergeSessions([
        entry('tracearr', session({ userDisplayName: 'alice' })),
        entry('tracearr', session({ userDisplayName: 'bob' })),
        entry('tautulli', session({ userDisplayName: 'carol' })),
      ]),
    ).toHaveLength(3);
  });
});

describe('statistiques', () => {
  const merged = mergePlays([
    play({
      source: 'tracearr',
      startedAt: NOW - HOUR,
      transcodeDecision: 'transcode',
      platform: 'Roku',
    }),
    play({
      source: 'tracearr',
      startedAt: NOW - HOUR + 600,
      userName: 'bob',
      title: 'Le Phare',
      transcodeDecision: 'direct play',
    }),
    play({
      source: 'tautulli',
      startedAt: NOW - 3 * DAY,
      mediaType: 'episode',
      title: 'Le Guet',
      showTitle: 'Les Veilleurs',
      episodeCode: 'S01E03',
      userName: 'bob',
    }),
    play({ source: 'tautulli', startedAt: NOW - 40 * DAY, title: 'Ancien' }),
  ]);

  it('période, totaux, classements, pic simultané, part transcodée', () => {
    const stats: Omit<HubStats, 'sources'> = hubStats(merged, 'week', undefined, false, NOW);
    expect(stats.totals).toMatchObject({
      plays: 3,
      viewers: 2,
      transcodePercent: 50,
      peakConcurrent: 2,
    });
    expect(stats.daily.categories).toHaveLength(7);
    expect(stats.daily.series.map((serie) => serie.name)).toEqual(['movies', 'episodes']);
    expect(stats.topShows[0]).toMatchObject({ label: 'Les Veilleurs', plays: 1 });
    expect(stats.quality).toEqual({ directPlay: 1, directStream: 0, transcode: 1 });
    expect(stats.users.map((user) => user.name)).toEqual(['alice', 'bob']);
    expect(hubStats(merged, 'month', undefined, false, NOW).totals.plays).toBe(3);
    expect(hubStats(merged, 'year', undefined, false, NOW).daily.categories).toHaveLength(53);
    expect(hubStats(merged, 'week', 'user:bob', false, NOW).totals.plays).toBe(2);
  });

  it('pic : lectures qui se chevauchent', () => {
    expect(peakConcurrent(merged.slice(0, 2))).toBe(2);
    expect(peakConcurrent([])).toBe(0);
  });
});

// ── Routes ───────────────────────────────────────────────────────────────────

const TAUTULLI = 'http://tautulli.test:8181';
const TRACEARR = 'http://tracearr.test:3000';
const EMBY = 'http://emby.test:8096';

let env: TorrentEnv | undefined;
afterEach(async () => {
  await env?.close();
  env = undefined;
});

async function open(permissions: UserPermissions, role: 'admin' | 'user' = 'user') {
  env = await torrentEnv({ role, configure: {}, permissions });
  applyServicePatch(env.database.db, 'tautulli', { url: TAUTULLI, apiKey: 't-key' });
  applyServicePatch(env.database.db, 'tracearr', { url: TRACEARR, apiKey: 'trr_pub_x' });
  return env;
}

const started = () => new Date(Date.now() - 2 * HOUR * 1000);

function mockSources(agent: MockAgent) {
  agent
    .get(TAUTULLI)
    .intercept({ path: (p) => p.startsWith('/api/v2'), method: 'GET' })
    .reply((options) => {
      const cmd = new URL(options.path, TAUTULLI).searchParams.get('cmd');
      const data =
        cmd === 'get_server_info'
          ? { pms_name: 'Salon' }
          : cmd === 'get_history'
            ? {
                data: [
                  {
                    row_id: 7,
                    media_type: 'movie',
                    title: 'Orbite Basse',
                    friendly_name: 'alice',
                    started: Math.floor(started().getTime() / 1000) + 30,
                    stopped: Math.floor(started().getTime() / 1000) + HOUR,
                    play_duration: HOUR,
                    rating_key: '10',
                  },
                ],
              }
            : cmd === 'get_activity'
              ? {
                  stream_count: 1,
                  sessions: [
                    {
                      media_type: 'movie',
                      title: 'Orbite Basse',
                      friendly_name: 'alice',
                      progress_percent: 41,
                    },
                  ],
                }
              : {};
      return {
        statusCode: 200,
        data: JSON.stringify({ response: { result: 'success', data } }),
        responseOptions: { headers: { 'content-type': 'application/json' } },
      };
    })
    .persist();
  const pool = agent.get(TRACEARR);
  pool
    .intercept({ path: (p) => p.startsWith('/api/v2/public/history'), method: 'GET' })
    .reply(200, {
      data: [
        {
          mediaType: 'movie',
          mediaTitle: 'Orbite Basse',
          serverName: 'Salon',
          user: { id: 'u1', username: 'alice' },
          startedAt: started().toISOString(),
          stoppedAt: new Date(started().getTime() + HOUR * 1000).toISOString(),
          durationMs: HOUR * 1000,
          isTranscode: true,
        },
      ],
      meta: { nextCursor: null },
    })
    .persist();
  pool
    .intercept({ path: (p) => p.startsWith('/api/v2/public/streams'), method: 'GET' })
    .reply(200, {
      data: [
        {
          id: '11111111-2222-3333-4444-555555555555',
          mediaType: 'movie',
          mediaTitle: 'Orbite Basse',
          serverName: 'Salon',
          username: 'alice',
          durationMs: 1000,
          progressMs: 400,
        },
      ],
      summary: { total: 1 },
    })
    .persist();
  pool
    .intercept({ path: (p) => p.startsWith('/api/v1/public/'), method: 'GET' })
    .reply(200, {
      data: [{ id: 'u1', username: 'alice', serverName: 'Salon' }],
      meta: { total: 1 },
    })
    .persist();
}

describe('routes /api/activite', () => {
  it('sources lisibles seulement : un compte sans droit ne reçoit rien', async () => {
    const current = await open({ plex: 'personal' });
    mockSources(current.agent);
    expect((await current.browser.get('/api/activite')).json<ActivityHub>()).toEqual({
      sources: [],
      servers: [],
    });
    const now = (await current.browser.get('/api/activite/en-cours')).json<HubNow>();
    expect(now.sessions).toEqual([]);
    const history = (await current.browser.get('/api/activite/historique')).json<HubHistory>();
    expect(history.rows).toEqual([]);
  });

  it('Tracearr seul : ses lectures, sans celles de Tautulli', async () => {
    const current = await open({ tracearr: 'read' });
    mockSources(current.agent);
    const hub = (await current.browser.get('/api/activite')).json<ActivityHub>();
    expect(hub).toEqual({
      sources: ['tracearr'],
      servers: [{ key: 'salon', name: 'Salon', kind: null }],
    });
    const history = (await current.browser.get('/api/activite/historique')).json<HubHistory>();
    expect(history.rows.map((row) => row.sources)).toEqual([['tracearr']]);
  });

  it('deux sources : lectures dédoublonnées, statistiques, filtre par serveur', async () => {
    const current = await open({ tracearr: 'read', tautulli: 'read' });
    mockSources(current.agent);
    const hub = (await current.browser.get('/api/activite')).json<ActivityHub>();
    expect(hub.servers).toEqual([{ key: 'salon', name: 'Salon', kind: 'plex' }]);
    const now = (await current.browser.get('/api/activite/en-cours')).json<HubNow>();
    expect(now.sessions).toHaveLength(1);
    expect(now.sessions[0]?.sources).toEqual(['tracearr', 'tautulli']);
    const history = (await current.browser.get('/api/activite/historique')).json<HubHistory>();
    expect(history.rows).toHaveLength(1);
    expect(history.rows[0]?.sources).toEqual(['tracearr', 'tautulli']);
    const summary = (
      await current.browser.get('/api/activite/resume?period=week')
    ).json<HubSummary>();
    expect(summary.totals.plays).toBe(1);
    expect(summary.recent).toHaveLength(1);
    const stats = (
      await current.browser.get('/api/activite/statistiques?period=month')
    ).json<HubStats>();
    expect(stats.totals).toMatchObject({ plays: 1, transcodePercent: 100 });
    const other = (
      await current.browser.get('/api/activite/historique?server=Chalet')
    ).json<HubHistory>();
    expect(other.rows).toEqual([]);
  });
});

describe('widget « Activité média en cours » (#603)', () => {
  it('lectures fusionnées de toutes les sources, Emby compris, et historique fusionné', async () => {
    const current = await open({ tracearr: 'read', tautulli: 'read', emby: 'read' });
    applyServicePatch(current.database.db, 'emby', { url: EMBY, apiKey: 'e-key' });
    mockSources(current.agent);
    const emby = current.agent.get(EMBY);
    emby
      .intercept({ path: '/emby/Sessions', method: 'GET' })
      .reply(200, [
        {
          Id: 's',
          UserName: 'bob',
          NowPlayingItem: { Id: '1', Type: 'Movie', Name: 'Film Emby' },
          PlayState: { PlayMethod: 'DirectPlay' },
        },
      ])
      .persist();
    emby
      .intercept({ path: '/emby/System/Info', method: 'GET' })
      .reply(200, { ServerName: 'Grenier' })
      .persist();
    const body = (
      await current.browser.get('/api/tableau-de-bord/widget/plex')
    ).json<DashboardActivity>();
    expect(body.available).toBe(true);
    expect(body.now.streamCount).toBe(2);
    expect(body.now.sessions.map((row) => [row.title, row.sources])).toEqual(
      expect.arrayContaining([
        ['Orbite Basse', ['tracearr', 'tautulli']],
        ['Film Emby', ['emby']],
      ]),
    );
    expect(body.history).toHaveLength(1);
    expect(body.history[0]?.sources).toEqual(['tracearr', 'tautulli']);
  });

  it('aucune source lisible : widget indisponible', async () => {
    const current = await open({ plex: 'personal' });
    mockSources(current.agent);
    const body = (
      await current.browser.get('/api/tableau-de-bord/widget/plex')
    ).json<DashboardActivity>();
    expect(body).toMatchObject({ available: false, history: [] });
    expect(body.now.sessions).toEqual([]);
  });
});
