// SPDX-License-Identifier: AGPL-3.0-or-later
// Environnement commun des tests de la chaîne « Livres audio » (#510, #531) :
// Prowlarr simulé (tag 7 sur les indexeurs 1 et 3, 3 désactivé), SABnzbd et
// qBittorrent simulés, Audible activé, et une série suivie par l'admin avec
// un tome sorti (« The Way of Kings », B003P2WO5E, marché `us`).

import type { AudiobookClient } from '@hubarr/shared';
import { audibleBook, audibleFollow, users } from '../../../src/db/schema';
import { applyServicePatch } from '../../../src/modules/services/config';
import { SETTING_KEYS, setSetting } from '../../../src/modules/settings/settings';
import { fakeRadarr } from '../movies/radarr-env';
import { prowlarrEnv, rawIndexer, type ProwlarrEnv } from '../prowlarr/prowlarr-env';
import { ORIGINS, fakeUpstream } from '../torrents/torrent-env';

export const SAB_ORIGIN = 'http://sabnzbd.test:8080';
export const BOOK_ASIN = 'B003P2WO5E';

export async function audiobooksEnv(options: Parameters<typeof prowlarrEnv>[0] = {}) {
  const env = await prowlarrEnv(options);
  const { database, prowlarr } = env;
  applyServicePatch(database.db, 'audible', { enabled: true });
  applyServicePatch(database.db, 'sabnzbd', { url: SAB_ORIGIN, apiKey: 'sab-key' });
  const sab = fakeRadarr(env.agent, SAB_ORIGIN);
  sab.on('GET', '/api', { categories: ['*', 'audiobooks', 'movies'] });
  const qbit = fakeUpstream(env.agent, ORIGINS.qbittorrent);
  qbit.on('POST /api/v2/auth/login', {
    text: 'Ok.',
    headers: { 'set-cookie': 'QBT_SID_8080=sess1; HttpOnly' },
  });
  prowlarr.on('GET', '/api/v1/tag', [
    { id: 7, label: 'audiobooks' },
    { id: 8, label: 'films' },
  ]);
  prowlarr.on('GET', '/api/v1/indexer', [
    rawIndexer(1, { tags: [7], language: 'en-US' }),
    rawIndexer(2, { tags: [8] }),
    rawIndexer(3, { tags: [7], enable: false }),
  ]);
  const userId =
    database.db.select({ id: users.id }).from(users).get()?.id ??
    (() => {
      throw new Error('compte absent');
    })();
  const followId = database.db
    .insert(audibleFollow)
    .values({
      userId,
      kind: 'series',
      asin: 'B0SERIES01',
      market: 'us',
      title: 'The Stormlight Archive',
      authors: 'Brandon Sanderson',
    })
    .returning({ id: audibleFollow.id })
    .get().id;
  database.db
    .insert(audibleBook)
    .values({
      followId,
      asin: BOOK_ASIN,
      title: 'The Way of Kings',
      sequence: '1',
      releaseDate: '2010-08-31',
      authors: 'Brandon Sanderson',
      releasedNotified: true,
    })
    .run();
  return { env, sab, qbit, followId, userId };
}

/** Configure qBittorrent (en plus de SABnzbd, déjà là). */
export function withQbittorrent(env: ProwlarrEnv): void {
  applyServicePatch(env.database.db, 'qbittorrent', {
    url: ORIGINS.qbittorrent,
    user: 'admin',
    password: 'secret',
  });
}

/** Chaîne prête, avec le client donné (SABnzbd par défaut). */
export function configure(
  database: ProwlarrEnv['database'],
  client: AudiobookClient = 'sabnzbd',
): void {
  setSetting(database.db, SETTING_KEYS.audiobooks, {
    enabled: true,
    tagId: 7,
    client,
    category: 'audiobooks',
    categories: [3030],
    languages: [],
  });
}

export const versionsUrl = (followId: number, asin = BOOK_ASIN) =>
  `/api/audible/${String(followId)}/livres/${asin}/versions`;

export const downloadUrl = (followId: number, asin = BOOK_ASIN) =>
  `/api/audible/${String(followId)}/livres/${asin}/telecharger`;

export const autoSearchUrl = (followId: number, asin = BOOK_ASIN) =>
  `/api/audible/${String(followId)}/livres/${asin}/chercher`;
