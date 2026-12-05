// SPDX-License-Identifier: AGPL-3.0-or-later
// Administration Chaptarr (lot 36b, instance unique, `/api/livres/<page>`) :
// chemins communs servis en `/api/v1`, qualité (profils par format, modèles
// par format), profils de métadonnées des livres (page, modèle, ajout,
// modification, suppression), dossiers racine typés (profils du ou des
// formats du dossier, Calibre signalé), pages absentes (404), droits et CSRF.

import type { BookMetadataProfilesPage, QualityPage, RootFolder } from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { MockAgent } from 'undici';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../../src/app';
import type { AppDatabase } from '../../../src/db/client';
import { applyServicePatch } from '../../../src/modules/services/config';
import {
  TestBrowser,
  UNUSED_DATA_DIR,
  createTestDatabase,
  createUser,
  demoteUser,
} from '../../helpers';
import { EMAIL, PASSWORD, fakeRadarr, noDns, type FakeRadarr } from '../movies/radarr-env';

const ORIGIN = 'http://chaptarr.test:8789';

let database: AppDatabase;
let agent: MockAgent;
let app: FastifyInstance;
let browser: TestBrowser;
let chaptarr: FakeRadarr;
const url = (path: string) => `/api/livres${path}`;

beforeEach(async () => {
  database = await createTestDatabase();
  agent = new MockAgent();
  agent.disableNetConnect();
  chaptarr = fakeRadarr(agent, ORIGIN);
  app = buildApp({ database, dataDir: UNUSED_DATA_DIR, dispatcher: agent, ...noDns });
  await createUser(database, { email: EMAIL, password: PASSWORD });
  applyServicePatch(database.db, 'chaptarr', { url: ORIGIN, apiKey: 'chaptarr-key' });
  browser = new TestBrowser(() => app);
  const login = await browser.login({ email: EMAIL, password: PASSWORD });
  if (login.statusCode !== 200) throw new Error(`connexion refusée (${login.statusCode})`);
});
afterEach(async () => {
  await app.close();
  await agent.close();
});

