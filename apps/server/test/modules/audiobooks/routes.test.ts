// SPDX-License-Identifier: AGPL-3.0-or-later
// Chaîne « Livres audio » (#510) : réglages (lecture tolérante, enregistrement
// par `/api/admin/settings`), choix de la carte (tags Prowlarr, clients et
// catégories, bibliothèques BookOrbit de l'import #511), test d'accès à un
// dossier monté, recherche des versions d'un tome depuis la page Audible
// (indexeurs du tag seulement, droits, erreurs) et drapeau `audiobooks` des
// suivis.

import {
  audibleFollowsResponseSchema,
  audiobookPathCheckResponseSchema,
  audiobookSearchResponseSchema,
  audiobookSettingsOptionsSchema,
  settingsResponseSchema,
} from '@hubarr/shared';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { readAudiobookSettings } from '../../../src/modules/audiobooks/settings';
import { applyServicePatch } from '../../../src/modules/services/config';
import { SETTING_KEYS, setSetting } from '../../../src/modules/settings/settings';
import { rawIndexer, type ProwlarrEnv } from '../prowlarr/prowlarr-env';
import { audiobooksEnv, configure, versionsUrl, withQbittorrent } from './audiobooks-env';
import { BOOKORBIT_ORIGIN, fakeBookorbit } from './bookorbit-upload-fake';

let env: ProwlarrEnv | undefined;
afterEach(async () => {
  await env?.close();
  env = undefined;
});

async function open(options: Parameters<typeof audiobooksEnv>[0] = {}) {
  const opened = await audiobooksEnv(options);
  env = opened.env;
  return opened;
}

describe('réglages', () => {
  it('valeurs par défaut, lecture tolérante champ par champ', async () => {
    const { env } = await open();
    expect(readAudiobookSettings(env.database.db)).toEqual({
      enabled: false,
      tagId: null,
      client: null,
      category: 'audiobooks',
      categories: [3030],
      languages: [],
      bookorbitLibraryId: null,
      bookorbitFolderId: null,
      pathMappings: [],
    });
    setSetting(env.database.db, SETTING_KEYS.audiobooks, {
      enabled: true,
      tagId: 'x',
      client: 'emule',
      languages: ['fr', 'xx'],
    });
    expect(readAudiobookSettings(env.database.db)).toMatchObject({
      enabled: true,
      tagId: null,
      client: null,
      languages: [],
    });
  });

  it('enregistrés par /api/admin/settings, champs absents inchangés', async () => {
    const { env } = await open();
    let response = await env.browser.post('/api/admin/settings', {
      audiobooks: { enabled: true, tagId: 7, client: 'sabnzbd', languages: ['fr', 'fr'] },
    });
    expect(response.statusCode).toBe(200);
    expect(settingsResponseSchema.parse(response.json()).audiobooks).toEqual({
      enabled: true,
      tagId: 7,
      client: 'sabnzbd',
      category: 'audiobooks',
      categories: [3030],
      languages: ['fr'],
      bookorbitLibraryId: null,
      bookorbitFolderId: null,
      pathMappings: [],
    });
    response = await env.browser.post('/api/admin/settings', {
      audiobooks: { category: 'livres', categories: [3030, 3000] },
    });
    expect(settingsResponseSchema.parse(response.json()).audiobooks).toMatchObject({
      tagId: 7,
      category: 'livres',
      categories: [3030, 3000],
    });
    response = await env.browser.post('/api/admin/settings', { audiobooks: { categories: [] } });
    expect(response.statusCode).toBe(400);
  });

  it('import (#511) : bibliothèque, dossier, correspondances ; changer de bibliothèque oublie le dossier', async () => {
    const { env } = await open();
    const save = async (audiobooks: Record<string, unknown>) =>
      env.browser.post('/api/admin/settings', { audiobooks });
    let response = await save({
      bookorbitLibraryId: 2,
      bookorbitFolderId: 20,
      pathMappings: [{ from: '/downloads', to: '/media/downloads' }],
    });
    expect(settingsResponseSchema.parse(response.json()).audiobooks).toMatchObject({
      bookorbitLibraryId: 2,
      bookorbitFolderId: 20,
      pathMappings: [{ from: '/downloads', to: '/media/downloads' }],
    });
    response = await save({ bookorbitLibraryId: 3 });
    expect(settingsResponseSchema.parse(response.json()).audiobooks).toMatchObject({
      bookorbitLibraryId: 3,
      bookorbitFolderId: null,
    });
    // Le chemin côté Hubarr doit être absolu.
    expect((await save({ pathMappings: [{ from: '/downloads', to: 'media' }] })).statusCode).toBe(
      400,
    );
  });
});

