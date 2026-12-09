// SPDX-License-Identifier: AGPL-3.0-or-later
// Seerr (P3f) : arbre des permissions, affiches TMDB ; pages montées
// (demandes et approbation, utilisateurs, fiche et permissions, services
// avec clé masquée, tâches).

import type {
  BootstrapResponse,
  SeerrDestinationServer,
  SeerrRequest,
  SeerrUserDetail,
} from '@hubarr/shared';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { setLocale } from '../src/app/plugins/i18n';
import {
  defaultDestination,
  destinationEdit,
  permissionState,
  text,
  tmdbImage,
  togglePermission,
} from '../src/features/seerr/seerr-api';
import { click } from './arr-admin-fixtures';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, settle } from './helpers';

beforeAll(async () => {
  await setLocale('en');
});
const mounted: VueWrapper[] = [];
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('logique', () => {
  it('permissions : admin, parent, prérequis, 4K', () => {
    expect(permissionState(16, 2, false)).toEqual({ checked: true, disabled: true, hidden: false });
    expect(permissionState(8192, 16, false)).toMatchObject({ checked: true, disabled: true });
    expect(permissionState(128, 0, false)).toMatchObject({ checked: false, disabled: true });
    expect(permissionState(128, 32, false)).toMatchObject({ checked: false, disabled: false });
    expect(permissionState(1024, 32, false).hidden).toBe(true);
    expect(permissionState(1024, 32, true).hidden).toBe(false);
    expect(togglePermission(32, 32)).toBe(0);
    expect(togglePermission(0, 128)).toBe(128);
  });

  it('affiches TMDB et texte tolérant', () => {
    expect(tmdbImage('/p.jpg')).toBe('https://image.tmdb.org/t/p/w185/p.jpg');
    expect(tmdbImage('http://evil/x')).toBeNull();
    expect(text(null, '', 3)).toBe('3');
    expect(text({})).toBe('');
  });

  it('destination : celle de la demande, sinon le serveur par défaut de même définition', () => {
    const r = (o: Partial<SeerrRequest> = {}) => request(1, o);
    expect(defaultDestination(r(), SERVERS)).toEqual({ serverId: 0, profileId: 1 });
    expect(defaultDestination(r({ is4k: true }), SERVERS)).toEqual({ serverId: 1, profileId: 5 });
    expect(defaultDestination(r({ serverId: 1, profileId: 6 }), SERVERS)).toEqual({
      serverId: 1,
      profileId: 6,
    });
    // Serveur de la demande disparu : serveur par défaut, profil actif.
    expect(defaultDestination(r({ serverId: 9, profileId: 6 }), SERVERS)).toEqual({
      serverId: 0,
      profileId: 1,
    });
    expect(defaultDestination(r(), [])).toBeNull();
    // Inchangée : rien à enregistrer ; autre serveur : son dossier actif.
    expect(destinationEdit(r(), { serverId: 0, profileId: 1 }, SERVERS)).toBeNull();
    expect(
      destinationEdit(
        r({ type: 'tv', seasons: [{ seasonNumber: 2 }] }),
        { serverId: 1, profileId: 6 },
        SERVERS,
      ),
    ).toEqual({
      mediaType: 'tv',
      serverId: 1,
      profileId: 6,
      rootFolder: '/films-4k',
      userId: 2,
      seasons: [2],
    });
  });
});