describe('administration Chaptarr', () => {
  it('page qualité : appels en v1, modèles par format, sans langues', async () => {
    chaptarr.on('GET', '/api/v1/qualityprofile', [
      { id: 1, name: 'eBook', profileType: 'ebook', items: [] },
      { id: 2, name: 'Audio', profileType: 'audiobook', items: [] },
    ]);
    chaptarr.on('GET', '/api/v1/qualitydefinition', [
      { id: 3, title: 'EPUB', quality: { id: 3, name: 'EPUB' } },
    ]);
    chaptarr.on('GET', '/api/v1/customformat', []);
    chaptarr.on('GET', '/api/v1/qualitydefinition/limits', 'absent', 404);
    // Modèle des livres lisible, celui des livres audio en erreur.
    chaptarr.onCall('GET', '/api/v1/qualityprofile/schema', (call) =>
      call.query.get('mediaType') === 'ebook'
        ? {
            status: 200,
            body: {
              name: '',
              items: [{ quality: { id: 3, name: 'EPUB' }, allowed: false, items: [] }],
            },
          }
        : { status: 500, body: 'oops' },
    );
    const response = await browser.get(url('/qualite'));
    expect(response.statusCode).toBe(200);
    const page = response.json<QualityPage>();
    expect(page.profiles.map((profile) => profile.profileType)).toEqual(['ebook', 'audiobook']);
    expect(page.languages).toEqual([]);
    expect(page.limits).toBeNull();
    expect(page.templates?.ebook).toMatchObject({ profileType: 'ebook', items: [{}] });
    expect(page.templates?.audiobook).toBeNull();
    expect(chaptarr.callsTo('GET', '/api/v3/qualityprofile')).toHaveLength(0);
  });

  it('profil de qualité : ajout avec son format', async () => {
    chaptarr.on('POST', '/api/v1/qualityprofile', { id: 4, name: 'Audio HQ' });
    const created = await browser.post(url('/qualite/profils/ajouter'), {
      name: 'Audio HQ',
      profileType: 'audiobook',
      items: [],
    });
    expect(created.statusCode).toBe(200);
    expect(chaptarr.callsTo('POST', '/api/v1/qualityprofile')[0]?.body).toMatchObject({
      name: 'Audio HQ',
      profileType: 'audiobook',
    });
  });

  it('profils de métadonnées : page, modèle, ajout, modification, suppression, nom requis', async () => {
    chaptarr.on('GET', '/api/v1/metadataprofile', [
      { id: 1, name: 'Standard', profileType: 2, minPages: 0, skipOmnibus: true },
    ]);
    chaptarr.on('GET', '/api/v1/metadataprofile/schema', { name: '', minPopularity: 0 });
    const page = (await browser.get(url('/profils-metadonnees'))).json<BookMetadataProfilesPage>();
    expect(page.profiles).toEqual([
      { id: 1, name: 'Standard', profileType: 2, minPages: 0, skipOmnibus: true },
    ]);
    expect(page.template).toEqual({ name: '', minPopularity: 0 });

    chaptarr.on('POST', '/api/v1/metadataprofile', { id: 5, name: 'Audio' });
    chaptarr.on('PUT', '/api/v1/metadataprofile/5', { id: 5, name: 'Audio+' });
    chaptarr.on('DELETE', '/api/v1/metadataprofile/5');
    await browser.post(url('/profils-metadonnees/ajouter'), {
      name: 'Audio',
      profileType: 1,
      allowedLanguages: 'fre,eng',
    });
    expect(chaptarr.callsTo('POST', '/api/v1/metadataprofile')[0]?.body).toMatchObject({
      name: 'Audio',
      profileType: 1,
      allowedLanguages: 'fre,eng',
    });
    const updated = await browser.post(url('/profils-metadonnees/5/modifier'), {
      id: 99,
      name: 'Audio+',
    });
    expect(updated.json()).toEqual({ id: 5, name: 'Audio+' });
    expect(chaptarr.callsTo('PUT', '/api/v1/metadataprofile/5')[0]?.body).toMatchObject({ id: 5 });
    expect((await browser.post(url('/profils-metadonnees/5/supprimer'))).json()).toEqual({
      ok: true,
    });
    expect(
      (await browser.post(url('/profils-metadonnees/ajouter'), { name: ' ' })).statusCode,
    ).toBe(400);
  });

  it('dossiers racine : type, profils par format, Calibre ; ajout limité aux formats du dossier', async () => {
    chaptarr.on('GET', '/api/v1/rootfolder', [
      {
        id: 1,
        name: 'books',
        path: '/books',
        accessible: true,
        freeSpace: 10,
        totalSpace: 20,
        folderType: 2,
        ebookQualityProfileId: 1,
        ebookMetadataProfileId: 3,
        audiobookQualityProfileId: null,
        isCalibreLibrary: false,
      },
      { id: 2, name: 'Calibre', path: '/calibre', folderType: 0, isCalibreLibrary: true },
    ]);
    const folders = (await browser.get(url('/dossiers-racine'))).json<RootFolder[]>();
    expect(folders[0]).toEqual({
      id: 1,
      path: '/books',
      accessible: true,
      freeSpace: 10,
      totalSpace: 20,
      name: 'books',
      folderType: 'ebook',
      ebookQualityProfileId: 1,
      ebookMetadataProfileId: 3,
      calibre: false,
    });
    expect(folders[1]).toMatchObject({ folderType: 'mixed', calibre: true });

    chaptarr.on('POST', '/api/v1/rootfolder', { id: 3, path: '/audio', name: 'audio' });
    const added = await browser.post(url('/dossiers-racine/ajouter'), {
      path: '/data/audio/',
      folderType: 'audiobook',
      audiobookQualityProfileId: 2,
      audiobookMetadataProfileId: 4,
      // Réglages de l'autre format : jamais envoyés (Chaptarr les refuse).
      ebookQualityProfileId: 1,
    });
    expect(added.statusCode).toBe(200);
    expect(chaptarr.callsTo('POST', '/api/v1/rootfolder')[0]?.body).toEqual({
      name: 'audio',
      path: '/data/audio/',
      folderType: 1,
      audiobookQualityProfileId: 2,
      audiobookMetadataProfileId: 4,
    });

    const mixed = await browser.post(url('/dossiers-racine/ajouter'), {
      path: '/mix',
      folderType: 'mixed',
      ebookQualityProfileId: 1,
      ebookMetadataProfileId: 3,
    });
    expect(mixed.statusCode).toBe(400);
    expect(mixed.json()).toMatchObject({
      code: 'VALIDATION',
      message: 'media.arr_admin.root_folders.error_profiles_required',
    });
    expect(chaptarr.callsTo('POST', '/api/v1/rootfolder')).toHaveLength(1);

    chaptarr.on('DELETE', '/api/v1/rootfolder/2');
    expect((await browser.post(url('/dossiers-racine/2/supprimer'))).json()).toEqual({ ok: true });
  });

  it('pages absentes de Chaptarr : refusées, sans appel (profils de délai, indexeurs…)', async () => {
    // `/api/livres/<segment>` tombe sur la fiche d'un livre (`:id` numérique) : 400.
    for (const path of ['/profils-delai', '/indexeurs', '/parametres', '/sauvegardes']) {
      expect([400, 404], path).toContain((await browser.get(url(path))).statusCode);
    }
    expect(chaptarr.calls).toHaveLength(0);
  });

  it('réservé aux admins (même avec le droit d’écriture sur Chaptarr), CSRF exigé', async () => {
    const forged = await browser.post(
      url('/profils-metadonnees/ajouter'),
      { name: 'x' },
      { 'x-csrf-token': 'faux' },
    );
    expect(forged.statusCode).toBe(403);
    demoteUser(database, EMAIL, { chaptarr: 'write' });
    expect((await browser.get(url('/qualite'))).statusCode).toBe(403);
    expect(chaptarr.callsTo('GET', '/api/v1/qualityprofile')).toHaveLength(0);
  });

  it('Chaptarr non configuré : erreur de configuration, pas d’appel', async () => {
    applyServicePatch(database.db, 'chaptarr', { url: '', apiKey: '' });
    const response = await browser.get(url('/dossiers-racine'));
    expect(response.statusCode).toBeGreaterThanOrEqual(400);
    expect(chaptarr.callsTo('GET', '/api/v1/rootfolder')).toHaveLength(0);
  });
});
