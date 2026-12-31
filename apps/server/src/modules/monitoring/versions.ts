// SPDX-License-Identifier: AGPL-3.0-or-later
// Version installée et mise à jour disponible de chaque cible du monitoring.
//
// Version : endpoint système du service (`system/status` des *arr et de
// Bazarr, `settings/about` de Seerr, `app/version` de qBittorrent,
// `session-get` de Transmission, `daemon.get_version` de Deluge, `version` de
// SABnzbd et NZBGet, `get_tautulli_info`, `System/Info` d'Emby et de Jellyfin, racine de
// Plex, `/api/5/version` de Glances, `/api/v1/version` de gpu-dashboard, `app-info` de BookOrbit, `/status`
// d'Audiobookshelf). TMDB et Gluetun n'en ont pas.
//
// Mise à jour : Radarr, Sonarr et Prowlarr la donnent (`/update` : entrée
// `latest` non installée), Plex aussi (`/updater/status`, jeton du
// propriétaire) ; pour les autres, ou si cet appel échoue, dernière
// release GitHub du projet (`SERVICE_RELEASE_SOURCES`) comparée à la version
// installée, si l'option GitHub est active.

import { isInstanceType, isNewerVersion, type ServiceId, type ServiceUpdate } from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { httpFor } from '../activity/routes';
import { getInstanceBySlug } from '../instances/instances';
import {
  apiKeyServiceClient,
  arrClient,
  audiobookshelfClient,
  bookorbitClient,
} from '../services/clients';
import { torrentClient } from '../torrents/clients';
import { usenetClient } from '../usenet/routes';
import type { LatestRelease } from '../../integrations/github/releases';

export interface MonitoredTarget {
  key: string;
  service: ServiceId;
  instance: string | null;
  name: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const text = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : null;

function instanceRow(app: FastifyInstance, target: MonitoredTarget) {
  if (!isInstanceType(target.service)) return null;
  if (target.instance === null) return null;
  return getInstanceBySlug(app.db, target.service, target.instance);
}

/** Version installée, `null` si le service n'en donne pas. Lève si l'appel échoue. */
export async function readVersion(
  app: FastifyInstance,
  target: MonitoredTarget,
): Promise<string | null> {
  switch (target.service) {
    case 'radarr':
    case 'sonarr': {
      const row = instanceRow(app, target);
      if (row === null) return null;
      const status = await arrClient(app, row).get('/api/v3/system/status');
      return isRecord(status) ? text(status.version) : null;
    }
    case 'lidarr': {
      const row = instanceRow(app, target);
      if (row === null) return null;
      const status = await arrClient(app, row).get('/api/v1/system/status');
      return isRecord(status) ? text(status.version) : null;
    }
    case 'prowlarr':
    case 'chaptarr': {
      const status = await apiKeyServiceClient(app, target.service).get('/api/v1/system/status');
      return isRecord(status) ? text(status.version) : null;
    }
    case 'bazarr': {
      const status = await apiKeyServiceClient(app, 'bazarr').get('/api/system/status');
      return isRecord(status) && isRecord(status.data) ? text(status.data.bazarr_version) : null;
    }
    case 'seerr': {
      const about = await apiKeyServiceClient(app, 'seerr').get('/api/v1/settings/about');
      return isRecord(about) ? text(about.version) : null;
    }
    case 'qbittorrent':
    case 'transmission':
    case 'deluge':
      return text(await torrentClient(app, target.service).version());
    case 'sabnzbd':
    case 'nzbget':
      return text(await usenetClient(app, target.service).version());
    case 'tautulli': {
      const info = await httpFor(app, 'tautulli')?.get('/api/v2', { cmd: 'get_tautulli_info' });
      const data = isRecord(info) && isRecord(info.response) ? info.response.data : undefined;
      return isRecord(data) ? text(data.tautulli_version) : null;
    }
    case 'emby':
    case 'jellyfin': {
      const info = await httpFor(app, target.service)?.get('/System/Info');
      return isRecord(info) ? text(info.Version) : null;
    }
    case 'plex': {
      const root = await httpFor(app, 'plex')?.get('/');
      return isRecord(root) && isRecord(root.MediaContainer)
        ? text(root.MediaContainer.version)
        : null;
    }
    case 'tracearr': {
      const health = await httpFor(app, 'tracearr')?.get('/api/v1/public/health');
      return isRecord(health) ? text(health.version) : null;
    }
    case 'bookorbit':
      return bookorbitClient(app).version();
    case 'audiobookshelf':
      return audiobookshelfClient(app).version();
    case 'truenas':
      return app.truenas.version();
    case 'glances':
      return app.glances.version();
    case 'gpu':
      return app.gpu.version();
    case 'tmdb':
    case 'gluetun':
    case 'audible':
      return null;
  }
}

/**
 * Mise à jour de Plex (`/updater/status`) : la première version proposée
 * (`Release`), `null` s'il n'y en a pas ; `undefined` si l'appel échoue (jeton
 * d'un utilisateur partagé, sans droit sur le serveur).
 */
async function plexUpdate(app: FastifyInstance): Promise<ServiceUpdate | null | undefined> {
  try {
    const status = await httpFor(app, 'plex')?.get('/updater/status');
    if (!isRecord(status) || !isRecord(status.MediaContainer)) return undefined;
    const releases = status.MediaContainer.Release;
    const release: unknown = Array.isArray(releases) ? (releases as unknown[])[0] : undefined;
    const version = isRecord(release) ? text(release.version) : null;
    return version === null ? null : { version, source: 'service', url: null };
  } catch {
    return undefined;
  }
}

/** Chemin de la liste des mises à jour des services qui l'exposent. */
function updatePath(service: ServiceId): string | null {
  if (service === 'radarr' || service === 'sonarr') return '/api/v3/update';
  if (service === 'prowlarr' || service === 'lidarr' || service === 'chaptarr')
    return '/api/v1/update';
  return null;
}

/**
 * Mise à jour signalée par le service lui-même : `null` s'il n'y en a pas,
 * `undefined` s'il ne l'expose pas ou si l'appel échoue (repli GitHub).
 */
export async function serviceReportedUpdate(
  app: FastifyInstance,
  target: MonitoredTarget,
): Promise<ServiceUpdate | null | undefined> {
  if (target.service === 'truenas') return app.truenas.checkUpdate();
  if (target.service === 'plex') return plexUpdate(app);
  const path = updatePath(target.service);
  if (path === null) return undefined;
  try {
    let list: unknown;
    if (target.service === 'prowlarr' || target.service === 'chaptarr') {
      list = await apiKeyServiceClient(app, target.service).get(path);
    } else {
      const row = instanceRow(app, target);
      if (row === null) return undefined;
      list = await arrClient(app, row).get(path);
    }
    if (!Array.isArray(list)) return undefined;
    const latest: unknown = (list as unknown[]).find(
      (entry) => isRecord(entry) && entry.latest === true,
    );
    if (!isRecord(latest)) return null;
    const version = text(latest.version);
    if (version === null || latest.installed === true) return null;
    return { version, source: 'service', url: null };
  } catch {
    return undefined;
  }
}

/** Mise à jour d'après la dernière release GitHub, `null` si la version installée est à jour. */
export function githubUpdate(
  release: LatestRelease | null,
  current: string | null,
): ServiceUpdate | null {
  if (release === null || current === null) return null;
  return isNewerVersion(release.version, current)
    ? { version: release.version, source: 'github', url: release.url }
    : null;
}
