// SPDX-License-Identifier: AGPL-3.0-or-later
// Fichiers orphelins (lot 16) de bout en bout : parcours des dossiers par
// l'explorateur de Radarr/Sonarr, vidéos suivies, fichiers de Plex avec une
// correspondance de chemins détectée ; actions (ignorer, rafraîchir Plex,
// importer), journal, instance en panne, droits.

import {
  orphanResponseSchema,
  orphanSettingsResponseSchema,
  type OrphanResponse,
} from '@hubarr/shared';
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { auditLog } from '../../../src/db/schema';
import { applyServicePatch } from '../../../src/modules/services/config';
import { fakeUpstream, type FakeUpstream } from '../torrents/torrent-env';
import { mediaEnv, movie, series, type MediaEnv } from '../media-env';

const PLEX = 'http://plex.test:32400';
const MB = 1024 ** 2;

let env: MediaEnv;
let plex: FakeUpstream;

interface Entry {
  type: 'file' | 'folder';
  name: string;
  path: string;
  size?: number;
}
/** Arborescence des faux Radarr/Sonarr : chemin → contenu. */
function filesystem(upstream: FakeUpstream, tree: Record<string, Entry[]>): void {
  upstream.on('GET /api/v3/filesystem', (call) => {
    const path = (call.query.get('path') ?? '').replace(/\/$/, '');
    const entries = tree[path];
    if (entries === undefined) return { status: 500, text: 'denied' };
    return {
      body: {
        parent: null,
        directories: entries
          .filter((entry) => entry.type === 'folder')
          .map((entry) => ({ ...entry, path: `${entry.path}/` })),
        files: entries.filter((entry) => entry.type === 'file'),
      },
    };
  });
}

const dir = (path: string): Entry => ({ type: 'folder', name: path.split('/').pop() ?? '', path });
const file = (path: string, size = MB): Entry => ({
  type: 'file',
  name: path.split('/').pop() ?? '',
  path,
  size,
});

beforeEach(async () => {
  env = await mediaEnv();
  // Radarr : un film suivi (Movie 1), un fichier en trop dans son dossier, un dossier inconnu.
  env.up.radarr.on('GET /api/v3/rootfolder', { body: [{ id: 1, path: '/movies' }] });
  env.up.radarr.on('GET /api/v3/movie', {
    body: [
      movie(1, {
        hasFile: true,
        path: '/movies/Movie 1 (2001)',
        movieFile: { id: 11, path: '/movies/Movie 1 (2001)/Movie 1.mkv' },
      }),
      movie(2, { path: '/movies/Movie 2 (2002)' }),
    ],
  });
  filesystem(env.up.radarr, {
    '/movies': [
      dir('/movies/Movie 1 (2001)'),
      dir('/movies/Movie 2 (2002)'),
      dir('/movies/Inconnu (2020)'),
      file('/movies/notes.txt', 10),
    ],
    '/movies/Movie 1 (2001)': [
      file('/movies/Movie 1 (2001)/Movie 1.mkv', 4000 * MB),
      file('/movies/Movie 1 (2001)/Movie 1.sample.mkv', 50 * MB),
    ],
    '/movies/Movie 2 (2002)': [],
    '/movies/Inconnu (2020)': [file('/movies/Inconnu (2020)/Inconnu.mkv', 2000 * MB)],
  });
  // Radarr 4K : rien.
  env.up.radarr4k.on('GET /api/v3/rootfolder', { body: [] });
  env.up.radarr4k.on('GET /api/v3/movie', { body: [] });
  // Sonarr : une série, un épisode suivi, un dossier de saison vide.
  env.up.sonarr.on('GET /api/v3/rootfolder', { body: [{ id: 1, path: '/tv' }] });
  env.up.sonarr.on('GET /api/v3/series', { body: [series(1, { path: '/tv/Show 1' })] });
  env.up.sonarr.on('GET /api/v3/episodefile', {
    body: [{ id: 21, seriesId: 1, path: '/tv/Show 1/Season 1/Show 1 - S01E01.mkv' }],
  });
  filesystem(env.up.sonarr, {
    '/tv': [dir('/tv/Show 1')],
    '/tv/Show 1': [dir('/tv/Show 1/Season 1'), dir('/tv/Show 1/Season 2')],
    '/tv/Show 1/Season 1': [file('/tv/Show 1/Season 1/Show 1 - S01E01.mkv', 900 * MB)],
    '/tv/Show 1/Season 2': [],
  });
  // Plex : chemins sous /data, l'épisode absent de la bibliothèque.
  plex = fakeUpstream(env.agent, PLEX);
  plex.on('GET /library/sections', {
    body: {
      MediaContainer: {
        Directory: [
          { key: '1', type: 'movie', Location: [{ id: 1, path: '/data/movies' }] },
          { key: '2', type: 'show', Location: [{ id: 2, path: '/data/tv' }] },
        ],
      },
    },
  });
  plex.on('GET /library/sections/1/all', {
    body: {
      MediaContainer: {
        Metadata: [
          { Media: [{ Part: [{ file: '/data/movies/Movie 1 (2001)/Movie 1.mkv' }] }] },
          { Media: [{ Part: [{ file: '/data/movies/Inconnu (2020)/Inconnu.mkv' }] }] },
        ],
      },
    },
  });
  plex.on('GET /library/sections/2/all', { body: { MediaContainer: { Metadata: [] } } });
  plex.on('GET /library/sections/2/refresh', { status: 200, text: '' });
  applyServicePatch(env.database.db, 'plex', { url: PLEX, apiKey: 'token' });
});

