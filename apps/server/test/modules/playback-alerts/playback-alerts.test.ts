// SPDX-License-Identifier: AGPL-3.0-or-later
// Alertes de lecture (lot 34) : dédoublonnage des lectures entre sources,
// règles (transcodages, bande passante, 4K transcodée), sondeur (notification
// au franchissement seulement, de nouveau après retour sous le seuil, une
// fois par lecture 4K, source injoignable ignorée), réglages et droits.

import {
  playbackAlertsResponseSchema,
  type Activity,
  type ActivityServiceId,
  type ActivitySession,
  type PlaybackAlertSettings,
  DEFAULT_PLAYBACK_ALERT_SETTINGS,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { MockAgent } from 'undici';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../../../src/app';
import type { AppDatabase } from '../../../src/db/client';
import {
  evaluatePlayback,
  isTranscoded4k,
  mergeSessions,
} from '../../../src/modules/playback-alerts/rules';
import { savePlaybackAlertSettings } from '../../../src/modules/playback-alerts/settings';
import { applyServicePatch } from '../../../src/modules/services/config';
import {
  TestBrowser,
  UNUSED_DATA_DIR,
  createTestDatabase,
  createUser,
  demoteUser,
} from '../../helpers';
import { EMAIL, PASSWORD, noDns } from '../movies/radarr-env';

function session(overrides: Partial<ActivitySession> = {}): ActivitySession {
  return {
    sessionKey: '1',
    ratingKey: '10',
    quickLook: null,
    state: 'playing',
    title: 'Le Film',
    grandparentTitle: null,
    episodeCode: null,
    year: '2026',
    mediaType: 'movie',
    poster: null,
    serverName: null,
    userDisplayName: 'alice',
    product: 'Plex Web',
    player: 'Firefox',
    device: null,
    platform: null,
    quality: '1080p',
    sourceResolution: '1080p',
    videoDecision: 'direct play',
    audioDecision: 'direct play',
    subtitleDecision: null,
    dynamicRange: null,
    videoCodec: 'h264',
    streamVideoCodec: 'h264',
    audioCodec: 'aac',
    streamAudioCodec: 'aac',
    transcodeDecision: 'direct play',
    location: 'lan',
    bandwidthKbps: 10_000,
    progressPercent: 10,
    ...overrides,
  };
}

const transcode = (overrides: Partial<ActivitySession> = {}) =>
  session({ transcodeDecision: 'transcode', videoDecision: 'transcode', ...overrides });

const SETTINGS: PlaybackAlertSettings = {
  transcodesEnabled: true,
  transcodesMax: 1,
  bandwidthEnabled: true,
  bandwidthMaxMbps: 25,
  transcode4kEnabled: true,
};

describe('dédoublonnage', () => {
  it('Plex et Tautulli : même clé de session', () => {
    const merged = mergeSessions([
      { service: 'tautulli', sessions: [session({ userDisplayName: 'Alice (salon)' })] },
      { service: 'plex', sessions: [session(), session({ sessionKey: '2', title: 'Autre' })] },
    ]);
    expect(merged.map((item) => [item.service, item.session.sessionKey])).toEqual([
      ['plex', '1'],
      ['plex', '2'],
    ]);
  });

  it('Emby et Tracearr : même titre (code d’épisode ignoré) et même utilisateur', () => {
    const merged = mergeSessions([
      {
        service: 'tracearr',
        sessions: [
          session({
            sessionKey: 'uuid-1',
            title: 'Série — S01E02 · Épisode',
            userDisplayName: 'Bob',
          }),
          // Même titre, autre spectateur et autre lecteur : une autre lecture.
          session({
            sessionKey: 'uuid-2',
            title: 'Série — S01E02 · Épisode',
            userDisplayName: 'Carol',
            player: 'TV',
          }),
        ],
      },
      {
        service: 'emby',
        sessions: [
          session({ sessionKey: 'e1', title: 'Série - S01E02 - Episode', userDisplayName: 'bob' }),
        ],
      },
    ]);
    expect(merged.map((item) => item.session.sessionKey)).toEqual(['e1', 'uuid-2']);
  });

  it('deux lectures d’une même source ne sont jamais fusionnées', () => {
    expect(
      mergeSessions([{ service: 'plex', sessions: [session(), session({ sessionKey: '2' })] }]),
    ).toHaveLength(2);
  });
});

describe('règles', () => {
  it('4K transcodée : vidéo transcodée d’un fichier 4K seulement', () => {
    expect(isTranscoded4k(transcode({ sourceResolution: '4K' }))).toBe(true);
    expect(isTranscoded4k(transcode({ sourceResolution: '4K', videoDecision: 'copy' }))).toBe(
      false,
    );
    expect(isTranscoded4k(transcode())).toBe(false);
    expect(isTranscoded4k(session({ sourceResolution: '4K' }))).toBe(false);
  });

  it('seuils franchis au-delà de la limite seulement', () => {
    const one = mergeSessions([{ service: 'plex', sessions: [transcode()] }]);
    expect(evaluatePlayback(one, SETTINGS)).toMatchObject({
      streams: 1,
      transcodes: 1,
      bandwidthMbps: 10,
      breached: [],
    });
    const many = mergeSessions([
      {
        service: 'plex',
        sessions: [
          transcode(),
          transcode({ sessionKey: '2', title: 'B', sourceResolution: '4K', bandwidthKbps: 16_049 }),
        ],
      },
    ]);
    expect(evaluatePlayback(many, SETTINGS)).toMatchObject({
      transcodes: 2,
      bandwidthMbps: 26,
      breached: ['transcodes', 'bandwidth', 'transcode_4k'],
    });
    expect(evaluatePlayback(many, DEFAULT_PLAYBACK_ALERT_SETTINGS).breached).toEqual([]);
  });
});

let app: FastifyInstance;
let database: AppDatabase;
let agent: MockAgent;
let browser: TestBrowser;
let activities: Map<ActivityServiceId, Activity | Error>;
/** Lectures partagées demandées (`activity.<service>`). */
let reads: string[];
let emitted: { event: string; key: string; values: unknown; path: string | undefined }[];

function activity(sessions: ActivitySession[]): Activity {
  return {
    enabled: true,
    configured: true,
    connected: true,
    error: null,
    streamCount: sessions.length,
    directPlayCount: 0,
    directStreamCount: 0,
    transcodeCount: 0,
    bandwidth: null,
    totalBitrate: null,
    sessions,
  };
}

beforeEach(async () => {
  emitted = [];
  agent = new MockAgent();
  agent.disableNetConnect();
  database = await createTestDatabase();
  applyServicePatch(database.db, 'plex', { url: 'http://plex.test', apiKey: 'k' });
  applyServicePatch(database.db, 'tautulli', { url: 'http://tautulli.test', apiKey: 'k' });
  activities = new Map();
  app = buildApp({
    database,
    dataDir: UNUSED_DATA_DIR,
    dispatcher: agent,
    watchSyncIntervalMs: 0,
    ...noDns,
  });
  reads = [];
  vi.spyOn(app.live, 'shared').mockImplementation((key: string) => {
    reads.push(key);
    const value = activities.get(key.replace('activity.', '') as ActivityServiceId);
    if (value === undefined) return Promise.reject(new Error(`lecture inattendue : ${key}`));
    return value instanceof Error ? Promise.reject(value) : Promise.resolve(value);
  });
  vi.spyOn(app.notifications, 'emit').mockImplementation((event, payload) => {
    emitted.push({ event, key: payload.key, values: payload.values, path: payload.path });
    return Promise.resolve('sent');
  });
  await createUser(database, { email: EMAIL, password: PASSWORD, role: 'admin' });
  browser = new TestBrowser(() => app);
  expect((await browser.login({ email: EMAIL, password: PASSWORD })).statusCode).toBe(200);
});

afterEach(async () => {
  vi.restoreAllMocks();
  await app.close();
  await agent.close();
});

describe('sondeur', () => {
  it('sans règle active : aucune lecture', async () => {
    await app.playbackAlerts.tick();
    expect(app.playbackAlerts.snapshot()).toBeNull();
    expect(reads).toEqual([]);
  });

  it('notifie au franchissement, pas tant qu’il dure, de nouveau après retour', async () => {
    savePlaybackAlertSettings(database.db, { transcodesEnabled: true, transcodesMax: 1 });
    const two = [transcode(), transcode({ sessionKey: '2', title: 'B' })];
    activities.set('plex', activity(two));
    // Tautulli voit les mêmes lectures : comptées une fois.
    activities.set('tautulli', activity(two));
    await app.playbackAlerts.tick();
    expect(emitted).toEqual([
      {
        event: 'playback_alert',
        key: 'playback:transcodes',
        values: { message: '2 simultaneous transcodes (limit: 1).' },
        path: '/activite/en-cours',
      },
    ]);
    expect(app.playbackAlerts.snapshot()).toMatchObject({
      sources: ['tautulli', 'plex'],
      streams: 2,
      transcodes: 2,
      breached: ['transcodes'],
    });
    await app.playbackAlerts.tick();
    expect(emitted).toHaveLength(1);
    activities.set('plex', activity([transcode()]));
    activities.set('tautulli', activity([transcode()]));
    await app.playbackAlerts.tick();
    activities.set('plex', activity(two));
    await app.playbackAlerts.tick();
    expect(emitted).toHaveLength(2);
  });

  it('4K transcodée : une alerte par lecture ; source injoignable ignorée', async () => {
    savePlaybackAlertSettings(database.db, { transcode4kEnabled: true });
    activities.set(
      'plex',
      activity([transcode({ sourceResolution: '4K', title: 'Dune', player: 'Salon' })]),
    );
    activities.set('tautulli', new Error('injoignable'));
    await app.playbackAlerts.tick();
    await app.playbackAlerts.tick();
    expect(emitted).toEqual([
      {
        event: 'playback_alert',
        key: 'playback:transcode_4k:plex:1',
        values: { message: 'alice is watching Dune as transcoded 4K (Salon).' },
        path: '/activite/en-cours',
      },
    ]);
    expect(app.playbackAlerts.snapshot()?.sources).toEqual(['plex']);
  });
});

describe('réglages', () => {
  it('valeurs par défaut, enregistrement, bornes, relevé immédiat', async () => {
    const read = await browser.get('/api/admin/settings/playback-alerts');
    expect(playbackAlertsResponseSchema.parse(read.json())).toEqual({
      settings: DEFAULT_PLAYBACK_ALERT_SETTINGS,
      snapshot: null,
    });
    const saved = await browser.post('/api/admin/settings/playback-alerts', {
      bandwidthEnabled: true,
      bandwidthMaxMbps: 40,
    });
    expect(playbackAlertsResponseSchema.parse(saved.json()).settings).toMatchObject({
      bandwidthEnabled: true,
      bandwidthMaxMbps: 40,
      transcodesEnabled: false,
    });
    expect(
      (await browser.post('/api/admin/settings/playback-alerts', { transcodesMax: 0 })).statusCode,
    ).toBe(400);
    activities.set('plex', activity([session()]));
    activities.set('tautulli', activity([]));
    const check = await browser.post('/api/admin/settings/playback-alerts/check', {});
    expect(playbackAlertsResponseSchema.parse(check.json()).snapshot).toMatchObject({
      streams: 1,
      bandwidthMbps: 10,
      breached: [],
    });
  });

  it('réservé aux admins', async () => {
    demoteUser(database, EMAIL, { plex: 'write' });
    expect((await browser.get('/api/admin/settings/playback-alerts')).statusCode).toBe(403);
  });
});
