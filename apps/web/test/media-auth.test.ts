// SPDX-License-Identifier: AGPL-3.0-or-later
// Comptes Emby et Jellyfin (lot 29) : boutons de l'écran de connexion,
// formulaire du serveur média, Quick Connect (code, sondage, refus traduits) ;
// section Utilisateurs : cartes, import, repères et lien unique.

import type { ManagedUser, MediaCandidate } from '@hubarr/shared';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../src/app/api/client';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import {
  QUICK_CONNECT_POLL_INTERVAL_MS,
  mediaLoginErrorKey,
} from '../src/features/auth/media-login';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, settingsOf, settle } from './helpers';

const t = (key: string, values?: Record<string, unknown>) => i18n.global.t(key, values ?? {});
const $ = (selector: string) => document.querySelector<HTMLElement>(selector);

function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('élément absent');
  return value;
}

beforeAll(async () => {
  await setLocale('en');
});

afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('connexion avec Emby ou Jellyfin', () => {
  it('boutons absents tant que l’admin ne les a pas activés', async () => {
    fakeFetch({});
    const { wrapper } = await mountApp('/login', bootstrapOf({ user: null }));
    expect(wrapper.find('[data-test="login-emby"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="login-jellyfin"]').exists()).toBe(false);
  });

  it('formulaire Emby : identifiant et mot de passe, puis accueil', async () => {
    const { calls } = fakeFetch({
      'POST /api/auth/emby/login': () => ({ body: { user: ADMIN, csrfToken: 'csrf-2' } }),
      'GET /api/bootstrap': () => ({ body: bootstrapOf({ user: ADMIN }) }),
    });
    const { wrapper, router } = await mountApp(
      '/login',
      bootstrapOf({ user: null, embyLogin: true }),
    );
    expect(wrapper.get('[data-test="login-emby"]').text()).toBe(
      t('login.media.submit', { service: 'Emby' }),
    );
    await wrapper.get('[data-test="login-emby"]').trigger('click');
    // Pas de Quick Connect pour Emby.
    expect(wrapper.find('[data-test="login-quick-connect"]').exists()).toBe(false);
    await wrapper.get('[data-test="login-media-username"] input').setValue('alice');
    await wrapper.get('[data-test="login-media-password"] input').setValue('secret');
    await wrapper.get('[data-test="login-media-submit"]').trigger('submit');
    await settle();
    expect(calls.find((c) => c.url === '/api/auth/emby/login')?.body).toEqual({
      username: 'alice',
      password: 'secret',
      remember: true,
    });
    expect(router.currentRoute.value.name).toBe('dashboard');
  });

  it('refus traduit, mot de passe effacé ; retour au formulaire local', async () => {
    fakeFetch({
      'POST /api/auth/jellyfin/login': () => ({
        status: 401,
        body: { code: 'INVALID_CREDENTIALS' },
      }),
    });
    const { wrapper } = await mountApp('/login', bootstrapOf({ user: null, jellyfinLogin: true }));
    await wrapper.get('[data-test="login-jellyfin"]').trigger('click');
    await wrapper.get('[data-test="login-media-username"] input').setValue('carol');
    await wrapper.get('[data-test="login-media-password"] input').setValue('faux');
    await wrapper.get('[data-test="login-media-submit"]').trigger('submit');
    await settle();
    expect(wrapper.get('[data-test="login-media-error"]').text()).toBe(
      t('login.media.error.invalid', { service: 'Jellyfin' }),
    );
    expect(
      (wrapper.get('[data-test="login-media-password"] input').element as HTMLInputElement).value,
    ).toBe('');
    await wrapper.get('[data-test="login-media-back"]').trigger('click');
    expect(wrapper.find('[data-test="login-email"]').exists()).toBe(true);
  });

  it('Quick Connect : code affiché, sondage, puis accueil', async () => {
    let checks = 0;
    const { calls } = fakeFetch({
      'POST /api/auth/jellyfin/quick-connect': () => ({
        body: { code: '314159', expiresAt: new Date(Date.now() + 600_000).toISOString() },
      }),
      'POST /api/auth/jellyfin/quick-connect/check': () => {
        checks += 1;
        return {
          body:
            checks === 1
              ? { status: 'pending' }
              : { status: 'done', user: ADMIN, csrfToken: 'csrf-2' },
        };
      },
      'GET /api/bootstrap': () => ({ body: bootstrapOf({ user: ADMIN }) }),
    });
    const { wrapper, router } = await mountApp(
      '/login',
      bootstrapOf({ user: null, jellyfinLogin: true }),
    );
    await wrapper.get('[data-test="login-jellyfin"]').trigger('click');
    vi.useFakeTimers();
    await wrapper.get('[data-test="login-quick-connect"]').trigger('click');
    await vi.advanceTimersByTimeAsync(0);
    expect(wrapper.get('[data-test="login-quick-connect-code"]').text()).toBe('314159');
    await vi.advanceTimersByTimeAsync(QUICK_CONNECT_POLL_INTERVAL_MS);
    await vi.advanceTimersByTimeAsync(QUICK_CONNECT_POLL_INTERVAL_MS);
    vi.useRealTimers();
    await settle();
    expect(checks).toBe(2);
    expect(calls.find((c) => c.url === '/api/auth/jellyfin/quick-connect/check')?.body).toEqual({
      remember: true,
    });
    expect(router.currentRoute.value.name).toBe('dashboard');
  });

  it('Quick Connect : compte non importé, annulation', async () => {
    fakeFetch({
      'POST /api/auth/jellyfin/quick-connect': () => ({
        body: { code: '314159', expiresAt: new Date(Date.now() + 600_000).toISOString() },
      }),
      'POST /api/auth/jellyfin/quick-connect/check': () => ({
        status: 403,
        body: { code: 'MEDIA_ACCOUNT_UNKNOWN', service: 'jellyfin' },
      }),
    });
    const { wrapper } = await mountApp('/login', bootstrapOf({ user: null, jellyfinLogin: true }));
    await wrapper.get('[data-test="login-jellyfin"]').trigger('click');
    vi.useFakeTimers();
    await wrapper.get('[data-test="login-quick-connect"]').trigger('click');
    await vi.advanceTimersByTimeAsync(0);
    await wrapper.get('[data-test="login-quick-connect-cancel"]').trigger('click');
    await vi.advanceTimersByTimeAsync(QUICK_CONNECT_POLL_INTERVAL_MS);
    expect(wrapper.find('[data-test="login-media-error"]').exists()).toBe(false);
    await wrapper.get('[data-test="login-quick-connect"]').trigger('click');
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(QUICK_CONNECT_POLL_INTERVAL_MS);
    vi.useRealTimers();
    await settle();
    expect(wrapper.get('[data-test="login-media-error"]').text()).toBe(
      t('login.media.error.unknown', { service: 'Jellyfin' }),
    );
  });

  it('messages des refus', () => {
    expect(mediaLoginErrorKey(new ApiError(400, 'QUICK_CONNECT_EXPIRED'))).toBe(
      'login.media.quick_connect.error.expired',
    );
    expect(mediaLoginErrorKey(new ApiError(403, 'QUICK_CONNECT_DISABLED'))).toBe(
      'login.media.quick_connect.error.disabled',
    );
    expect(mediaLoginErrorKey(new ApiError(403, 'MEDIA_LOGIN_DISABLED'))).toBe(
      'login.media.error.disabled',
    );
    expect(mediaLoginErrorKey(new ApiError(502, 'SERVICE_UNREACHABLE'))).toBe(
      'login.media.error.unreachable',
    );
    expect(mediaLoginErrorKey(new ApiError(403, 'MEDIA_LOGIN_PROTECTED'))).toBe(
      'login.media.error.protected',
    );
    expect(mediaLoginErrorKey(new ApiError(429, 'LOGIN_THROTTLED'))).toBe('login.error.throttled');
    expect(mediaLoginErrorKey(new Error('x'))).toBe('login.error.generic');
  });
});

