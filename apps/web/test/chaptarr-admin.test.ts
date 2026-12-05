// SPDX-License-Identifier: AGPL-3.0-or-later
// Administration Chaptarr (lot 36b) : registre des pages (qualité, profils de
// métadonnées des livres, dossiers racine) sous `/livres`, paramètres sans
// page « Système » ni `:slug`, engrenage de la page Livres ; vues montées de
// la qualité (profils par format), des profils de métadonnées et des dossiers
// racine (type, profils de chaque format).

import type { BootstrapServices } from '@hubarr/shared';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { VSelect } from 'vuetify/components';
import { setLocale } from '../src/app/plugins/i18n';
import { routes } from '../src/app/router';
import { serviceAdminGroups, serviceSettingsEntry } from '../src/app/service-admin';
import { adminMenu, adminPagesOf } from '../src/features/arr-admin/admin-pages';
import { cleanupAdmin, click, type } from './arr-admin-fixtures';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, settle } from './helpers';

beforeAll(async () => {
  await setLocale('en');
});
afterEach(cleanupAdmin);

const SERVICES: BootstrapServices = {
  states: { chaptarr: { configured: true, disabled: false } },
  instances: { radarr: [], sonarr: [], lidarr: [] },
  sidebar: {},
};
const HEALTH = () => ({
  body: {
    services: { chaptarr: true },
    instances: { radarr: [], sonarr: [], lidarr: [] },
    ok: 1,
    total: 1,
    timestamp: '2026-12-03T12:00:00Z',
  },
});
const api = (path: string) => `/api/livres${path}`;

async function mount(path: string, handlers: Parameters<typeof fakeFetch>[0]) {
  const fetch = fakeFetch({ 'GET /api/health/services': HEALTH, ...handlers });
  const app = await mountApp(path, bootstrapOf({ user: ADMIN, services: SERVICES }));
  await settle();
  return { ...app, fetch };
}

describe('registre', () => {
  it('pages de Chaptarr sous `/livres` : qualité, profils de métadonnées, dossiers racine', () => {
    expect(adminPagesOf('chaptarr').map((page) => page.id)).toEqual([
      'quality',
      'book-metadata-profiles',
      'root-folders',
    ]);
    expect(adminPagesOf('lidarr').some((page) => page.id === 'book-metadata-profiles')).toBe(false);
    expect(adminMenu('chaptarr', 'service')).toEqual([]);
    const router = createRouter({ history: createMemoryHistory(), routes });
    expect(router.resolve('/livres/qualite').name).toBe('chaptarr-quality');
    expect(router.resolve('/livres/profils-metadonnees').name).toBe(
      'chaptarr-book-metadata-profiles',
    );
    expect(router.resolve('/livres/dossiers-racine').name).toBe('chaptarr-root-folders');
    // Les fiches et onglets de la page Livres restent les leurs.
    expect(router.resolve('/livres/12').name).toBe('chaptarr-book');
    expect(router.resolve('/livres/auteurs').name).toBe('chaptarr-authors');
  });

  it('paramètres : profils et général, sans page « Système » ni `:slug`', () => {
    const groups = serviceAdminGroups('chaptarr');
    expect(groups.map((group) => [group.labelKey, group.links.map((link) => link.id)])).toEqual([
      ['media.group.profiles', ['chaptarr-quality', 'chaptarr-book-metadata-profiles']],
      ['media.group.general', ['chaptarr-root-folders']],
    ]);
    expect(serviceSettingsEntry('chaptarr')).toEqual({ name: 'chaptarr-quality' });
  });
});

