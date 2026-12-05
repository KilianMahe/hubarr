// SPDX-License-Identifier: AGPL-3.0-or-later
// Administration Lidarr (lot 35b) : chemins communs servis en `/api/v1`,
// qualité (sans langues), profils de métadonnées (page, modèle, ajout,
// modification, suppression), dossiers racine (nom, profils par défaut), pages
// absentes de Lidarr (404), droits et CSRF.

import type { MetadataProfilesPage, QualityPage, RootFolder } from '@hubarr/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { adminEnv, type AdminEnv } from './admin-env';

const PRIMARY = [
  { albumType: { id: 0, name: 'Album' }, allowed: true },
  { albumType: { id: 1, name: 'EP' }, allowed: false },
];

describe('administration Lidarr', () => {
  let env: AdminEnv;
  beforeEach(async () => {
    env = await adminEnv('lidarr');
  });
  afterEach(async () => {
    await env.close();
  });

  it('page qualité : appels en v1, sans langues', async () => {
    env.upstream.on('GET', '/api/v1/qualityprofile', [{ id: 1, name: 'Lossless', items: [] }]);
    env.upstream.on('GET', '/api/v1/qualitydefinition', [
      { id: 2, title: 'FLAC', quality: { id: 6, name: 'FLAC' } },
    ]);
    env.upstream.on('GET', '/api/v1/customformat', []);
    env.upstream.on('GET', '/api/v1/qualitydefinition/limits', { min: 0, max: 1500 });
    const response = await env.browser.get(env.url('/qualite'));
    expect(response.statusCode).toBe(200);
    const page = response.json<QualityPage>();
    expect(page.profiles).toEqual([{ id: 1, name: 'Lossless', items: [] }]);
    expect(page.definitions.map((definition) => definition.id)).toEqual([2]);
    expect(page.languages).toEqual([]);
    expect(env.upstream.callsTo('GET', '/api/v3/qualityprofile')).toHaveLength(0);
  });

  it('profils de métadonnées : page et modèle ; modèle illisible → `null`', async () => {
    env.upstream.on('GET', '/api/v1/metadataprofile', [
      { id: 1, name: 'Standard', primaryAlbumTypes: PRIMARY },
      { name: 'sans id' },
    ]);
    env.upstream.on('GET', '/api/v1/metadataprofile/schema', {
      name: '',
      primaryAlbumTypes: PRIMARY,
      secondaryAlbumTypes: [],
      releaseStatuses: [],
    });
    const page = (
      await env.browser.get(env.url('/profils-metadonnees'))
    ).json<MetadataProfilesPage>();
    expect(page.profiles.map((profile) => profile.id)).toEqual([1, undefined]);
    expect(page.template?.primaryAlbumTypes).toEqual(PRIMARY);

    env.upstream.on('GET', '/api/v1/metadataprofile/schema', 'oops', 500);
    const degraded = await env.browser.get(env.url('/profils-metadonnees'));
    expect(degraded.statusCode).toBe(200);
    expect(degraded.json<MetadataProfilesPage>().template).toBeNull();
  });

  it('profil de métadonnées : ajout, modification avec l’id du chemin, suppression, nom requis', async () => {
    env.upstream.on('POST', '/api/v1/metadataprofile', { id: 4, name: 'Albums' });
    env.upstream.on('PUT', '/api/v1/metadataprofile/4', { id: 4, name: 'Albums+' });
    env.upstream.on('DELETE', '/api/v1/metadataprofile/4');
    const created = await env.browser.post(env.url('/profils-metadonnees/ajouter'), {
      name: 'Albums',
      primaryAlbumTypes: PRIMARY,
    });
    expect(created.json()).toEqual({ id: 4, name: 'Albums' });
    expect(env.upstream.callsTo('POST', '/api/v1/metadataprofile')[0]?.body).toMatchObject({
      name: 'Albums',
      primaryAlbumTypes: PRIMARY,
    });
    const updated = await env.browser.post(env.url('/profils-metadonnees/4/modifier'), {
      id: 99,
      name: 'Albums+',
    });
    expect(updated.json()).toEqual({ id: 4, name: 'Albums+' });
    expect(env.upstream.callsTo('PUT', '/api/v1/metadataprofile/4')[0]?.body).toMatchObject({
      id: 4,
    });
    expect((await env.browser.post(env.url('/profils-metadonnees/4/supprimer'))).json()).toEqual({
      ok: true,
    });
    expect(
      (await env.browser.post(env.url('/profils-metadonnees/ajouter'), { name: ' ' })).statusCode,
    ).toBe(400);
  });

  it('dossiers racine : nom et profils par défaut ; nom tiré du chemin ; profils requis', async () => {
    env.upstream.on('GET', '/api/v1/rootfolder', [
      {
        id: 1,
        name: 'Musique',
        path: '/music',
        accessible: true,
        freeSpace: 10,
        totalSpace: 20,
        defaultQualityProfileId: 1,
        defaultMetadataProfileId: 2,
      },
    ]);
    const folders = (await env.browser.get(env.url('/dossiers-racine'))).json<RootFolder[]>();
    expect(folders).toEqual([
      {
        id: 1,
        path: '/music',
        accessible: true,
        freeSpace: 10,
        totalSpace: 20,
        name: 'Musique',
        defaultQualityProfileId: 1,
        defaultMetadataProfileId: 2,
      },
    ]);

    env.upstream.on('POST', '/api/v1/rootfolder', { id: 2, path: '/data/flac', name: 'flac' });
    const added = await env.browser.post(env.url('/dossiers-racine/ajouter'), {
      path: '/data/flac/',
      defaultQualityProfileId: 1,
      defaultMetadataProfileId: 2,
    });
    expect(added.statusCode).toBe(200);
    expect(env.upstream.callsTo('POST', '/api/v1/rootfolder')[0]?.body).toEqual({
      name: 'flac',
      path: '/data/flac/',
      defaultQualityProfileId: 1,
      defaultMetadataProfileId: 2,
      defaultMonitorOption: 'all',
      defaultNewItemMonitorOption: 'all',
      defaultTags: [],
    });

    const missing = await env.browser.post(env.url('/dossiers-racine/ajouter'), { path: '/x' });
    expect(missing.statusCode).toBe(400);
    expect(missing.json()).toMatchObject({
      code: 'VALIDATION',
      message: 'media.arr_admin.root_folders.error_profiles_required',
    });
    expect(env.upstream.callsTo('POST', '/api/v1/rootfolder')).toHaveLength(1);
  });

  it('pages absentes de Lidarr : 404 (profils de délai, indexeurs, paramètres)', async () => {
    for (const path of ['/profils-delai', '/indexeurs', '/parametres', '/sauvegardes']) {
      expect((await env.browser.get(env.url(path))).statusCode, path).toBe(404);
    }
  });

  it('réservé aux admins, CSRF exigé', async () => {
    const response = await env.app.inject({
      method: 'POST',
      url: env.url('/profils-metadonnees/ajouter'),
      payload: { name: 'x' },
    });
    expect([401, 403]).toContain(response.statusCode);
  });
});