afterEach(async () => {
  await env.close();
});

async function refresh(): Promise<OrphanResponse> {
  const response = await env.browser.post('/api/fichiers-orphelins/refresh');
  expect(response.statusCode).toBe(200);
  return orphanResponseSchema.parse(response.json());
}

describe('fichiers orphelins', () => {
  it('rien avant le premier calcul', async () => {
    const response = await env.browser.get('/api/fichiers-orphelins');
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ result: null, running: false, error: null });
  });

  it('classe les fichiers, triés par taille', async () => {
    const { result, error } = await refresh();
    expect(error).toBeNull();
    expect(result?.servers).toEqual({ plex: 'ok', emby: 'unconfigured' });
    expect(result?.mappings).toEqual([
      { server: 'plex', from: '/data/movies', to: '/movies', detected: true },
    ]);
    expect(result?.failed).toEqual([]);
    expect(result?.items.map((item) => [item.kind, item.key, item.inMediaServer])).toEqual([
      ['untracked', 'radarr:films:/movies/Inconnu (2020)', true],
      ['untracked', 'radarr:films:/movies/Movie 1 (2001)/Movie 1.sample.mkv', false],
      ['other', 'radarr:films:/movies/notes.txt', null],
      ['empty_folder', 'sonarr:series:/tv/Show 1/Season 2', null],
    ]);
    // /tv n'est couvert par aucune bibliothèque recoupée (correspondance détectée sur les films
    // seulement) : la présence de l'épisode dans Plex reste inconnue.
    expect(result?.items[0]).toMatchObject({ folder: true, fileCount: 1, title: null });
    expect(result?.items[1]).toMatchObject({ title: 'Movie 1', instance: 'Films' });
  });

  it('correspondance détectée aussi pour les séries (épisodes lus avant Plex)', async () => {
    plex.on('GET /library/sections/2/all', {
      body: {
        MediaContainer: {
          Metadata: [
            { Media: [{ Part: [{ file: '/data/tv/Show 1/Season 1/Show 1 - S01E01.mkv' }] }] },
          ],
        },
      },
    });
    const { result } = await refresh();
    expect(result?.mappings.map((mapping) => [mapping.from, mapping.to])).toEqual([
      ['/data/movies', '/movies'],
      ['/data/tv', '/tv'],
    ]);
    expect(result?.items.some((item) => item.kind === 'not_in_media_server')).toBe(false);
  });

  it('correspondance réglée : vidéo suivie absente de Plex, puis rafraîchissement', async () => {
    await env.browser.post('/api/admin/settings/orphans', {
      pathMappings: [
        { server: 'plex', from: '/data/movies', to: '/movies' },
        { server: 'plex', from: '/data/tv', to: '/tv' },
      ],
    });
    const { result } = await refresh();
    const key = 'sonarr:series:/tv/Show 1/Season 1/Show 1 - S01E01.mkv';
    expect(result?.items.find((item) => item.key === key)).toMatchObject({
      kind: 'not_in_media_server',
      missingFrom: ['plex'],
    });
    expect(result?.mappings.every((mapping) => !mapping.detected)).toBe(true);
    const response = await env.browser.post('/api/fichiers-orphelins/refresh-media', { key });
    expect(response.statusCode).toBe(200);
    const [call] = plex.callsTo('GET /library/sections/2/refresh');
    expect(call?.query.get('path')).toBe('/data/tv/Show 1/Season 1');
  });

  it('ignore un dossier : il quitte la liste et n’y revient pas', async () => {
    await refresh();
    const key = 'radarr:films:/movies/Inconnu (2020)';
    expect((await env.browser.post('/api/fichiers-orphelins/ignore', { key })).statusCode).toBe(
      200,
    );
    const settings = orphanSettingsResponseSchema.parse(
      (await env.browser.get('/api/admin/settings/orphans')).json(),
    );
    expect(settings.settings.exclusions).toEqual([{ key, path: '/movies/Inconnu (2020)' }]);
    const { result } = await refresh();
    expect(result?.items.map((item) => item.key)).not.toContain(key);
    const entry = env.database.db
      .select()
      .from(auditLog)
      .where(eq(auditLog.action, 'orphans.ignore'))
      .get();
    expect(entry).toMatchObject({
      targetLabel: '/movies/Inconnu (2020)',
      service: 'radarr',
      success: true,
    });
  });

  it('importe une vidéo : aperçu limité à l’entrée, puis import manuel', async () => {
    await refresh();
    const key = 'radarr:films:/movies/Movie 1 (2001)/Movie 1.sample.mkv';
    env.up.radarr.on('GET /api/v3/manualimport', {
      body: [
        {
          path: '/movies/Movie 1 (2001)/Movie 1.sample.mkv',
          relativePath: 'Movie 1.sample.mkv',
          size: 50 * MB,
          quality: { quality: { id: 7, name: 'Bluray-1080p' } },
          languages: [],
          rejections: [],
        },
        {
          path: '/movies/Movie 1 (2001)/Movie 1.mkv',
          relativePath: 'Movie 1.mkv',
          size: 4000 * MB,
          rejections: [],
        },
      ],
    });
    env.up.radarr.on('GET /api/v3/qualitydefinition', {
      body: [{ id: 1, quality: { id: 7, name: 'Bluray-1080p' } }],
    });
    env.up.radarr.on('POST /api/v3/command', { body: { id: 99, name: 'ManualImport' } });
    const preview = await env.browser.get(
      `/api/fichiers-orphelins/import/radarr?key=${encodeURIComponent(key)}`,
    );
    expect(preview.statusCode).toBe(200);
    expect(preview.json<{ files: { path: string }[] }>().files.map((f) => f.path)).toEqual([
      '/movies/Movie 1 (2001)/Movie 1.sample.mkv',
    ]);
    const response = await env.browser.post('/api/fichiers-orphelins/import/radarr', {
      key,
      files: [
        {
          path: '/movies/Movie 1 (2001)/Movie 1.sample.mkv',
          movieId: 1,
          qualityId: 7,
          languages: [],
          releaseGroup: null,
        },
      ],
    });
    expect(response.statusCode).toBe(200);
    const [command] = env.up.radarr.callsTo('POST /api/v3/command');
    expect(command?.body).toMatchObject({ name: 'ManualImport', importMode: 'move' });
    const { result } = orphanResponseSchema.parse(
      (await env.browser.get('/api/fichiers-orphelins')).json(),
    );
    expect(result?.items.map((item) => item.key)).not.toContain(key);
  });

  it('import refusé pour une entrée qui n’est pas une vidéo non suivie', async () => {
    await refresh();
    const key = 'radarr:films:/movies/notes.txt';
    const response = await env.browser.get(
      `/api/fichiers-orphelins/import/radarr?key=${encodeURIComponent(key)}`,
    );
    expect(response.statusCode).toBe(400);
  });

  it('instance injoignable : signalée, les autres sont parcourues', async () => {
    env.up.sonarr.on('GET /api/v3/rootfolder', { status: 500, text: 'boom' });
    const { result } = await refresh();
    expect(result?.failed).toEqual(['Séries']);
    expect(result?.items.some((item) => item.service === 'radarr')).toBe(true);
  });

  it('Plex en panne : présence inconnue, calcul réussi', async () => {
    plex.on('GET /library/sections', { status: 500, text: 'boom' });
    const { result, error } = await refresh();
    expect(error).toBeNull();
    expect(result?.servers.plex).toBe('error');
    expect(result?.items.every((item) => item.inMediaServer === null)).toBe(true);
  });
});

describe('droits', () => {
  it('réservé aux admins', async () => {
    const user = await mediaEnv({ role: 'user' });
    try {
      expect((await user.browser.get('/api/fichiers-orphelins')).statusCode).toBe(403);
      expect(
        (await user.browser.post('/api/fichiers-orphelins/ignore', { key: 'radarr:films:/x' }))
          .statusCode,
      ).toBe(403);
      expect((await user.browser.get('/api/admin/settings/orphans')).statusCode).toBe(403);
    } finally {
      await user.close();
    }
  });
});