describe('demandes, Cinéma (lot 8)', () => {
  const list = (requests: SeerrRequest[], counts: Record<string, number>) => () => ({
    body: {
      requests,
      pageInfo: { pages: 1, results: requests.length, page: 1 },
      counts,
      status: null,
    },
  });

  it('PC : état en badge, tri en select, pas de bandeau à valider', async () => {
    await mount('/jellyseerr?filter=all', {
      'GET /api/jellyseerr': list(
        [
          request(1),
          request(2),
          request(3, { displayStatus: 'available' }),
          request(4, { displayStatus: 'partially_available' }),
        ],
        { total: 4, pending: 2 },
      ),
      'GET /api/jellyseerr/service/radarr/servers': () => ({ body: { servers: SERVERS } }),
    });
    const badges = [...document.querySelectorAll('[data-test="seerr-request-status"]')];
    expect(badges.map((b) => b.getAttribute('data-tone'))).toEqual(['success', 'warning']);
    expect(document.querySelector('[data-test="seerr-sort"]')?.classList).toContain('v-select');
    expect(document.querySelector('[data-test="seerr-pending-banner"]')).toBeNull();
    expect(document.querySelector('[data-test="seerr-approve-all"]')?.textContent).toContain(
      'Approve all (2)',
    );
  });

  describe('mobile', () => {
    const width = window.innerWidth;
    const setWidth = (value: number) => {
      const happy = (window as unknown as { happyDOM: { setViewport(size: object): void } })
        .happyDOM;
      happy.setViewport({ width: value, height: 844 });
    };
    beforeEach(() => {
      setWidth(390);
    });
    afterEach(() => {
      setWidth(width);
    });

    it('bandeau « N demandes à valider » et « Tout approuver » confirmé', async () => {
      const { fetch } = await mount('/jellyseerr', {
        'GET /api/jellyseerr': list([request(1), request(2)], { total: 2, pending: 2 }),
        'GET /api/jellyseerr/service/radarr/servers': () => ({ body: { servers: SERVERS } }),
        'POST /api/jellyseerr/request/1/approve': () => ({ body: { ok: true } }),
        'POST /api/jellyseerr/request/2/approve': () => ({ body: { ok: true } }),
      });
      const banner = document.querySelector('[data-test="seerr-pending-banner"]');
      expect(banner?.textContent).toContain('2 requests to review');
      expect(banner?.querySelector('[data-test="seerr-approve-all"]')?.textContent).toContain(
        'Approve all',
      );
      // Tri derrière un bouton rond, état en point + libellé.
      expect(document.querySelector('[data-test="seerr-sort"]')?.classList).toContain(
        'v-btn--icon',
      );
      click('[data-test="seerr-approve-all"]');
      await settle();
      expect(document.body.textContent).toContain('Approve the 2 pending requests?');
      click('[data-test="confirm"]');
      await settle();
      for (const id of [1, 2])
        expect(fetch.calls.some((c) => c.url === `/api/jellyseerr/request/${id}/approve`)).toBe(
          true,
        );
    });

    it('une seule demande en attente, ou lecture seule : pas de bandeau', async () => {
      await mount('/jellyseerr', {
        'GET /api/jellyseerr': list([request(1), request(3, { displayStatus: 'available' })], {
          total: 2,
          pending: 1,
        }),
        'GET /api/jellyseerr/service/radarr/servers': () => ({ body: { servers: SERVERS } }),
      });
      expect(document.querySelector('[data-test="seerr-pending-banner"]')).toBeNull();
      expect(
        document.querySelector('[data-test="seerr-request-status"]')?.getAttribute('data-test'),
      ).toBe('seerr-request-status');
      expect(
        document.querySelector('[data-test="seerr-request-status"] .status-dot__point'),
      ).not.toBeNull();
    });
  });
});

const request = (id: number, overrides: Partial<SeerrRequest> = {}): SeerrRequest => ({
  id,
  status: 1,
  type: 'movie',
  tmdb: {
    title: `Film ${id}`,
    overview: '',
    posterPath: null,
    backdropPath: null,
    releaseDate: '2019-01-01',
    voteAverage: null,
    genres: [],
  },
  displayStatus: 'pending',
  requestedBy: { id: 2, displayName: 'bob' },
  ...overrides,
});

const SERVERS: SeerrDestinationServer[] = [
  {
    id: 0,
    name: 'Radarr',
    is4k: false,
    isDefault: true,
    activeProfileId: 1,
    activeDirectory: '/films',
    profiles: [
      { id: 1, name: 'HD-1080p' },
      { id: 2, name: 'Any' },
    ],
    rootFolders: ['/films'],
  },
  {
    id: 1,
    name: 'Radarr 4K',
    is4k: true,
    isDefault: true,
    activeProfileId: 5,
    activeDirectory: '/films-4k',
    profiles: [
      { id: 5, name: 'UHD-2160p' },
      { id: 6, name: 'Remux' },
    ],
    rootFolders: ['/films-4k'],
  },
];

