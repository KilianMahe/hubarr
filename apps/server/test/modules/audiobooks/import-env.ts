// SPDX-License-Identifier: AGPL-3.0-or-later
// Fixtures communes de l'import dans BookOrbit (#511) et de sa surveillance
// (#541) : torrent du livre chez qBittorrent, fichiers sur un « disque » monté
// temporaire, chaîne prête (import réglé, BookOrbit simulé, téléchargement
// envoyé), attente de la fin d'un envoi en tâche de fond.

import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { insertDownload, latestDownload } from '../../../src/modules/audiobooks/download-store';
import { applyServicePatch } from '../../../src/modules/services/config';
import { SETTING_KEYS, setSetting } from '../../../src/modules/settings/settings';
import type { ProwlarrEnv } from '../prowlarr/prowlarr-env';
import type { FakeUpstream } from '../torrents/torrent-env';
import { BOOK_ASIN, audiobooksEnv, withQbittorrent } from './audiobooks-env';
import {
  BOOKORBIT_ORIGIN,
  fakeBookorbit,
  type FakeBookorbitOptions,
} from './bookorbit-upload-fake';

export const HASH = 'ab'.repeat(20);
export const NZO = 'SABnzbd_nzo_book';

export const importUrl = (followId: number) =>
  `/api/audible/${String(followId)}/livres/${BOOK_ASIN}/importer`;

/** Torrent du livre chez qBittorrent : progression (0 à 1), dossier, fichiers. */
export function torrent(
  qbit: FakeUpstream,
  options: { progress?: number; state?: string; files?: string[] } = {},
) {
  const files = options.files ?? ['The Way of Kings/The Way of Kings.m4b'];
  qbit.on('GET /api/v2/torrents/info', {
    body: [
      {
        hash: HASH,
        name: 'The Way of Kings',
        size: 100,
        progress: options.progress ?? 1,
        state: options.state ?? 'uploading',
        save_path: '/downloads/audiobooks',
        category: 'audiobooks',
      },
    ],
  });
  qbit.on('GET /api/v2/torrents/properties', {
    body: { name: 'The Way of Kings', save_path: '/downloads/audiobooks' },
  });
  qbit.on('GET /api/v2/torrents/files', {
    body: [
      ...files.map((name, index) => ({ index, name, size: 10, progress: 1, priority: 1 })),
      {
        index: files.length,
        name: 'The Way of Kings/skipped.mp3',
        size: 1,
        progress: 0,
        priority: 0,
      },
    ],
  });
  qbit.on('GET /api/v2/torrents/trackers', { body: [] });
  qbit.on('GET /api/v2/sync/torrentPeers', { body: { peers: {} } });
}

/** Fichiers sur le « disque » monté (`root` = `/downloads` côté client), dossier temporaire. */
async function disk(files: Record<string, string | Buffer>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'hubarr-import-'));
  for (const [path, content] of Object.entries(files)) {
    await mkdir(join(root, path, '..'), { recursive: true });
    await writeFile(join(root, path), content);
  }
  return root;
}

/** Chaîne prête sur qBittorrent, import réglé, BookOrbit simulé, téléchargement envoyé. */
export async function readyImport(
  files: Record<string, string | Buffer>,
  bookorbitOptions: FakeBookorbitOptions = {},
  client: 'qbittorrent' | 'sabnzbd' = 'qbittorrent',
  envOptions: Parameters<typeof audiobooksEnv>[0] = {},
) {
  const opened = await audiobooksEnv(envOptions);
  const env = opened.env;
  withQbittorrent(env);
  const mounted = await disk(files);
  setSetting(env.database.db, SETTING_KEYS.audiobooks, {
    enabled: true,
    tagId: 7,
    client,
    category: 'audiobooks',
    categories: [3030],
    languages: [],
    bookorbitLibraryId: 2,
    bookorbitFolderId: null,
    pathMappings: [{ from: '/downloads', to: mounted }],
  });
  applyServicePatch(env.database.db, 'bookorbit', { url: BOOKORBIT_ORIGIN, apiKey: 'bok_upload' });
  const bookorbit = fakeBookorbit(env.agent, bookorbitOptions);
  const row = insertDownload(env.database.db, {
    asin: BOOK_ASIN,
    market: 'us',
    userId: opened.userId,
    guid: 'best',
    release: 'Brandon Sanderson - The Way of Kings m4b',
    indexerId: 1,
    indexer: 'Audio',
    protocol: client === 'qbittorrent' ? 'torrent' : 'usenet',
    size: 100,
    client,
    category: 'audiobooks',
    downloadId: client === 'qbittorrent' ? HASH : NZO,
    state: 'downloading',
    error: null,
  });
  return { ...opened, env, bookorbit, row, mounted };
}

/** Ferme l'environnement et supprime le disque monté. */
export async function closeImport(
  fixture: { env: ProwlarrEnv; mounted: string } | undefined,
): Promise<void> {
  if (fixture === undefined) return;
  await fixture.env.close();
  await rm(fixture.mounted, { recursive: true, force: true });
}

/** Attend la fin de l'envoi en tâche de fond. */
export async function settled(current: ProwlarrEnv) {
  for (let i = 0; i < 200; i += 1) {
    const row = latestDownload(current.database.db, 'us', BOOK_ASIN);
    if (row !== null && row.state !== 'importing') return row;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error('import jamais terminé');
}
