// SPDX-License-Identifier: AGPL-3.0-or-later
// Administration Lidarr (lot 35b) : registre des pages (qualité, profils de
// métadonnées, dossiers racine), paramètres de l'instance sans page
// « Système », engrenage de la page Musique ; vues montées des profils de
// métadonnées et des dossiers racine (nom et profils par défaut).

import type { BootstrapServices } from '@hubarr/shared';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { setLocale } from '../src/app/plugins/i18n';
import { routes } from '../src/app/router';
import { serviceAdminGroups, serviceSettingsEntry } from '../src/app/service-admin';
import { adminMenu, adminPagesOf } from '../src/features/arr-admin/admin-pages';
import { cleanupAdmin, click, type } from './arr-admin-fixtures';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, settle } from './helpers';
import { createMemoryHistory, createRouter } from 'vue-router';

beforeAll(async () => {
  await setLocale('en');
});
afterEach(cleanupAdmin);

const SERVICES: BootstrapServices = {
  states: { lidarr: { configured: true, disabled: false } },
  instances: {
    radarr: [],
    sonarr: [],
    lidarr: [{ slug: 'musique', name: 'Musique', enabled: true, isDefault: true }],
  },
  sidebar: {},
};
const HEALTH = () => ({
  body: {
    services: { lidarr: true },
    instances: {
      radarr: [],
      sonarr: [],
      lidarr: [{ slug: 'musique', name: 'Musique', state: true }],
    },
    ok: 1,
    total: 1,
    timestamp: '2026-12-03T12:00:00Z',
  },
});
const api = (path: string) => `/api/medias/musique/lidarr${path}`;

async function mount(path: string, handlers: Parameters<typeof fakeFetch>[0]) {
  const fetch = fakeFetch({ 'GET /api/health/services': HEALTH, ...handlers });
  const app = await mountApp(path, bootstrapOf({ user: ADMIN, services: SERVICES }));
  await settle();
  return { ...app, fetch };
}

describe('registre', () => {
  it('pages de Lidarr : qualité, profils de métadonnées, dossiers racine', () => {
    expect(adminPagesOf('lidarr').map((page) => page.id)).toEqual([
      'quality',
      'metadata-profiles',
      'root-folders',
    ]);
    expect(adminPagesOf('radarr').some((page) => page.id === 'metadata-profiles')).toBe(false);
    expect(adminMenu('lidarr', 'service')).toEqual([]);
    const router = createRouter({ history: createMemoryHistory(), routes });
    expect(router.resolve('/medias/musique/lidarr/profils-metadonnees').name).toBe(
      'lidarr-metadata-profiles',
    );
    expect(router.resolve('/medias/musique/lidarr/indexeurs').name).not.toBe('lidarr-indexers');
  });

  it('paramètres de l’instance : profils et général, sans page « Système »', () => {
    const groups = serviceAdminGroups('lidarr', 'musique');
    expect(groups.map((group) => [group.labelKey, group.links.map((link) => link.id)])).toEqual([
      ['media.group.profiles', ['lidarr-quality', 'lidarr-metadata-profiles']],
      ['media.group.general', ['lidarr-root-folders']],
    ]);
    expect(serviceSettingsEntry('lidarr', 'musique')).toEqual({
      name: 'lidarr-quality',
      params: { slug: 'musique' },
    });
  });
});

describe('vues', () => {
  const PRIMARY = [
    { albumType: { id: 0, name: 'Album' }, allowed: true },
    { albumType: { id: 1, name: 'EP' }, allowed: false },
  ];

  it('profils de métadonnées : résumé, modification d’un choix, ajout depuis le modèle', async () => {
    const { fetch } = await mount('/medias/musique/lidarr/profils-metadonnees', {
      [`GET ${api('/profils-metadonnees')}`]: () => ({
        body: {
          profiles: [{ id: 1, name: 'Standard', primaryAlbumTypes: PRIMARY, releaseStatuses: [] }],
          template: {
            name: '',
            primaryAlbumTypes: PRIMARY,
            secondaryAlbumTypes: [],
            releaseStatuses: [],
          },
        },
      }),
      [`POST ${api('/profils-metadonnees/1/modifier')}`]: () => ({
        body: { id: 1, name: 'Standard' },
      }),
      [`POST ${api('/profils-metadonnees/ajouter')}`]: () => ({ body: { id: 2, name: 'EPs' } }),
    });
    const row = document.querySelector('[data-test="metadata-profile-row"]');
    expect(row?.textContent).toContain('Standard');
    expect(row?.textContent).toContain('Album');
    expect(row?.textContent).not.toContain('EP');

    click('[data-test="metadata-profile-edit"]');
    await settle();
    const boxes = document.querySelectorAll<HTMLInputElement>(
      '[data-test="metadata-profile-primaryAlbumTypes"] input[type="checkbox"]',
    );
    expect(boxes).toHaveLength(2);
    boxes[1]?.click();
    await settle();
    click('[data-test="arr-admin-dialog-save"]');
    await settle();
    const edit = fetch.calls.find((call) => call.url.endsWith('/1/modifier'));
    expect(edit?.body).toMatchObject({
      id: 1,
      name: 'Standard',
      primaryAlbumTypes: [{ allowed: true }, { allowed: true }],
    });

    click('[data-test="metadata-profile-add"]');
    await settle();
    click('[data-test="arr-admin-dialog-save"]');
    await settle();
    expect(document.body.textContent).toContain('Name is required.');
    type('[data-test="metadata-profile-name"]', 'EPs');
    await settle();
    click('[data-test="arr-admin-dialog-save"]');
    await settle();
    const add = fetch.calls.find((call) => call.url.endsWith('/ajouter'));
    expect(add?.body).toMatchObject({ name: 'EPs', primaryAlbumTypes: PRIMARY });
    expect(add?.body).not.toHaveProperty('id');
  });

  it('dossiers racine : colonne du nom ; ajout avec les profils proposés d’office', async () => {
    const { fetch } = await mount('/medias/musique/lidarr/dossiers-racine', {
      [`GET ${api('/dossiers-racine')}`]: () => ({
        body: [
          {
            id: 1,
            path: '/music',
            accessible: true,
            freeSpace: null,
            totalSpace: null,
            name: 'Musique',
          },
        ],
      }),
      'GET /api/medias/musique/musique/options': () => ({
        body: {
          qualityProfiles: [{ id: 3, name: 'Lossless' }],
          metadataProfiles: [{ id: 5, name: 'Standard' }],
          rootFolders: [],
          defaultQualityProfileId: 3,
        },
      }),
      [`POST ${api('/dossiers-racine/ajouter')}`]: () => ({
        body: { id: 2, path: '/flac', accessible: true, freeSpace: null, totalSpace: null },
      }),
    });
    expect(document.querySelector('[data-test="root-folder-row"]')?.textContent).toContain(
      'Musique',
    );
    click('[data-test="root-folder-add"]');
    await settle();
    expect(document.querySelector('[data-test="root-folder-metadata"]')?.textContent).toContain(
      'Standard',
    );
    type('[data-test="root-folder-path"]', '/flac');
    await settle();
    click('[data-test="arr-admin-dialog-save"]');
    await settle();
    expect(fetch.calls.find((call) => call.url.endsWith('/ajouter'))?.body).toEqual({
      path: '/flac',
      defaultQualityProfileId: 3,
      defaultMetadataProfileId: 5,
    });
  });
});