describe('choix de la carte', () => {
  it('tags avec leurs indexeurs actifs, clients configurés et leurs catégories', async () => {
    const { env } = await open();
    const response = await env.browser.get('/api/admin/settings/audiobooks/options');
    expect(response.statusCode).toBe(200);
    expect(audiobookSettingsOptionsSchema.parse(response.json())).toEqual({
      prowlarr: true,
      tags: [
        { id: 7, label: 'audiobooks', indexers: 1 },
        { id: 8, label: 'films', indexers: 1 },
      ],
      clients: [{ id: 'sabnzbd', categories: ['audiobooks', 'movies'] }],
      bookorbit: null,
    });
  });

  it('BookOrbit configuré : bibliothèques de l’import et droit d’envoi de la clé', async () => {
    const { env } = await open();
    applyServicePatch(env.database.db, 'bookorbit', { url: BOOKORBIT_ORIGIN, apiKey: 'bok_x' });
    fakeBookorbit(env.agent, { organization: 'book_per_file' });
    const body = audiobookSettingsOptionsSchema.parse(
      (await env.browser.get('/api/admin/settings/audiobooks/options')).json(),
    );
    expect(body.bookorbit).toEqual({
      canUpload: true,
      libraries: [
        { id: 2, name: 'Audiobooks', multiFile: false, folders: [{ id: 20, name: 'audio' }] },
      ],
    });
  });

  it('test d’accès à un dossier monté : lisible (sans les noms), absent, fichier', async () => {
    const { env } = await open();
    const dir = await mkdtemp(join(tmpdir(), 'hubarr-check-'));
    try {
      await writeFile(join(dir, 'secret-name.m4b'), 'x');
      const check = async (path: string) =>
        audiobookPathCheckResponseSchema.parse(
          (await env.browser.post('/api/admin/settings/audiobooks/check-path', { path })).json(),
        );
      expect(await check(dir)).toEqual({ status: 'ok', entries: 1 });
      expect(await check(join(dir, 'missing'))).toEqual({ status: 'missing', entries: null });
      expect(await check(join(dir, 'secret-name.m4b'))).toEqual({
        status: 'not_directory',
        entries: null,
      });
      const relative = await env.browser.post('/api/admin/settings/audiobooks/check-path', {
        path: 'relative',
      });
      expect(relative.statusCode).toBe(400);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('Prowlarr injoignable : tags `null`, clients quand même', async () => {
    const { env } = await open();
    env.prowlarr.on('GET', '/api/v1/tag', { message: 'boom' }, 500);
    const body = audiobookSettingsOptionsSchema.parse(
      (await env.browser.get('/api/admin/settings/audiobooks/options')).json(),
    );
    expect(body.tags).toBeNull();
    expect(body.clients).toHaveLength(1);
  });

  it('réservé aux admins', async () => {
    await open({ role: 'user', permissions: { prowlarr: 'write' } });
    const response = await env?.browser.get('/api/admin/settings/audiobooks/options');
    expect(response?.statusCode).toBe(403);
    const check = await env?.browser.post('/api/admin/settings/audiobooks/check-path', {
      path: '/',
    });
    expect(check?.statusCode).toBe(403);
  });
});

describe('versions d’un tome', () => {
  it('non configurée : 409, drapeau `audiobooks` à faux', async () => {
    const { env, followId } = await open();
    const response = await env.browser.get(versionsUrl(followId));
    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({
      code: 'SERVICE_NOT_CONFIGURED',
      message: 'audiobooks.error.not_configured',
    });
    const follows = audibleFollowsResponseSchema.parse(
      (await env.browser.get('/api/audible')).json(),
    );
    expect(follows.audiobooks).toBe(false);
  });

  it('indexeurs actifs du tag seulement, catégories, versions classées', async () => {
    const { env, followId } = await open();
    withQbittorrent(env);
    configure(env.database, 'qbittorrent');
    env.prowlarr.on('GET', '/api/v1/search', [
      {
        guid: 'sample',
        title: 'The Way of Kings SAMPLE mp3',
        size: 300_000_000,
        indexerId: 1,
        indexer: 'Audio',
        seeders: 10,
        protocol: 'torrent',
      },
      {
        guid: 'best',
        title: 'Brandon Sanderson - The Way of Kings (Book 1) m4b',
        size: 900_000_000,
        indexerId: 1,
        indexer: 'Audio',
        seeders: 30,
        protocol: 'torrent',
        downloadUrl: 'http://prowlarr.test:9696/1/download?apikey=prowlarr-key',
      },
    ]);
    const follows = audibleFollowsResponseSchema.parse(
      (await env.browser.get('/api/audible')).json(),
    );
    expect(follows.audiobooks).toBe(true);

    const response = await env.browser.get(versionsUrl(followId));
    expect(response.statusCode).toBe(200);
    const body = audiobookSearchResponseSchema.parse(response.json());
    expect(body).toMatchObject({ query: 'The Way of Kings', indexers: 1 });
    expect(body.releases.map((item) => [item.guid, item.rejections])).toEqual([
      ['best', []],
      ['sample', ['excluded']],
    ]);
    expect(body.releases[0]?.language).toBe('en');
    // Aucune adresse de Prowlarr (ni sa clé) dans la réponse.
    expect(response.body).not.toContain('apikey');
    const [call] = env.prowlarr.callsTo('GET', '/api/v1/search');
    expect(call?.query.getAll('indexerIds')).toEqual(['1']);
    expect(call?.query.getAll('categories')).toEqual(['3030']);
    expect(call?.query.get('query')).toBe('The Way of Kings');
  });

  it('aucun indexeur actif avec le tag : 409 `no_indexer`', async () => {
    const { env, followId } = await open();
    configure(env.database);
    env.prowlarr.on('GET', '/api/v1/indexer', [rawIndexer(1, { tags: [8] })]);
    const response = await env.browser.get(versionsUrl(followId));
    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({ message: 'audiobooks.error.no_indexer' });
  });

  it('client choisi désactivé : chaîne indisponible', async () => {
    const { env, followId } = await open();
    configure(env.database);
    applyServicePatch(env.database.db, 'sabnzbd', { enabled: false });
    expect((await env.browser.get(versionsUrl(followId))).statusCode).toBe(409);
  });

  it('suivi ou tome inconnu du compte : 404', async () => {
    const { env, followId } = await open();
    configure(env.database);
    expect((await env.browser.get(versionsUrl(followId + 1))).statusCode).toBe(404);
    expect((await env.browser.get(versionsUrl(followId, 'B000000000'))).statusCode).toBe(404);
  });

  it('lecture seule sur Prowlarr : 403, drapeau `audiobooks` à faux', async () => {
    const { env, followId } = await open({
      role: 'user',
      permissions: { audible: 'read', prowlarr: 'read' },
    });
    configure(env.database);
    const response = await env.browser.get(versionsUrl(followId));
    expect(response.statusCode).toBe(403);
    const follows = audibleFollowsResponseSchema.parse(
      (await env.browser.get('/api/audible')).json(),
    );
    expect(follows.audiobooks).toBe(false);
  });

  it('écriture sur Prowlarr : recherche permise à un compte', async () => {
    const { env, followId } = await open({
      role: 'user',
      permissions: { audible: 'read', prowlarr: 'write' },
    });
    configure(env.database);
    env.prowlarr.on('GET', '/api/v1/search', []);
    const response = await env.browser.get(versionsUrl(followId));
    expect(response.statusCode).toBe(200);
    expect(audiobookSearchResponseSchema.parse(response.json()).releases).toEqual([]);
  });
});