const ALICE = 'a1'.repeat(16);
const BOB = 'b2'.repeat(16);

function managed(overrides: Partial<ManagedUser> = {}): ManagedUser {
  return {
    id: 2,
    email: `emby-${ALICE}@emby.invalid`,
    displayName: 'Alice',
    role: 'user',
    avatarUrl: null,
    permissions: {},
    createdAt: '2026-11-20T10:00:00.000Z',
    lastLoginAt: null,
    plexUsername: null,
    hasPassword: false,
    seerrUserId: null,
    embyUserId: ALICE,
    jellyfinUserId: null,
    oidcLinked: false,
    ...overrides,
  };
}

const CANDIDATES: MediaCandidate[] = [
  { id: ALICE, name: 'Alice', admin: true, state: 'imported', accountId: 2 },
  { id: BOB, name: 'bob', admin: false, state: 'new', accountId: null },
];

function settings(configured: { emby: boolean; jellyfin: boolean }) {
  const base = settingsOf();
  return {
    ...base,
    services: {
      ...base.services,
      emby: { ...base.services.emby, saved: configured.emby, configured: configured.emby },
      jellyfin: {
        ...base.services.jellyfin,
        saved: configured.jellyfin,
        configured: configured.jellyfin,
      },
    },
  };
}

async function openSection(
  configured: { emby: boolean; jellyfin: boolean },
  extra: Parameters<typeof fakeFetch>[0] = {},
) {
  const fake = fakeFetch({
    'GET /api/admin/settings': () => ({ body: settings(configured) }),
    'GET /api/admin/users': () => ({
      body: {
        users: [
          managed({ ...ADMIN, embyUserId: null, hasPassword: true }),
          managed(),
          managed({
            id: 3,
            email: 'both@example.com',
            displayName: 'Both',
            plexUsername: 'both',
            embyUserId: null,
            jellyfinUserId: 'c'.repeat(32),
          }),
        ],
      },
    }),
    'GET /api/admin/users/emby/settings': () => ({ body: { loginEnabled: false } }),
    'POST /api/admin/users/emby/settings': (call) => ({ body: call.body }),
    'GET /api/admin/users/jellyfin/settings': () => ({ body: { loginEnabled: true } }),
    'GET /api/admin/users/emby/import': () => ({ body: { users: CANDIDATES } }),
    ...extra,
  });
  const mounted = await mountApp('/admin/settings#section-users', bootstrapOf({ user: ADMIN }));
  await settle();
  return { ...mounted, fake };
}