describe('vues', () => {
  it('engrenage de la page Livres, retour depuis les paramètres', async () => {
    const { router } = await mount('/livres/sorties', {
      'GET /api/livres/sorties': () => ({ body: { items: [] } }),
      [`GET ${api('/qualite')}`]: () => ({
        body: { profiles: [], definitions: [], customFormats: [], languages: [], limits: null },
      }),
    });
    const gear = document.querySelector<HTMLAnchorElement>('[data-test="arr-settings"]');
    expect(gear?.getAttribute('aria-label')).toBe('Chaptarr settings');
    gear?.click();
    await settle();
    expect(router.currentRoute.value.name).toBe('chaptarr-quality');
    expect(document.querySelector('[data-test="settings-back"]')?.textContent).toContain(
      'Chaptarr',
    );
    expect(document.querySelector('[data-test="arr-admin-title"]')?.textContent).toBe('Quality');
  });

  it('qualité : colonne du format ; nouveau profil d’un format depuis son modèle', async () => {
    const { fetch } = await mount('/livres/qualite', {
      [`GET ${api('/qualite')}`]: () => ({
        body: {
          profiles: [
            {
              id: 1,
              name: 'eBook',
              profileType: 'ebook',
              cutoff: 3,
              items: [{ quality: { id: 3, name: 'EPUB' }, allowed: true, items: [] }],
            },
          ],
          definitions: [],
          customFormats: [],
          languages: [],
          limits: null,
          templates: {
            ebook: null,
            audiobook: {
              name: '',
              profileType: 'audiobook',
              items: [
                { quality: { id: 10, name: 'MP3' }, allowed: false, items: [] },
                { quality: { id: 11, name: 'M4B' }, allowed: false, items: [] },
              ],
            },
          },
        },
      }),
      [`POST ${api('/qualite/profils/ajouter')}`]: () => ({ body: { id: 2, name: 'Audio' } }),
    });
    const row = document.querySelector('[data-test="quality-profile-row"]');
    expect(row?.querySelector('[data-test="book-media-ebook"]')).not.toBeNull();

    click('[data-test="quality-profile-add"]');
    await settle();
    click('[data-test="quality-profile-add-audiobook"]');
    await settle();
    expect(
      document.querySelector(
        '[data-test="quality-profile-format"] [data-test="book-media-audiobook"]',
      ),
    ).not.toBeNull();
    expect(document.body.textContent).toContain('M4B');
    expect(document.body.textContent).not.toContain('EPUB · ');
    type('[data-test="quality-profile-name"]', 'Audio');
    await settle();
    click('[data-test="arr-admin-dialog-save"]');
    await settle();
    const add = fetch.calls.find((call) => call.url.endsWith('/qualite/profils/ajouter'));
    expect(add?.body).toMatchObject({ name: 'Audio', profileType: 'audiobook' });
    expect(
      (add?.body as { items: { quality: { name: string } }[] }).items.map(
        (item) => item.quality.name,
      ),
    ).toEqual(['MP3', 'M4B']);
  });

  it('profils de métadonnées : résumé, ajout depuis le modèle avec son type', async () => {
    const { fetch } = await mount('/livres/profils-metadonnees', {
      [`GET ${api('/profils-metadonnees')}`]: () => ({
        body: {
          profiles: [
            { id: 1, name: 'Standard', profileType: 2, minPages: 50, allowedLanguages: 'fre' },
          ],
          template: { name: '', profileType: 0, minPopularity: 0, minPages: 0 },
        },
      }),
      [`POST ${api('/profils-metadonnees/ajouter')}`]: () => ({ body: { id: 2, name: 'Audio' } }),
    });
    const row = document.querySelector('[data-test="metadata-profile-row"]');
    expect(row?.textContent).toContain('Standard');
    expect(row?.textContent).toContain('Books');
    expect(row?.textContent).toContain('50 pages minimum');
    expect(row?.textContent).toContain('fre');

    click('[data-test="metadata-profile-add"]');
    await settle();
    click('[data-test="arr-admin-dialog-save"]');
    await settle();
    expect(document.body.textContent).toContain('Name is required.');
    type('[data-test="metadata-profile-name"]', 'Audio');
    type('[data-test="metadata-profile-pages"]', '120');
    click('[data-test="metadata-profile-skipOmnibus"] input');
    await settle();
    click('[data-test="arr-admin-dialog-save"]');
    await settle();
    const add = fetch.calls.find((call) => call.url.endsWith('/ajouter'));
    expect(add?.body).toMatchObject({
      name: 'Audio',
      profileType: 0,
      minPages: 120,
      skipOmnibus: true,
    });
    expect(add?.body).not.toHaveProperty('id');
  });

  it('dossiers racine : type et Calibre ; ajout d’un dossier mixte avec les profils des deux formats', async () => {
    const { fetch, wrapper } = await mount('/livres/dossiers-racine', {
      [`GET ${api('/dossiers-racine')}`]: () => ({
        body: [
          {
            id: 1,
            path: '/books',
            accessible: true,
            freeSpace: null,
            totalSpace: null,
            name: 'books',
            folderType: 'ebook',
          },
          {
            id: 2,
            path: '/calibre',
            accessible: true,
            freeSpace: null,
            totalSpace: null,
            name: 'Calibre',
            folderType: 'mixed',
            calibre: true,
          },
        ],
      }),
      'GET /api/livres/options': (call) =>
        call.url.includes('mediaType=audiobook')
          ? {
              body: {
                qualityProfiles: [{ id: 2, name: 'Audio' }],
                metadataProfiles: [{ id: 4, name: 'Audio' }],
                rootFolders: [],
              },
            }
          : {
              body: {
                qualityProfiles: [{ id: 1, name: 'eBook' }],
                metadataProfiles: [{ id: 3, name: 'Livres' }],
                rootFolders: [],
              },
            },
      [`POST ${api('/dossiers-racine/ajouter')}`]: () => ({
        body: { id: 3, path: '/mix', accessible: true, freeSpace: null, totalSpace: null },
      }),
    });
    const rows = document.querySelectorAll('[data-test="root-folder-row"]');
    expect(rows[0]?.textContent).toContain('Books');
    expect(rows[1]?.querySelector('[data-test="root-folder-calibre"]')).not.toBeNull();

    click('[data-test="root-folder-add"]');
    await settle();
    // Type « Livres » par défaut : seuls les profils des livres.
    expect(document.querySelector('[data-test="root-folder-quality-ebook"]')).not.toBeNull();
    expect(document.querySelector('[data-test="root-folder-quality-audiobook"]')).toBeNull();
    // Menu du `v-select` inutilisable sous jsdom : choix émis par le composant.
    const select = wrapper
      .findAllComponents(VSelect)
      .find((item) => item.attributes('data-test') === 'root-folder-type');
    select?.vm.$emit('update:modelValue', 'mixed');
    await settle();
    expect(document.querySelector('[data-test="root-folder-quality-audiobook"]')).not.toBeNull();
    type('[data-test="root-folder-path"]', '/mix');
    await settle();
    click('[data-test="arr-admin-dialog-save"]');
    await settle();
    expect(fetch.calls.find((call) => call.url.endsWith('/ajouter'))?.body).toEqual({
      path: '/mix',
      folderType: 'mixed',
      ebookQualityProfileId: 1,
      ebookMetadataProfileId: 3,
      audiobookQualityProfileId: 2,
      audiobookMetadataProfileId: 4,
    });
  });
});
