// SPDX-License-Identifier: AGPL-3.0-or-later
// Seerr, pages d'administration montées : utilisateurs, fiche et permissions,
// services avec clé masquée, tâches.

import type { SeerrUserDetail } from '@hubarr/shared';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { setLocale } from '../src/app/plugins/i18n';
import { click } from './arr-admin-fixtures';
import { settle } from './helpers';
import { mount, unmountSeerr } from './seerr-fixtures';

beforeAll(async () => {
  await setLocale('en');
});
afterEach(unmountSeerr);

describe('pages d’administration', () => {
  it('utilisateurs : liste, création d’un utilisateur local', async () => {
    const { fetch, router } = await mount('/jellyseerr/utilisateurs', {
      'GET /api/jellyseerr/utilisateurs': () => ({
        body: {
          users: [
            { id: 1, displayName: 'owner', email: 'o@x', permissions: 2, role: 'admin' },
            {
              id: 4,
              displayName: 'carol',
              email: 'c@x',
              permissions: 32,
              role: 'user',
              requestCount: 3,
            },
          ],
          counts: {},
        },
      }),
      'POST /api/jellyseerr/utilisateurs/create': () => ({ body: { ok: true, data: {} } }),
    });
    expect(document.querySelectorAll('[data-test="seerr-user-row"]')).toHaveLength(2);
    expect(document.querySelectorAll('[data-test="seerr-user-delete"]')).toHaveLength(1);
    // Cartes comme Tracearr : demandes, rôle ; seule la carte d'un autre que le propriétaire ouvre la fiche.
    const cards = document.querySelectorAll('[data-test="seerr-user-row"]');
    expect(cards[1]?.textContent).toContain('carol');
    expect(cards[1]?.textContent).toContain('3');
    expect(cards[1]?.getAttribute('data-linked')).toBe('true');
    expect(cards[0]?.getAttribute('data-linked')).toBe('false');
    // La suppression ouvre la confirmation sans ouvrir la fiche.
    click('[data-test="seerr-user-delete"]');
    await settle();
    expect(router.currentRoute.value.name).not.toBe('seerr-user');
    expect(document.querySelector('[data-test="confirm"]')).not.toBeNull();
    click('[data-test="dialog-close"]');
    await settle();
    click('[data-test="seerr-user-create"]');
    await settle();
    const email = document.querySelector<HTMLInputElement>(
      '[data-test="seerr-create-email"] input',
    );
    const password = document.querySelector<HTMLInputElement>(
      '[data-test="seerr-create-password"] input',
    );
    if (!email || !password) throw new Error('champs absents');
    email.value = 'new@x';
    email.dispatchEvent(new Event('input'));
    password.value = 'longpassword';
    password.dispatchEvent(new Event('input'));
    click('[data-test="seerr-create-submit"]');
    await settle();
    expect(fetch.calls.find((c) => c.url === '/api/jellyseerr/utilisateurs/create')?.body).toEqual({
      email: 'new@x',
      password: 'longpassword',
    });
  });

  it('fiche : permissions basculées puis enregistrées', async () => {
    const detail: SeerrUserDetail = {
      user: { id: 4, displayName: 'carol', permissions: 32, role: 'user' },
      quota: null,
      settings: {},
      notifications: {},
      requests: [],
      defaultPermissions: 32,
      has4k: false,
      languages: [],
      regions: [],
    };
    const { fetch } = await mount('/jellyseerr/utilisateurs/4', {
      'GET /api/jellyseerr/utilisateurs/4': () => ({ body: detail }),
      'POST /api/jellyseerr/utilisateurs/4/permissions': () => ({ body: { ok: true } }),
    });
    click('[data-test="seerr-tab-perms"]');
    await settle();
    expect(document.querySelector('[data-test="seerr-perm-1024"]')).toBeNull();
    click('[data-test="seerr-perm-128"] input');
    await settle();
    click('[data-test="seerr-perms-save"]');
    await settle();
    expect(
      fetch.calls.find((c) => c.url === '/api/jellyseerr/utilisateurs/4/permissions')?.body,
    ).toEqual({ permissions: 160 });
  });

  it('fiche : retour à la liste, « Annuler » rétablit les valeurs enregistrées', async () => {
    const detail: SeerrUserDetail = {
      user: { id: 4, displayName: 'carol', permissions: 32, role: 'user' },
      quota: null,
      settings: { username: 'carol' },
      notifications: {},
      requests: [],
      defaultPermissions: 32,
      has4k: false,
      languages: [],
      regions: [],
    };
    const { router } = await mount('/jellyseerr/utilisateurs/4', {
      'GET /api/jellyseerr/utilisateurs/4': () => ({ body: detail }),
    });
    const cancel = () =>
      document.querySelector<HTMLButtonElement>('[data-test="seerr-user-cancel"]');
    expect(cancel()?.disabled).toBe(true);
    const input = document.querySelector<HTMLInputElement>(
      '[data-test="seerr-page"] .v-window input',
    );
    if (!input) throw new Error('champ du nom introuvable');
    expect(input.value).toBe('carol');
    input.value = 'caroline';
    input.dispatchEvent(new Event('input'));
    await settle();
    expect(cancel()?.disabled).toBe(false);
    cancel()?.click();
    await settle();
    expect(input.value).toBe('carol');
    expect(cancel()?.disabled).toBe(true);

    click('[data-test="seerr-tab-perms"]');
    await settle();
    const permsCancel = () =>
      document.querySelector<HTMLButtonElement>('[data-test="seerr-perms-cancel"]');
    click('[data-test="seerr-perm-128"] input');
    await settle();
    expect(permsCancel()?.disabled).toBe(false);
    permsCancel()?.click();
    await settle();
    expect(permsCancel()?.disabled).toBe(true);

    click('[data-test="seerr-user-back"]');
    await settle();
    expect(router.currentRoute.value.name).toBe('seerr-users');
  });

  it('services : serveur modifié avec la clé masquée', async () => {
    const { fetch } = await mount('/jellyseerr/parametres/services', {
      'GET /api/jellyseerr/parametres/services': () => ({
        body: {
          radarr: [
            {
              id: 1,
              name: 'Radarr',
              hostname: 'radarr',
              port: 7878,
              apiKey: '********',
              isDefault: true,
            },
          ],
          sonarr: [],
          radarrProfiles: {
            '1': { profiles: [{ id: 4, name: 'HD' }], rootFolders: [{ path: '/films' }] },
          },
          sonarrProfiles: {},
          rules: [],
          users: [],
          genres: [],
          languages: [],
        },
      }),
      'POST /api/jellyseerr/parametres/services/radarr/1/save': () => ({ body: { ok: true } }),
    });
    expect(document.querySelectorAll('[data-test="seerr-server"]')).toHaveLength(1);
    click('[data-test="seerr-server-edit"]');
    await settle();
    click('[data-test="seerr-server-save"]');
    await settle();
    expect(
      fetch.calls.find((c) => c.url === '/api/jellyseerr/parametres/services/radarr/1/save')?.body,
    ).toMatchObject({ name: 'Radarr', apiKey: '********', port: 7878 });
  });

  it('tâches : exécution d’une tâche', async () => {
    const { fetch } = await mount('/jellyseerr/parametres/taches-cache', {
      'GET /api/jellyseerr/parametres/taches-cache': () => ({
        body: {
          jobs: [
            {
              id: 'jellyfin-sync',
              name: 'Jellyfin sync',
              running: false,
              cronSchedule: '0 0 3 * * *',
            },
          ],
          cache: { apiCaches: [] },
        },
      }),
      'POST /api/jellyseerr/job/jellyfin-sync/run': () => ({ body: { ok: true, data: {} } }),
    });
    click('[data-test="seerr-job-run"]');
    await settle();
    expect(fetch.calls.some((c) => c.url === '/api/jellyseerr/job/jellyfin-sync/run')).toBe(true);
  });
});