async function mount(
  path: string,
  routes: Parameters<typeof fakeFetch>[0],
  user: BootstrapResponse['user'] = ADMIN,
) {
  const fetch = fakeFetch({
    'GET /api/health/services': () => ({
      body: {
        services: { seerr: true },
        instances: { radarr: [], sonarr: [] },
        ok: 1,
        total: 1,
        timestamp: '2026-11-21T12:00:00Z',
      },
    }),
    ...routes,
  });
  const services = {
    states: {
      seerr: { configured: true, disabled: false },
      tmdb: { configured: true, disabled: false },
    },
    instances: { radarr: [], sonarr: [] },
    sidebar: {},
  };
  const app = await mountApp(path, bootstrapOf({ user, services }));
  mounted.push(app.wrapper);
  await settle();
  return { ...app, fetch };
}

describe('pages', () => {
  it('demandes : en attente par défaut, compteurs, destination préremplie, approbation', async () => {
    const { fetch } = await mount('/jellyseerr', {
      'GET /api/jellyseerr': () => ({
        body: {
          requests: [
            request(1, { createdAt: '2026-11-20T10:00:00Z' }),
            request(2, { is4k: true }),
            request(3, { displayStatus: 'available' }),
          ],
          pageInfo: { pages: 1, results: 3, page: 1 },
          counts: { total: 3, pending: 2, available: 1 },
          status: null,
        },
      }),
      'GET /api/jellyseerr/service/radarr/servers': () => ({ body: { servers: SERVERS } }),
      'POST /api/jellyseerr/request/1/approve': () => ({ body: { ok: true } }),
      'POST /api/jellyseerr/request/2/approve': () => ({ body: { ok: true } }),
      'POST /api/jellyseerr/request/2/edit': () => ({ body: { ok: true, data: {} } }),
    });
    expect(fetch.calls[fetch.calls.length - 1]?.url).not.toContain('filter=all');
    expect(fetch.calls.some((c) => c.url.includes('filter=pending'))).toBe(true);
    expect(
      document.querySelector('[data-test="seerr-filter-pending"]')?.getAttribute('aria-pressed'),
    ).toBe('true');
    expect(document.querySelector('[data-test="seerr-subtitle"]')?.textContent).toContain(
      '2 pending requests',
    );
    expect(document.querySelectorAll('[data-test="seerr-request"]')).toHaveLength(3);
    const destinations = [...document.querySelectorAll('[data-test="seerr-destination"]')].map(
      (el) => el.textContent.replace(/\s*·\s*/g, ' · ').trim(),
    );
    // Demande en 4K : serveur 4K proposé.
    expect(destinations).toEqual(['Radarr · HD-1080p', 'Radarr 4K · UHD-2160p']);
    expect(document.querySelectorAll('[data-test="seerr-request"]')[1]?.textContent).toContain(
      'requested in 4K',
    );
    expect(document.querySelector('[data-test="seerr-request-status"]')?.textContent).toContain(
      'Available',
    );
    expect(document.querySelectorAll('[data-test="seerr-approve"]')).toHaveLength(2);

    // Destination inchangée : approbation directe.
    click('[data-test="seerr-approve"]');
    await settle();
    expect(fetch.calls.some((c) => c.url === '/api/jellyseerr/request/1/approve')).toBe(true);
    expect(fetch.calls.some((c) => c.url === '/api/jellyseerr/request/1/edit')).toBe(false);

    // Autre profil choisi : enregistré avant l'approbation.
    click('[data-test="seerr-destination"]', 1);
    await settle();
    click('[data-test="seerr-destination-1-6"]');
    await settle();
    expect(document.querySelectorAll('[data-test="seerr-destination"]')[1]?.textContent).toContain(
      'Remux',
    );
    click('[data-test="seerr-approve"]', 1);
    await settle();
    const edit = fetch.calls.findIndex((c) => c.url === '/api/jellyseerr/request/2/edit');
    const approve = fetch.calls.findIndex((c) => c.url === '/api/jellyseerr/request/2/approve');
    expect(edit).toBeGreaterThan(-1);
    expect(approve).toBeGreaterThan(edit);
    expect(fetch.calls[edit]?.body).toMatchObject({
      serverId: 1,
      profileId: 6,
      rootFolder: '/films-4k',
    });
  });

  it('demandes : « Tout approuver » confirme puis approuve chaque demande en attente', async () => {
    const { fetch } = await mount('/jellyseerr', {
      'GET /api/jellyseerr': () => ({
        body: {
          requests: [request(1), request(2)],
          pageInfo: { pages: 1, results: 2, page: 1 },
          counts: { total: 2, pending: 2 },
          status: null,
        },
      }),
      'GET /api/jellyseerr/service/radarr/servers': () => ({ body: { servers: SERVERS } }),
      'POST /api/jellyseerr/request/1/approve': () => ({ body: { ok: true } }),
      'POST /api/jellyseerr/request/2/approve': () => ({ body: { ok: true } }),
    });
    const all = document.querySelector('[data-test="seerr-approve-all"]');
    expect(all?.textContent).toContain('Approve all (2)');
    click('[data-test="seerr-approve-all"]');
    await settle();
    expect(document.body.textContent).toContain('Approve the 2 pending requests?');
    click('[data-test="confirm"]');
    await settle();
    for (const id of [1, 2])
      expect(fetch.calls.some((c) => c.url === `/api/jellyseerr/request/${id}/approve`)).toBe(true);
  });

  it('demandes : « Nouvelle demande » vers Découvrir avec le niveau « Demande »', async () => {
    const list = () => ({
      body: {
        requests: [],
        pageInfo: { pages: 1, results: 0, page: 1 },
        counts: { total: 0 },
        status: null,
      },
    });
    const user = (seerr: 'read' | 'request') => ({
      ...ADMIN,
      id: 2,
      role: 'user' as const,
      permissions: { seerr, tmdb: 'read' as const },
    });
    await mount('/jellyseerr', { 'GET /api/jellyseerr': list }, user('read'));
    expect(document.querySelector('[data-test="seerr-new-request"]')).toBeNull();
    for (const wrapper of mounted.splice(0)) wrapper.unmount();
    document.body.innerHTML = '';
    const { router } = await mount('/jellyseerr', { 'GET /api/jellyseerr': list }, user('request'));
    expect(document.querySelector('[data-test="seerr-new-request"]')?.textContent).toContain(
      'New request',
    );
    expect(document.querySelector('[data-test="seerr-approve-all"]')).toBeNull();
    click('[data-test="seerr-new-request"]');
    await settle();
    expect(router.currentRoute.value.name).toBe('tmdb');
  });

  it('modification d’une demande : étiquettes du serveur envoyées à Seerr (V11)', async () => {
    const { fetch } = await mount('/jellyseerr', {
      'GET /api/jellyseerr': () => ({
        body: {
          requests: [request(1, { tags: [1], serverId: 0, profileId: 4, rootFolder: '/movies' })],
          pageInfo: { pages: 1, results: 1, page: 1 },
          counts: { total: 1, pending: 1 },
          status: null,
        },
      }),
      'GET /api/jellyseerr/service/radarr': () => ({
        body: {
          profiles: [{ id: 4, name: 'HD' }],
          rootFolders: [{ id: 1, path: '/movies' }],
          tags: [
            { id: 1, label: '4k' },
            { id: 2, label: 'enfants' },
          ],
        },
      }),
      'GET /api/jellyseerr/users': () => ({ body: [] }),
      'POST /api/jellyseerr/request/1/edit': () => ({ body: { ok: true, data: {} } }),
    });
    click('[data-test="seerr-more"]');
    await settle();
    click('[data-test="seerr-edit"]');
    await settle();
    expect(document.querySelector('[data-test="seerr-edit-tags"]')?.textContent).toContain('4k');
    click('[data-test="seerr-edit-save"]');
    await settle();
    const call = fetch.calls.find((c) => c.url === '/api/jellyseerr/request/1/edit');
    expect(call?.body).toMatchObject({ mediaType: 'movie', profileId: 4, tags: [1] });
  });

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
