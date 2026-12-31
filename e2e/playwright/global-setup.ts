// SPDX-License-Identifier: AGPL-3.0-or-later
// Mise en place des E2E : installation de Hubarr sur une base neuve (langue,
// admin), instances Radarr « Films », Sonarr « Séries » et Lidarr « Musique », Chaptarr, Prowlarr, Bazarr et
// les clients de téléchargement branchés sur les faux services, session de l'admin enregistrée pour tous les tests.

import { mkdir } from 'node:fs/promises';
import { request, type APIRequestContext } from '@playwright/test';
import {
  ACTIVITY,
  ADMIN,
  BAZARR_KEY,
  DOWNLOADS,
  LIDARR_KEY,
  CHAPTARR_KEY,
  MOCKS_URL,
  PROWLARR_KEY,
  RADARR_KEY,
  SEERR_KEY,
  SONARR_KEY,
  TMDB_KEY,
  TRUENAS_KEY,
  GLANCES_PASSWORD,
  GPU_KEY,
  BOOKORBIT_READ_KEY,
  AUDIOBOOKSHELF_READ_KEY,
} from './specs/env';

async function csrf(api: APIRequestContext): Promise<string> {
  const response = await api.get('/api/auth/csrf');
  return ((await response.json()) as { token: string }).token;
}

async function post(api: APIRequestContext, url: string, token: string, data: object) {
  const response = await api.post(url, { data, headers: { 'x-csrf-token': token } });
  const text = await response.text();
  if (!response.ok()) throw new Error(`${url} : ${response.status()} ${text}`);
  // Certaines routes répondent 204 sans corps (`/api/setup/locale`).
  return (text === '' ? {} : JSON.parse(text)) as Record<string, unknown>;
}

export default async function globalSetup(): Promise<void> {
  const api = await request.newContext({
    baseURL: process.env.E2E_BASE_URL ?? 'http://e2e-app:7070',
  });
  let token = await csrf(api);
  await post(api, '/api/setup/locale', token, { locale: 'fr' });
  const admin = await post(api, '/api/setup/admin', token, {
    email: ADMIN.email,
    displayName: 'Admin E2E',
    password: ADMIN.password,
    passwordConfirm: ADMIN.password,
  });
  token = typeof admin.csrfToken === 'string' ? admin.csrfToken : await csrf(api);
  await post(api, '/api/admin/instances/radarr/add', token, {
    name: 'Films',
    url: `${MOCKS_URL}/radarr`,
    apiKey: RADARR_KEY,
  });
  await post(api, '/api/admin/instances/sonarr/add', token, {
    name: 'Séries',
    url: `${MOCKS_URL}/sonarr`,
    apiKey: SONARR_KEY,
  });
  await post(api, '/api/admin/instances/lidarr/add', token, {
    name: 'Musique',
    url: `${MOCKS_URL}/lidarr`,
    apiKey: LIDARR_KEY,
  });
  await post(api, '/api/admin/settings', token, {
    services: {
      chaptarr: { url: `${MOCKS_URL}/chaptarr`, apiKey: CHAPTARR_KEY },
      prowlarr: { url: `${MOCKS_URL}/prowlarr`, apiKey: PROWLARR_KEY },
      bazarr: { url: `${MOCKS_URL}/bazarr`, apiKey: BAZARR_KEY },
      qbittorrent: { url: `${MOCKS_URL}/qbittorrent`, ...DOWNLOADS.qbittorrent },
      transmission: { url: `${MOCKS_URL}/transmission-mock`, ...DOWNLOADS.transmission },
      deluge: { url: `${MOCKS_URL}/deluge`, ...DOWNLOADS.deluge },
      sabnzbd: { url: `${MOCKS_URL}/sabnzbd`, ...DOWNLOADS.sabnzbd },
      nzbget: { url: `${MOCKS_URL}/nzbget`, ...DOWNLOADS.nzbget },
      gluetun: { url: `${MOCKS_URL}/gluetun`, ...DOWNLOADS.gluetun },
      tautulli: { url: `${MOCKS_URL}/tautulli`, ...ACTIVITY.tautulli },
      tracearr: { url: `${MOCKS_URL}/tracearr`, ...ACTIVITY.tracearr },
      emby: { url: `${MOCKS_URL}/emby-mock`, ...ACTIVITY.emby },
      jellyfin: { url: `${MOCKS_URL}/jellyfin`, ...ACTIVITY.jellyfin },
      plex: { url: `${MOCKS_URL}/plex`, ...ACTIVITY.plex },
      seerr: { url: `${MOCKS_URL}/seerr`, apiKey: SEERR_KEY },
      tmdb: { apiKey: TMDB_KEY },
      // Faux TrueNAS en http (ws://) : l'avertissement d'adresse en clair s'affiche.
      truenas: { url: `${MOCKS_URL}/truenas`, apiKey: TRUENAS_KEY },
      // Mot de passe seul : utilisateur `glances` par défaut (ticket #398).
      glances: { url: `${MOCKS_URL}/glances`, password: GLANCES_PASSWORD },
      gpu: { url: `${MOCKS_URL}/gpu`, apiKey: GPU_KEY },
      // Clé en lecture seule, celle que recommande la documentation (#507).
      bookorbit: { url: `${MOCKS_URL}/bookorbit`, apiKey: BOOKORBIT_READ_KEY },
      // Clé d'un simple utilisateur, celle que recommande la documentation (#616).
      audiobookshelf: { url: `${MOCKS_URL}/audiobookshelf`, apiKey: AUDIOBOOKSHELF_READ_KEY },
      // Sans clé : activé seulement (faux catalogue par HUBARR_AUDIBLE_API_URL, ticket #459).
      audible: { enabled: true },
    },
    audible: { market: 'fr' },
  });
  await mkdir('.auth', { recursive: true });
  await api.storageState({ path: '.auth/admin.json' });
  await api.dispose();
}
