// SPDX-License-Identifier: AGPL-3.0-or-later
// Activité factice d'un serveur média (une lecture en cours), partagée par les
// tests des pages d'activité et du tableau de bord ; lectures fusionnées
// (Plex et Emby) et lecture de l'historique fusionné pour le widget
// « Activité média en cours » (#603).

import type { Activity, HubNow, HubPlay, HubSession } from '@hubarr/shared';

export const ACTIVITY: Activity = {
  enabled: true,
  configured: true,
  connected: true,
  error: null,
  streamCount: 1,
  directPlayCount: 1,
  directStreamCount: 0,
  transcodeCount: 0,
  bandwidth: { totalKbps: 8000, lanKbps: 8000, wanKbps: 0 },
  totalBitrate: null,
  sessions: [
    {
      sessionKey: '1',
      ratingKey: '42',
      quickLook: null,
      state: 'playing',
      title: 'Orbite Basse',
      grandparentTitle: null,
      episodeCode: null,
      year: '2019',
      mediaType: 'movie',
      poster: null,
      serverName: null,
      userDisplayName: 'alice',
      product: 'Plex Web',
      player: 'Chrome',
      device: null,
      platform: null,
      quality: '1080p',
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
      bandwidthKbps: 8000,
      progressPercent: 40,
      durationMs: 6_000_000,
      viewOffsetMs: 2_400_000,
    },
  ],
};

const [PLEX_SESSION] = ACTIVITY.sessions;
if (PLEX_SESSION === undefined) throw new Error('ACTIVITY sans lecture');

const hubSession = (partial: Partial<HubSession>): HubSession => ({
  ...PLEX_SESSION,
  id: 'tautulli:1',
  sources: ['tautulli'],
  serverKey: 'salon',
  terminateId: null,
  ratingSource: 'tautulli',
  ...partial,
});

/** Une lecture sur Plex (Tautulli) et une sur Emby. */
export const HUB_NOW: HubNow = {
  sources: [
    { service: 'tautulli', available: true },
    { service: 'emby', available: true },
  ],
  streamCount: 2,
  directPlayCount: 2,
  directStreamCount: 0,
  transcodeCount: 0,
  bandwidthKbps: 8000,
  sessions: [
    hubSession({}),
    hubSession({
      id: 'emby:s',
      sources: ['emby'],
      sessionKey: 's',
      ratingKey: null,
      ratingSource: null,
      title: 'Film Emby',
      userDisplayName: 'bob',
      serverKey: 'grenier',
    }),
  ],
};

export const HUB_PLAY: HubPlay = {
  id: 'p1',
  sources: ['tautulli'],
  serverKey: 'salon',
  serverName: 'Salon',
  mediaType: 'episode',
  title: 'Pilote',
  showTitle: 'Station Polaire',
  episodeCode: 'S01E01',
  year: null,
  poster: null,
  quickLook: null,
  ratingKey: null,
  ratingSource: null,
  userName: 'alice',
  userKey: null,
  startedAt: 1_790_000_000,
  stoppedAt: 1_790_003_000,
  watchedMs: 3_000_000,
  totalDurationMs: 3_000_000,
  percentComplete: 100,
  platform: null,
  product: null,
  player: null,
  device: null,
  quality: null,
  transcodeDecision: 'direct play',
  videoDecision: null,
  audioDecision: null,
  bitrateKbps: null,
  watched: true,
};
