// SPDX-License-Identifier: AGPL-3.0-or-later
// Comptes Plex (lot 7) : bouton « Se connecter avec Plex » (fenêtre, sondage,
// session ouverte, refus traduits) ; section Utilisateurs : interrupteur de
// la connexion, import (sélection, droits des comptes créés), repères ;
// paramètres du service Plex : serveurs du compte Plex (lot 7.4).

import type { ManagedUser, PlexCandidate } from '@hubarr/shared';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../src/app/api/client';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { PLEX_POLL_INTERVAL_MS, plexLoginErrorKey } from '../src/features/auth/plex-login';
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
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('connexion avec Plex', () => {
  it('absent tant que l’admin ne l’a pas activé', async () => {
    fakeFetch({});
    const { wrapper } = await mountApp('/login', bootstrapOf({ user: null, plexLogin: false }));
    expect(wrapper.find('[data-test="login-plex"]').exists()).toBe(false);
  });

  it('ouvre la page de Plex, sonde le PIN puis ouvre l’accueil', async () => {
    const popup = { closed: false, close: vi.fn(), location: { href: '' } };
    vi.stubGlobal(
      'open',
      vi.fn(() => popup),
    );
    let checks = 0;
    const { calls } = fakeFetch({
      'POST /api/auth/plex/pin': () => ({
        body: {
          authUrl: 'https://app.plex.tv/auth#?code=ABCD',
          expiresAt: new Date(Date.now() + 900_000).toISOString(),
        },
      }),
      'POST /api/auth/plex/check': () => {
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
      bootstrapOf({ user: null, version: '', plexLogin: true }),
    );
    vi.useFakeTimers();
    // Couleur de l'application officielle de Plex.
    expect(wrapper.get('[data-test="login-plex"]').classes()).toContain('bg-plex');
    await wrapper.get('[data-test="login-plex"]').trigger('click');
    await vi.advanceTimersByTimeAsync(0);
    expect(popup.location.href).toBe('https://app.plex.tv/auth#?code=ABCD');
    expect(wrapper.get('[data-test="login-plex-waiting"]').text()).toContain(
      t('login.plex.waiting'),
    );
    await vi.advanceTimersByTimeAsync(PLEX_POLL_INTERVAL_MS);
    await vi.advanceTimersByTimeAsync(PLEX_POLL_INTERVAL_MS);
    vi.useRealTimers();
    await settle();
    expect(checks).toBe(2);
    expect(calls.find((c) => c.url === '/api/auth/plex/check')?.body).toEqual({ remember: true });
    expect(popup.close).toHaveBeenCalled();
    expect(router.currentRoute.value.name).toBe('dashboard');
  });

  it('fenêtre bloquée : lien à ouvrir à la main ; refus traduit', async () => {
    vi.stubGlobal(
      'open',
      vi.fn(() => null),
    );
    fakeFetch({
      'POST /api/auth/plex/pin': () => ({
        body: {
          authUrl: 'https://app.plex.tv/auth#?code=ABCD',
          expiresAt: new Date(Date.now() + 900_000).toISOString(),
        },
      }),
      'POST /api/auth/plex/check': () => ({
        status: 403,
        body: { code: 'PLEX_ACCOUNT_UNKNOWN' },
      }),
    });
    const { wrapper } = await mountApp('/login', bootstrapOf({ user: null, plexLogin: true }));
    vi.useFakeTimers();
    await wrapper.get('[data-test="login-plex"]').trigger('click');
    await vi.advanceTimersByTimeAsync(0);
    expect(wrapper.get('[data-test="login-plex-open"]').attributes('href')).toBe(
      'https://app.plex.tv/auth#?code=ABCD',
    );
    await vi.advanceTimersByTimeAsync(PLEX_POLL_INTERVAL_MS);
    vi.useRealTimers();
    await settle();
    expect(wrapper.get('[data-test="login-plex-error"]').text()).toBe(
      t('login.plex.error.unknown'),
    );
    expect(wrapper.find('[data-test="login-plex-waiting"]').exists()).toBe(false);
  });

  it('messages des refus', () => {
    expect(plexLoginErrorKey(new ApiError(403, 'PLEX_NO_ACCESS'))).toBe(
      'login.plex.error.no_access',
    );
    expect(plexLoginErrorKey(new ApiError(400, 'PLEX_PIN_EXPIRED'))).toBe(
      'login.plex.error.expired',
    );
    expect(plexLoginErrorKey(new ApiError(502, 'SERVICE_UNREACHABLE'))).toBe(
      'login.plex.error.unreachable',
    );
    expect(plexLoginErrorKey(new Error('x'))).toBe('login.error.generic');
  });
});

function managed(overrides: Partial<ManagedUser> = {}): ManagedUser {
  return {
    id: 2,
    email: 'carol@example.com',
    displayName: 'Carol',
    role: 'user',
    avatarUrl: null,
    permissions: {},
    createdAt: '2026-11-20T10:00:00.000Z',
    lastLoginAt: null,
    plexUsername: 'carol',
    hasPassword: false,
    seerrUserId: null,
    embyUserId: null,
    jellyfinUserId: null,
    oidcLinked: false,
    ...overrides,
  };
}

const CANDIDATES: PlexCandidate[] = [
  {
    plexId: '1',
    username: 'owner',
    title: 'Owner',
    email: 'admin@example.com',
    owner: true,
    state: 'linkable',
    accountId: 1,
  },
  {
    plexId: '101',
    username: 'carol',
    title: 'Carol',
    email: 'carol@example.com',
    owner: false,
    state: 'imported',
    accountId: 2,
  },
  {
    plexId: '102',
    username: 'dave',
    title: 'Dave',
    email: null,
    owner: false,
    state: 'new',
    accountId: null,
  },
];

function settings(plexConfigured: boolean) {
  const base = settingsOf();
  return {
    ...base,
    services: {
      ...base.services,
      plex: { ...base.services.plex, saved: plexConfigured, configured: plexConfigured },
    },
  };
}

async function openSection(plexConfigured: boolean, extra: Parameters<typeof fakeFetch>[0] = {}) {
  const fake = fakeFetch({
    'GET /api/admin/settings': () => ({ body: settings(plexConfigured) }),
    'GET /api/admin/users': () => ({
      body: { users: [managed({ ...ADMIN, plexUsername: null, hasPassword: true }), managed()] },
    }),
    'GET /api/admin/users/plex/settings': () => ({ body: { loginEnabled: false } }),
    'POST /api/admin/users/plex/settings': (call) => ({ body: call.body }),
    'GET /api/admin/users/plex': () => ({ body: { users: CANDIDATES } }),
    ...extra,
  });
  const mounted = await mountApp('/admin/settings#section-users', bootstrapOf({ user: ADMIN }));
  await settle();
  return { ...mounted, fake };
}

describe('section Utilisateurs : Plex', () => {
  it('bloc Plex seulement si Plex est configuré ; repères Plex sur les comptes', async () => {
    await openSection(false);
    expect($('[data-test="users-plex"]')).toBeNull();
    expect(must($('[data-test="user-plex-2"]')).textContent).toContain(
      t('users.plex.chip', { name: 'carol' }),
    );
    expect(must($('[data-test="user-sign-in-only-2"]')).textContent).toBe(
      t('users.external_only', { services: 'Plex' }),
    );
    expect($('[data-test="user-sign-in-only-1"]')).toBeNull();
  });

  it('active la connexion avec Plex', async () => {
    const { fake } = await openSection(true);
    must($('[data-test="users-plex-login"] input')).click();
    await settle();
    expect(
      fake.calls.find(
        (call) => call.method === 'POST' && call.url === '/api/admin/users/plex/settings',
      )?.body,
    ).toEqual({ loginEnabled: true });
  });

  it('import : tout sélectionner, droits des comptes créés', async () => {
    const { fake } = await openSection(true, {
      'POST /api/admin/users/plex/import': () => ({
        body: { created: 1, updated: 1, linked: 1 },
      }),
    });
    must($('[data-test="users-plex-import"]')).click();
    await settle();
    expect(must($('[data-test="plex-candidate-state-102"]')).textContent).toBe(
      t('users.plex.state.new'),
    );
    expect(must($('[data-test="plex-import-submit"]')).hasAttribute('disabled')).toBe(true);
    // Sans compte à créer, ni rôle ni droits.
    must($('[data-test="plex-candidate-101"] input')).click();
    await settle();
    expect($('[data-test="plex-import-role"]')).toBeNull();
    must($('[data-test="plex-import-all"] input')).click();
    await settle();
    expect(must($('[data-test="plex-import-count"]')).textContent).toBe(
      t('users.plex.selected', { count: 3, total: 3 }),
    );
    expect($('[data-test="plex-import-role"]')).not.toBeNull();
    must($('[data-test="permission-plex-read"]')).click();
    await settle();
    must($('[data-test="plex-import-submit"]')).click();
    await settle();
    const body = fake.calls.find((call) => call.url === '/api/admin/users/plex/import')?.body as {
      plexIds: string[];
    };
    expect([...body.plexIds].sort()).toEqual(['1', '101', '102']);
    expect(body).toMatchObject({ role: 'user', permissions: { plex: 'read' } });
    expect(document.body.textContent).toContain(
      t('users.plex.flash.imported', { created: 1, updated: 1, linked: 1 }),
    );
  });
});

describe('paramètres : service Plex par le compte Plex', () => {
  const SERVERS = {
    status: 'done',
    shared: 1,
    servers: [
      {
        id: 'm1',
        name: 'Salon',
        accessToken: 'owned-token',
        connections: [
          { uri: 'http://192.168.1.10:32400', local: true, relay: false },
          { uri: 'https://relay.plex.direct:8443', local: false, relay: true },
        ],
      },
    ],
  };

  async function openSettings(servers: unknown) {
    vi.stubGlobal(
      'open',
      vi.fn(() => ({ closed: false, close: vi.fn(), location: { href: '' } })),
    );
    let checks = 0;
    const fake = fakeFetch({
      'GET /api/admin/settings': () => ({
        body: ((base) => ({
          ...base,
          services: {
            ...base.services,
            plex: {
              ...base.services.plex,
              saved: true,
              configured: true,
              url: 'http://old:32400',
              hasApiKey: true,
            },
          },
        }))(settingsOf()),
      }),
      'GET /api/health/services': () => ({
        body: {
          services: { plex: true },
          instances: { radarr: [], sonarr: [] },
          ok: 1,
          total: 1,
          timestamp: '2026-11-30T12:00:00Z',
        },
      }),
      'POST /api/admin/settings/plex/pin': () => ({
        body: {
          authUrl: 'https://app.plex.tv/auth#?code=ABCD',
          expiresAt: new Date(Date.now() + 900_000).toISOString(),
        },
      }),
      'POST /api/admin/settings/plex/servers': () => {
        checks += 1;
        return { body: checks === 1 ? { status: 'pending' } : servers };
      },
      'POST /api/admin/settings/test/plex': () => ({
        body: { ok: true, service: 'Plex', category: 'ok', http: 200 },
      }),
    });
    const mounted = await mountApp('/admin/settings', bootstrapOf({ user: ADMIN }));
    await settle();
    const card = mounted.wrapper.get('[data-service-card="plex"]');
    vi.useFakeTimers();
    expect(card.get('[data-test="plex-setup-connect"]').classes()).toContain('bg-plex');
    await card.get('[data-test="plex-setup-connect"]').trigger('click');
    await vi.advanceTimersByTimeAsync(0);
    expect(card.find('[data-test="plex-setup-waiting"]').exists()).toBe(true);
    await vi.advanceTimersByTimeAsync(PLEX_POLL_INTERVAL_MS);
    await vi.advanceTimersByTimeAsync(PLEX_POLL_INTERVAL_MS);
    vi.useRealTimers();
    await settle();
    return { ...mounted, card, fake };
  }

  it('choix d’un serveur possédé et d’une adresse : URL et jeton remplis, puis test', async () => {
    const { card, fake } = await openSettings(SERVERS);
    expect(card.get('[data-test="plex-setup-shared"]').text()).toBe(
      t('admin.services.plex.shared', { count: 1 }),
    );
    // Adresse locale choisie d'abord ; le relais est signalé.
    expect(
      card.get<HTMLInputElement>('[data-test="plex-setup-uri-local"] input').element.checked,
    ).toBe(true);
    expect(card.find('[data-test="plex-setup-relay"]').exists()).toBe(false);
    await card.get('[data-test="plex-setup-uri-relay"] input').trigger('click');
    expect(card.find('[data-test="plex-setup-relay"]').exists()).toBe(true);
    // Clic natif : `trigger` n'atteint pas ce bouton sous happy-dom.
    card.get<HTMLButtonElement>('[data-test="plex-setup-use"]').element.click();
    await settle();
    expect(card.get<HTMLInputElement>('input[name="plex-url"]').element.value).toBe(
      'https://relay.plex.direct:8443',
    );
    expect(card.find('[data-test="plex-setup-filled"]').exists()).toBe(true);
    expect(fake.calls.find((c) => c.url === '/api/admin/settings/test/plex')?.body).toMatchObject({
      url: 'https://relay.plex.direct:8443',
      apiKey: 'owned-token',
    });
    // Rien n'est enregistré sans le bouton habituel.
    expect(fake.calls.some((c) => c.method === 'POST' && c.url === '/api/admin/settings')).toBe(
      false,
    );
  });

  it('aucun serveur possédé', async () => {
    const { card } = await openSettings({ status: 'done', shared: 2, servers: [] });
    expect(card.get('[data-test="plex-setup-none"]').text()).toBe(t('admin.services.plex.none'));
    expect(card.find('[data-test="plex-setup-use"]').exists()).toBe(false);
  });
});