describe('section Utilisateurs : Emby et Jellyfin', () => {
  it('une carte par serveur configuré ; repères et connexion externe sur les comptes', async () => {
    await openSection({ emby: true, jellyfin: false });
    expect($('[data-test="users-emby"]')).not.toBeNull();
    expect($('[data-test="users-jellyfin"]')).toBeNull();
    expect(must($('[data-test="user-emby-2"]')).textContent).toBe('Emby');
    expect(must($('[data-test="user-sign-in-only-2"]')).textContent).toBe(
      t('users.external_only', { services: 'Emby' }),
    );
    expect(must($('[data-test="user-jellyfin-3"]')).textContent).toBe('Jellyfin');
    expect(must($('[data-test="user-sign-in-only-3"]')).textContent).toBe(
      t('users.external_only', { services: 'Plex or Jellyfin' }),
    );
    expect($('[data-test="user-sign-in-only-1"]')).toBeNull();
  });

  it('active la connexion avec Emby', async () => {
    const { fake } = await openSection({ emby: true, jellyfin: true });
    must($('[data-test="users-emby-login"] input')).click();
    await settle();
    expect(
      fake.calls.find(
        (call) => call.method === 'POST' && call.url === '/api/admin/users/emby/settings',
      )?.body,
    ).toEqual({ loginEnabled: true });
  });

  it('import : sélection, droits des comptes créés', async () => {
    const { fake } = await openSection(
      { emby: true, jellyfin: false },
      {
        'POST /api/admin/users/emby/import': () => ({ body: { created: 1, updated: 1 } }),
      },
    );
    must($('[data-test="users-emby-import"]')).click();
    await settle();
    expect(must($(`[data-test="emby-candidate-state-${BOB}"]`)).textContent).toBe(
      t('users.plex.state.new'),
    );
    expect(must($(`[data-test="emby-candidate-${ALICE}"]`)).textContent).toContain(
      t('users.media.server_admin'),
    );
    // Sans compte à créer, ni rôle ni droits.
    must($(`[data-test="emby-candidate-${ALICE}"] input`)).click();
    await settle();
    expect($('[data-test="emby-import-role"]')).toBeNull();
    must($('[data-test="emby-import-all"] input')).click();
    await settle();
    expect($('[data-test="emby-import-role"]')).not.toBeNull();
    must($('[data-test="permission-emby-personal"]')).click();
    await settle();
    must($('[data-test="emby-import-submit"]')).click();
    await settle();
    const body = fake.calls.find(
      (call) => call.method === 'POST' && call.url === '/api/admin/users/emby/import',
    )?.body as {
      userIds: string[];
    };
    expect([...body.userIds].sort()).toEqual([ALICE, BOB]);
    expect(body).toMatchObject({ role: 'user', permissions: { emby: 'personal' } });
    expect(document.body.textContent).toContain(
      t('users.media.flash.imported', { service: 'Emby', created: 1, updated: 1 }),
    );
  });
});
