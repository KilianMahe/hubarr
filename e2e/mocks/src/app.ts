// SPDX-License-Identifier: AGPL-3.0-or-later
// Serveur de faux upstreams. Chaque service simulé est monté sous
// son propre préfixe (`/radarr`, puis `/sonarr`, `/qbittorrent`… au fil des
// phases) avec ses fixtures, de faux canaux de notification (`/ntfy`, `/discord`, `/pushover`, `/webhook`), un faux GitHub (`/github`) et un faux plex.tv (`/plextv`) ; `POST /<service>/__reset` remet son état à zéro.

import Fastify, { type FastifyInstance } from 'fastify';
import { embyMock, plexMock, tautulliMock, tracearrMock } from './activity/routes';
import { bazarrMock } from './bazarr/routes';
import { seerrMock } from './seerr/routes';
import {
  delugeMock,
  gluetunMock,
  nzbgetMock,
  qbittorrentMock,
  sabnzbdMock,
  transmissionMock,
} from './downloads/routes';
import { githubMock } from './github/routes';
import { plexTvMock } from './plex-tv/routes';
import { ntfyMock } from './ntfy/routes';
import { discordMock, pushoverMock, webhookMock, webPushMock } from './notify/routes';
import { prowlarrMock } from './prowlarr/routes';
import { radarrMock } from './radarr/routes';
import { sonarrMock } from './sonarr/routes';
import { tmdbMock } from './tmdb/routes';
import { trueNasMock } from './truenas/routes';

export const MOCKED_SERVICES = [
  'radarr',
  'sonarr',
  'prowlarr',
  'bazarr',
  'qbittorrent',
  'transmission',
  'deluge',
  'sabnzbd',
  'nzbget',
  'gluetun',
  'tautulli',
  'tracearr',
  'emby',
  'plex',
  'seerr',
  'tmdb',
  'ntfy',
  'discord',
  'pushover',
  'webhook',
  'webpush',
  'github',
  'plextv',
  'truenas',
] as const;

export function buildMocks(): FastifyInstance {
  const app = Fastify({ logger: false });

  app.get('/health', () => ({ status: 'ok', services: [...MOCKED_SERVICES] }));
  void app.register(radarrMock, { prefix: '/radarr' });
  void app.register(sonarrMock, { prefix: '/sonarr' });
  void app.register(prowlarrMock, { prefix: '/prowlarr' });
  void app.register(bazarrMock, { prefix: '/bazarr' });
  void app.register(qbittorrentMock, { prefix: '/qbittorrent' });
  // Préfixe distinct : une URL qui finit par `/transmission` est ramenée à sa base (comme l'original).
  void app.register(transmissionMock, { prefix: '/transmission-mock' });
  void app.register(delugeMock, { prefix: '/deluge' });
  void app.register(sabnzbdMock, { prefix: '/sabnzbd' });
  void app.register(nzbgetMock, { prefix: '/nzbget' });
  void app.register(gluetunMock, { prefix: '/gluetun' });
  void app.register(tautulliMock, { prefix: '/tautulli' });
  void app.register(tracearrMock, { prefix: '/tracearr' });
  // Préfixe distinct : Hubarr ajoute `/emby` à l'URL d'Emby.
  void app.register(embyMock, { prefix: '/emby-mock' });
  void app.register(plexMock, { prefix: '/plex' });
  void app.register(seerrMock, { prefix: '/seerr' });
  void app.register(tmdbMock, { prefix: '/tmdb' });
  void app.register(ntfyMock, { prefix: '/ntfy' });
  void app.register(discordMock, { prefix: '/discord' });
  void app.register(pushoverMock, { prefix: '/pushover' });
  void app.register(webhookMock, { prefix: '/webhook' });
  void app.register(webPushMock, { prefix: '/webpush' });
  void app.register(githubMock, { prefix: '/github' });
  void app.register(plexTvMock, { prefix: '/plextv' });
  // WebSocket : `/truenas/api/current`, `/truenas/websocket`, `/truenas-2410/websocket`.
  void app.register(trueNasMock);

  return app;
}
