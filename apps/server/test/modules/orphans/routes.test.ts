// SPDX-License-Identifier: AGPL-3.0-or-later
// Fichiers orphelins (lot 16) de bout en bout : parcours des dossiers par
// l'explorateur de Radarr/Sonarr, vidéos suivies, fichiers de Plex avec une
// correspondance de chemins détectée ; actions (ignorer, rafraîchir Plex,
// importer), journal, instance en panne, droits ; dossiers Lidarr (lot 35c)
// et leur import, limité aux pistes que Lidarr identifie (lot 35d) ; dossiers
// Chaptarr (lot 36c, bibliothèques Calibre écartées ; import, lot 36d).

import {
  orphanResponseSchema,
  orphanSettingsResponseSchema,
  type OrphanResponse,
} from '@hubarr/shared';
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { auditLog } from '../../../src/db/schema';
import { createInstance } from '../../../src/modules/instances/instances';
import { authorFolders } from '../../../src/modules/orphans/service';
import { applyServicePatch } from '../../../src/modules/services/config';
import { noDns } from '../movies/radarr-env';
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
function filesystem(
  upstream: FakeUpstream,
  tree: Record<string, Entry[]>,
  route = 'GET /api/v3/filesystem',
): void {
  upstream.on(route, (call) => {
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
    expect(result?.servers).toEqual({ plex: 'ok', emby: 'unconfigured', jellyfin: 'unconfigured' });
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

describe('Lidarr (lot 35c)', () => {
  let up: FakeUpstream;

  beforeEach(async () => {
    up = fakeUpstream(env.agent, 'http://lidarr.test');
    await createInstance(
      env.database.db,
      'lidarr',
      { name: 'Musique', url: 'http://lidarr.test', apiKey: 'k4' },
      noDns,
    );
    up.on('GET /api/v1/rootfolder', { body: [{ id: 1, path: '/music' }] });
    up.on('GET /api/v1/artist', {
      body: [{ id: 1, artistName: 'Artiste', path: '/music/Artiste' }],
    });
    up.on('GET /api/v1/trackfile', (call) => {
      expect(call.query.get('artistId')).toBe('1');
      return { body: [{ id: 1, path: '/music/Artiste/Album/01.flac' }] };
    });
    filesystem(
      up,
      {
        '/music': [dir('/music/Artiste'), dir('/music/Inconnu')],
        '/music/Artiste': [dir('/music/Artiste/Album')],
        '/music/Artiste/Album': [
          file('/music/Artiste/Album/01.flac', 30 * MB),
          file('/music/Artiste/Album/02.flac', 30 * MB),
          file('/music/Artiste/Album/cover.jpg', 1),
        ],
        '/music/Inconnu': [file('/music/Inconnu/a.mp3', 5 * MB)],
      },
      'GET /api/v1/filesystem',
    );
  });

  it('pistes non suivies d’un artiste, sans serveur média ni rafraîchissement', async () => {
    const items = (await refresh()).result?.items.filter((item) => item.service === 'lidarr');
    expect(items?.map((item) => [item.kind, item.name, item.inMediaServer])).toEqual([
      ['untracked', 'Artiste/Album/02.flac', null],
      ['untracked', 'Inconnu', null],
    ]);
    const key = 'lidarr:musique:/music/Artiste/Album/02.flac';
    const preview = await env.browser.get(
      `/api/fichiers-orphelins/import/radarr?${new URLSearchParams({ key }).toString()}`,
    );
    expect(preview.statusCode).toBe(400);
    const media = await env.browser.post('/api/fichiers-orphelins/refresh-media', { key });
    expect(media.statusCode).toBe(400);
    const ignore = await env.browser.post('/api/fichiers-orphelins/ignore', { key });
    expect(ignore.statusCode).toBe(200);
  });

  it('import (lot 35d) : seules les pistes identifiées par Lidarr, aperçu relu', async () => {
    await refresh();
    const identified = {
      path: '/music/Artiste/Album/02.flac',
      name: '02.flac',
      size: 30 * MB,
      artist: { id: 1, artistName: 'Artiste' },
      album: { id: 5, title: 'Album', releaseDate: '2026-03-01T00:00:00Z' },
      albumReleaseId: 50,
      tracks: [{ id: 502, trackNumber: '2', title: 'Deux' }],
      quality: { quality: { id: 6, name: 'FLAC' } },
      rejections: [],
    };
    let reads = 0;
    up.on('GET /api/v1/manualimport', (call) => {
      expect(call.query.get('folder')).toBe('/music/Artiste/Album');
      reads += 1;
      // Fichier hors de l'entrée : jamais proposé.
      return { body: [identified, { ...identified, path: '/music/Artiste/Album/01.flac' }] };
    });
    up.on('POST /api/v1/command', { body: { id: 88, name: 'ManualImport' } });
    const key = 'lidarr:musique:/music/Artiste/Album/02.flac';
    const query = new URLSearchParams({ key }).toString();
    const preview = await env.browser.get(`/api/fichiers-orphelins/import/lidarr?${query}`);
    expect(preview.statusCode).toBe(200);
    expect(preview.json()).toEqual({
      files: [
        {
          path: '/music/Artiste/Album/02.flac',
          name: '02.flac',
          size: 30 * MB,
          quality: 'FLAC',
          rejections: [],
          artist: { id: 1, name: 'Artiste' },
          album: { id: 5, title: 'Album', year: 2026 },
          tracks: [{ id: 502, trackNumber: '2', title: 'Deux' }],
          importable: true,
        },
      ],
    });
    // Chemin hors de l'entrée : refusé, rien n'est lancé.
    const outside = await env.browser.post('/api/fichiers-orphelins/import/lidarr', {
      key,
      paths: ['/music/Artiste/Album/01.flac'],
    });
    expect(outside.statusCode).toBe(400);
    const done = await env.browser.post('/api/fichiers-orphelins/import/lidarr', {
      key,
      paths: ['/music/Artiste/Album/02.flac'],
    });
    expect(done.statusCode).toBe(200);
    expect(done.json()).toEqual({ ok: true, cmdId: 88 });
    expect(reads).toBe(3);
    const [command] = up.callsTo('POST /api/v1/command');
    expect(command?.body).toMatchObject({
      name: 'ManualImport',
      importMode: 'move',
      files: [
        {
          path: '/music/Artiste/Album/02.flac',
          artistId: 1,
          albumId: 5,
          albumReleaseId: 50,
          trackIds: [502],
        },
      ],
    });
    // L'entrée importée quitte le résultat.
    const after = orphanResponseSchema.parse(
      (await env.browser.get('/api/fichiers-orphelins')).json(),
    );
    expect(after.result?.items.some((item) => item.key === key)).toBe(false);
  });

  it('import refusé si Lidarr n’identifie plus la piste', async () => {
    await refresh();
    up.on('GET /api/v1/manualimport', {
      body: [
        {
          path: '/music/Artiste/Album/02.flac',
          name: '02.flac',
          artist: { id: 1, artistName: 'Artiste' },
          album: { id: 5, title: 'Album' },
          albumReleaseId: 50,
          tracks: [{ id: 502 }],
          rejections: [{ reason: 'Album match is not close enough: 62%' }],
        },
      ],
    });
    const key = 'lidarr:musique:/music/Artiste/Album/02.flac';
    const query = new URLSearchParams({ key }).toString();
    const preview = await env.browser.get(`/api/fichiers-orphelins/import/lidarr?${query}`);
    expect(preview.json()).toMatchObject({
      files: [{ importable: false, rejections: ['Album match is not close enough: 62%'] }],
    });
    const response = await env.browser.post('/api/fichiers-orphelins/import/lidarr', {
      key,
      paths: ['/music/Artiste/Album/02.flac'],
    });
    expect(response.statusCode).toBe(400);
    expect(up.callsTo('POST /api/v1/command')).toHaveLength(0);
  });
});

describe('Chaptarr (lot 36c)', () => {
  let up: FakeUpstream;

  beforeEach(() => {
    up = fakeUpstream(env.agent, 'http://chaptarr.test');
    applyServicePatch(env.database.db, 'chaptarr', { url: 'http://chaptarr.test', apiKey: 'k5' });
    up.on('GET /api/v1/rootfolder', {
      body: [
        { id: 1, path: '/books' },
        { id: 2, path: '/audiobooks' },
        // Bibliothèque Calibre : jamais parcourue.
        { id: 3, path: '/calibre', isCalibreLibrary: true },
      ],
    });
    // Livres sous /books, livres audio sous /audiobooks : un dossier par racine.
    up.on('GET /api/v1/author', {
      body: [{ id: 1, authorName: 'Ursula Le Guin', path: '/books/Ursula Le Guin' }],
    });
    up.on('GET /api/v1/bookfile', (call) => {
      expect(call.query.get('authorId')).toBe('1');
      return {
        body: [
          { id: 1, path: '/books/Ursula Le Guin/Terremer/Terremer.epub' },
          { id: 2, path: '/audiobooks/Ursula Le Guin/Terremer/01.m4b' },
        ],
      };
    });
    filesystem(
      up,
      {
        '/books': [dir('/books/Ursula Le Guin'), dir('/books/Inconnu'), file('/books/a.txt', 1)],
        '/books/Ursula Le Guin': [dir('/books/Ursula Le Guin/Terremer')],
        '/books/Ursula Le Guin/Terremer': [
          file('/books/Ursula Le Guin/Terremer/Terremer.epub', 2 * MB),
          file('/books/Ursula Le Guin/Terremer/Terremer.mobi', 2 * MB),
          file('/books/Ursula Le Guin/Terremer/metadata.opf', 1),
          file('/books/Ursula Le Guin/Terremer/cover.jpg', 1),
        ],
        '/books/Inconnu': [file('/books/Inconnu/livre.pdf', 5 * MB)],
        '/audiobooks': [dir('/audiobooks/Ursula Le Guin')],
        '/audiobooks/Ursula Le Guin': [dir('/audiobooks/Ursula Le Guin/Terremer')],
        '/audiobooks/Ursula Le Guin/Terremer': [
          file('/audiobooks/Ursula Le Guin/Terremer/01.m4b', 300 * MB),
          file('/audiobooks/Ursula Le Guin/Terremer/02.m4b', 300 * MB),
        ],
      },
      'GET /api/v1/filesystem',
    );
  });

  it('livres non suivis d’un auteur, Calibre écarté, sans serveur média', async () => {
    const items = (await refresh()).result?.items.filter((item) => item.service === 'chaptarr');
    expect(items?.map((item) => [item.kind, item.name, item.instance, item.inMediaServer])).toEqual(
      [
        ['untracked', 'Ursula Le Guin/Terremer/02.m4b', 'Chaptarr', null],
        ['untracked', 'Inconnu', 'Chaptarr', null],
        ['untracked', 'Ursula Le Guin/Terremer/Terremer.mobi', 'Chaptarr', null],
        ['other', 'a.txt', 'Chaptarr', null],
      ],
    );
    expect(items?.[0]?.title).toBe('Ursula Le Guin');
    expect(
      up.callsTo('GET /api/v1/filesystem').map((call) => call.query.get('path')),
    ).not.toContain('/calibre');
    const key = 'chaptarr:chaptarr:/books/Ursula Le Guin/Terremer/Terremer.mobi';
    for (const service of ['radarr', 'sonarr', 'lidarr']) {
      const preview = await env.browser.get(
        `/api/fichiers-orphelins/import/${service}?${new URLSearchParams({ key }).toString()}`,
      );
      expect(preview.statusCode).toBe(400);
    }
    const media = await env.browser.post('/api/fichiers-orphelins/refresh-media', { key });
    expect(media.statusCode).toBe(400);
    const ignore = await env.browser.post('/api/fichiers-orphelins/ignore', { key });
    expect(ignore.statusCode).toBe(200);
    const again = (await refresh()).result?.items.map((item) => item.key);
    expect(again).not.toContain(key);
  });

  it('import Chaptarr (lot 36d) : livres identifiés seulement, revalidés, déplacés', async () => {
    await refresh();
    const key = 'chaptarr:chaptarr:/books/Ursula Le Guin/Terremer/Terremer.mobi';
    const mobi = '/books/Ursula Le Guin/Terremer/Terremer.mobi';
    const identified = {
      path: mobi,
      name: 'Terremer.mobi',
      size: 2 * MB,
      author: { id: 1, authorName: 'Ursula Le Guin' },
      book: { id: 7, title: 'Terremer', releaseDate: '1968-01-01T00:00:00Z', mediaType: 'ebook' },
      editionId: 70 as number | null,
      foreignEditionId: 'hc-ed:70',
      quality: { quality: { id: 2, name: 'MOBI' }, revision: { version: 1, real: 0 } },
      indexerFlags: 0,
      rejections: [],
    };
    const previews = [
      [
        identified,
        // Fichier voisin, hors de l'entrée : jamais proposé.
        { ...identified, path: '/books/Ursula Le Guin/Terremer/Terremer.epub' },
      ],
    ];
    let reads = 0;
    up.on('GET /api/v1/manualimport', (call) => {
      expect(call.query.get('folder')).toBe('/books/Ursula Le Guin/Terremer');
      const body = previews[Math.min(reads, previews.length - 1)];
      reads += 1;
      return { body };
    });
    up.on('POST /api/v1/command', { status: 201, body: { id: 91, name: 'ManualImport' } });

    const preview = await env.browser.get(
      `/api/fichiers-orphelins/import/chaptarr?${new URLSearchParams({ key }).toString()}`,
    );
    expect(preview.statusCode).toBe(200);
    expect(preview.json()).toEqual({
      files: [
        {
          path: mobi,
          name: 'Terremer.mobi',
          size: 2 * MB,
          quality: 'MOBI',
          rejections: [],
          author: { id: 1, name: 'Ursula Le Guin' },
          book: { id: 7, title: 'Terremer', year: 1968, mediaType: 'ebook' },
          importable: true,
        },
      ],
    });

    // Plus identifié à la revalidation : rien n'est importé.
    previews.push([{ ...identified, editionId: null }]);
    const refused = await env.browser.post('/api/fichiers-orphelins/import/chaptarr', {
      key,
      paths: [mobi],
    });
    expect(refused.statusCode).toBe(400);
    expect(up.callsTo('POST /api/v1/command')).toHaveLength(0);

    previews.push([identified]);
    const response = await env.browser.post('/api/fichiers-orphelins/import/chaptarr', {
      key,
      paths: [mobi],
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ ok: true, cmdId: 91 });
    expect(up.callsTo('POST /api/v1/command')[0]?.body).toEqual({
      name: 'ManualImport',
      importMode: 'move',
      replaceExistingFiles: false,
      files: [
        {
          path: mobi,
          authorId: 1,
          bookId: 7,
          editionId: 70,
          foreignEditionId: 'hc-ed:70',
          quality: { quality: { id: 2, name: 'MOBI' }, revision: { version: 1, real: 0 } },
          releaseGroup: null,
          indexerFlags: 0,
          downloadId: null,
          disableReleaseSwitching: false,
        },
      ],
    });
    // L'entrée a quitté le résultat.
    const after = orphanResponseSchema.parse(
      (await env.browser.get('/api/fichiers-orphelins')).json(),
    );
    expect(after.result?.items.map((item) => item.key)).not.toContain(key);
  });

  it('Chaptarr injoignable : signalé, les autres sont parcourues', async () => {
    up.on('GET /api/v1/rootfolder', { status: 500, body: {} });
    const result = (await refresh()).result;
    expect(result?.failed).toContain('Chaptarr');
    expect(result?.items.some((item) => item.service === 'radarr')).toBe(true);
  });

  it('dossiers d’un auteur : chemin, dossiers par format, dossiers de ses fichiers', () => {
    expect(
      authorFolders(
        {
          path: '/books/Ursula Le Guin',
          ebookFolder: 'Le Guin',
          ebookRootFolderPath: '/ebooks/',
          audiobookFolder: '/audio/Ursula',
          audiobookRootFolderPath: '/audio',
        },
        ['/books', '/mixed'],
        ['/mixed/U. Le Guin/Terremer/a.epub', '/ailleurs/x.epub', '/books/Ursula Le Guin/b.epub'],
      ),
    ).toEqual(['/books/Ursula Le Guin', '/ebooks/Le Guin', '/audio/Ursula', '/mixed/U. Le Guin']);
    // Dossier relatif sans racine : ignoré.
    expect(authorFolders({ ebookFolder: 'Le Guin' }, [], [])).toEqual([]);
  });
});

describe('Jellyfin', () => {
  const JELLYFIN = 'http://jellyfin.test:8096';

  it('fichiers lus avec le jeton MediaBrowser, vidéo absente puis analyse du dossier', async () => {
    const jellyfin = fakeUpstream(env.agent, JELLYFIN);
    const auth = (body: unknown) => (call: { headers: Record<string, string> }) =>
      call.headers.authorization === 'MediaBrowser Token="j-key"'
        ? { body }
        : { status: 401, text: 'Unauthorized' };
    jellyfin.on(
      'GET /Library/VirtualFolders',
      auth([
        { CollectionType: 'movies', ItemId: 'a', Locations: ['/jf/movies'] },
        { CollectionType: 'tvshows', ItemId: 'b', Locations: ['/jf/tv'] },
      ]),
    );
    // Tout sauf l'épisode.
    jellyfin.on(
      'GET /Items',
      auth({
        Items: [
          { Path: '/jf/movies/Movie 1 (2001)/Movie 1.mkv' },
          { Path: '/jf/movies/Inconnu (2020)/Inconnu.mkv' },
        ],
      }),
    );
    jellyfin.on('POST /Library/Media/Updated', { status: 204, text: '' });
    applyServicePatch(env.database.db, 'jellyfin', { url: JELLYFIN, apiKey: 'j-key' });
    await env.browser.post('/api/admin/settings/orphans', {
      pathMappings: [
        { server: 'jellyfin', from: '/jf/movies', to: '/movies' },
        { server: 'jellyfin', from: '/jf/tv', to: '/tv' },
      ],
    });
    const { result } = await refresh();
    expect(result?.servers.jellyfin).toBe('ok');
    const key = 'sonarr:series:/tv/Show 1/Season 1/Show 1 - S01E01.mkv';
    expect(result?.items.find((item) => item.key === key)?.missingFrom).toContain('jellyfin');
    const response = await env.browser.post('/api/fichiers-orphelins/refresh-media', { key });
    expect(response.statusCode).toBe(200);
    expect(jellyfin.callsTo('POST /Library/Media/Updated')[0]?.body).toEqual({
      Updates: [{ Path: '/jf/tv/Show 1/Season 1', UpdateType: 'Modified' }],
    });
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
