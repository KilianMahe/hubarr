// SPDX-License-Identifier: AGPL-3.0-or-later
// Authentification unique OpenID Connect (lot 40) : bouton de l'écran de
// connexion (départ vers le fournisseur), retour (`login?oidc=1`) qui termine
// la connexion ou annonce l'attente de validation, refus traduits ; section
// Utilisateurs : réglage (secret jamais relu), demandes en attente, validation
// avec rôle et droits, refus, pastille du fournisseur ; liaison depuis le
// profil (#237).

import type { ManagedUser, OidcRequest, OidcSettings, ProfileResponse } from '@hubarr/shared';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../src/app/api/client';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { oidcLoginErrorKey, oidcNavigation } from '../src/features/auth/oidc-login';
import { oidcLinkErrorKey } from '../src/features/profile/oidc-link';
import { LOGIN_REDIRECT_STORAGE_KEY } from '../src/app/login-redirect';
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
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('écran de connexion', () => {
  it('absent tant que l’admin ne l’a pas activé', async () => {
    fakeFetch({});
    const { wrapper } = await mountApp('/login', bootstrapOf({ user: null, oidcLogin: null }));
    expect(wrapper.find('[data-test="login-oidc"]').exists()).toBe(false);
  });

  it('bouton au nom du fournisseur, départ dans l’onglet courant', async () => {
    const assign = vi.spyOn(oidcNavigation, 'assign').mockImplementation(() => undefined);
    const { calls } = fakeFetch({
      'POST /api/auth/oidc/start': () => ({
        body: { authUrl: 'https://auth.example.com/authorize?state=x' },
      }),
    });
    const { wrapper } = await mountApp(
      '/login',
      bootstrapOf({ user: null, oidcLogin: 'Authentik' }),
    );
    const button = wrapper.get('[data-test="login-oidc"]');
    expect(button.text()).toBe(t('login.oidc.submit', { provider: 'Authentik' }));
    await button.trigger('click');
    await settle();
    expect(calls.find((call) => call.url === '/api/auth/oidc/start')?.body).toEqual({
      remember: true,
    });
    expect(assign).toHaveBeenCalledWith('https://auth.example.com/authorize?state=x');
  });

  it('retour du fournisseur : connexion terminée, puis accueil', async () => {
    const { calls } = fakeFetch({
      'POST /api/auth/oidc/complete': () => ({ body: { user: ADMIN, csrfToken: 'csrf-2' } }),
      'GET /api/bootstrap': () => ({ body: bootstrapOf({ user: ADMIN }) }),
    });
    const { router } = await mountApp(
      '/login?oidc=1',
      bootstrapOf({ user: null, version: '', oidcLogin: 'SSO' }),
    );
    await settle();
    expect(calls.some((call) => call.url === '/api/auth/oidc/complete')).toBe(true);
    expect(router.currentRoute.value.name).toBe('dashboard');
  });

  it('page demandée gardée pendant l’aller-retour (#488)', async () => {
    vi.spyOn(oidcNavigation, 'assign').mockImplementation(() => undefined);
    fakeFetch({
      'POST /api/auth/oidc/start': () => ({ body: { authUrl: 'https://auth.example.com/a' } }),
    });
    const first = await mountApp(
      '/login?redirect=/a-propos',
      bootstrapOf({ user: null, oidcLogin: 'SSO' }),
    );
    await first.wrapper.get('[data-test="login-oidc"]').trigger('click');
    await settle();
    expect(sessionStorage.getItem(LOGIN_REDIRECT_STORAGE_KEY)).toBe('/a-propos');
    first.wrapper.unmount();

    fakeFetch({
      'POST /api/auth/oidc/complete': () => ({ body: { user: ADMIN, csrfToken: 'csrf-2' } }),
      'GET /api/bootstrap': () => ({ body: bootstrapOf({ user: ADMIN }) }),
    });
    const { router } = await mountApp(
      '/login?oidc=1',
      bootstrapOf({ user: null, version: '', oidcLogin: 'SSO' }),
    );
    await settle();
    expect(router.currentRoute.value.name).toBe('about');
    expect(sessionStorage.getItem(LOGIN_REDIRECT_STORAGE_KEY)).toBeNull();
  });

  it('retour : compte en attente de validation', async () => {
    fakeFetch({
      'POST /api/auth/oidc/complete': () => ({ status: 403, body: { code: 'OIDC_PENDING' } }),
    });
    const { wrapper, router } = await mountApp(
      '/login?oidc=1',
      bootstrapOf({ user: null, oidcLogin: 'SSO' }),
    );
    await settle();
    expect(wrapper.get('[data-test="login-oidc-pending"]').text()).toBe(
      t('login.oidc.error.pending'),
    );
    expect(wrapper.find('[data-test="login-oidc-error"]').exists()).toBe(false);
    // Paramètre retiré : un rechargement ne relance pas l'échange.
    expect(router.currentRoute.value.query).toEqual({});
  });

  it('retour : refus traduit', async () => {
    fakeFetch({
      'POST /api/auth/oidc/complete': () => ({ status: 403, body: { code: 'OIDC_DENIED' } }),
    });
    const { wrapper } = await mountApp(
      '/login?oidc=1',
      bootstrapOf({ user: null, oidcLogin: 'SSO' }),
    );
    await settle();
    expect(wrapper.get('[data-test="login-oidc-error"]').text()).toBe(t('login.oidc.error.denied'));
  });

  it('messages des refus', () => {
    expect(oidcLoginErrorKey(new ApiError(400, 'OIDC_EXPIRED'))).toBe('login.oidc.error.expired');
    expect(oidcLoginErrorKey(new ApiError(401, 'OIDC_FAILED'))).toBe('login.oidc.error.failed');
    expect(oidcLoginErrorKey(new ApiError(502, 'OIDC_UNREACHABLE'))).toBe(
      'login.oidc.error.unreachable',
    );
    expect(oidcLoginErrorKey(new ApiError(403, 'OIDC_LOGIN_DISABLED'))).toBe(
      'login.oidc.error.disabled',
    );
    expect(oidcLoginErrorKey(new ApiError(403, 'OIDC_LINK_REQUIRED'))).toBe(
      'login.oidc.error.link_required',
    );
    expect(oidcLoginErrorKey(new Error('x'))).toBe('login.error.generic');
  });
});

describe('profil : liaison au fournisseur', () => {
  const profile: ProfileResponse = {
    user: ADMIN,
    displayNameRaw: 'Admin',
    createdAt: '2026-01-01T00:00:00.000Z',
    lastLoginAt: null,
    plexAccount: false,
    watchlist: { count: 0, recent: [] },
  };

  it('carte absente si l’authentification unique est désactivée', async () => {
    fakeFetch({
      'GET /api/profil': () => ({ body: profile }),
      'GET /api/profil/oidc': () => ({ body: { provider: null, linked: false } }),
    });
    const { wrapper } = await mountApp('/profil', bootstrapOf({ user: ADMIN }));
    await settle();
    expect(wrapper.find('[data-test="profile-oidc"]').exists()).toBe(false);
  });

  it('relier : départ vers le fournisseur dans l’onglet courant', async () => {
    const assign = vi.spyOn(oidcNavigation, 'assign').mockImplementation(() => undefined);
    fakeFetch({
      'GET /api/profil': () => ({ body: profile }),
      'GET /api/profil/oidc': () => ({ body: { provider: 'Authentik', linked: false } }),
      'POST /api/profil/oidc/link/start': () => ({
        body: { authUrl: 'https://auth.example.com/authorize?state=y' },
      }),
    });
    const { wrapper } = await mountApp('/profil', bootstrapOf({ user: ADMIN }));
    await settle();
    expect(wrapper.find('[data-test="profile-oidc-linked"]').exists()).toBe(false);
    const button = wrapper.get('[data-test="profile-oidc-link"]');
    expect(button.text()).toBe(t('profile.oidc.link', { provider: 'Authentik' }));
    await button.trigger('click');
    await settle();
    expect(assign).toHaveBeenCalledWith('https://auth.example.com/authorize?state=y');
  });

  it('retour du fournisseur : liaison terminée, paramètre retiré', async () => {
    const { calls } = fakeFetch({
      'GET /api/profil': () => ({ body: profile }),
      'GET /api/profil/oidc': () => ({ body: { provider: 'Authentik', linked: false } }),
      'POST /api/profil/oidc/link/complete': () => ({
        body: { provider: 'Authentik', linked: true },
      }),
    });
    const { wrapper, router } = await mountApp('/profil?oidc=link', bootstrapOf({ user: ADMIN }));
    await settle();
    expect(calls.filter((call) => call.url === '/api/profil/oidc/link/complete')).toHaveLength(1);
    expect(router.currentRoute.value.query).toEqual({});
    expect(wrapper.get('[data-test="profile-oidc-linked"]').text()).toBe(
      t('profile.oidc.linked_state', { provider: 'Authentik' }),
    );
    expect(wrapper.get('[data-test="profile-oidc-link"]').text()).toBe(
      t('profile.oidc.relink', { provider: 'Authentik' }),
    );
  });

  it('messages des refus de la liaison', () => {
    expect(oidcLinkErrorKey(new ApiError(409, 'OIDC_IDENTITY_TAKEN'))).toBe(
      'profile.oidc.error.taken',
    );
    expect(oidcLinkErrorKey(new ApiError(400, 'OIDC_EXPIRED'))).toBe('login.oidc.error.expired');
  });
});

function managed(overrides: Partial<ManagedUser> = {}): ManagedUser {
  return {
    id: 2,
    email: 'dave@example.com',
    displayName: 'Dave',
    role: 'user',
    avatarUrl: null,
    permissions: {},
    createdAt: '2026-11-20T10:00:00.000Z',
    lastLoginAt: null,
    plexUsername: null,
    hasPassword: false,
    seerrUserId: null,
    embyUserId: null,
    jellyfinUserId: null,
    oidcLinked: true,
    ...overrides,
  };
}

const SETTINGS: OidcSettings = {
  enabled: true,
  providerName: 'Authentik',
  issuerUrl: 'https://auth.example.com/application/o/hubarr',
  clientId: 'hubarr',
  hasClientSecret: true,
  redirectUri: 'https://hubarr.example.com/api/auth/oidc/callback',
};

const REQUEST: OidcRequest = {
  id: 7,
  name: 'Erin',
  email: 'erin@example.com',
  emailVerified: false,
  username: 'erin',
  createdAt: '2026-12-04T09:00:00.000Z',
  lastAttemptAt: '2026-12-04T09:30:00.000Z',
};

async function openSection(extra: Parameters<typeof fakeFetch>[0] = {}) {
  let requests = [REQUEST];
  const fake = fakeFetch({
    'GET /api/admin/settings': () => ({ body: settingsOf() }),
    'GET /api/admin/users': () => ({
      body: { users: [managed({ ...ADMIN, hasPassword: true, oidcLinked: false }), managed()] },
    }),
    'GET /api/admin/users/oidc/settings': () => ({ body: SETTINGS }),
    'POST /api/admin/users/oidc/settings': (call) => ({
      body: { ...SETTINGS, ...(call.body as object), hasClientSecret: true },
    }),
    'GET /api/admin/users/oidc/requests': () => ({ body: { requests } }),
    'POST /api/admin/users/oidc/requests/7/approve': () => {
      requests = [];
      return { body: managed({ id: 3, displayName: 'Erin' }) };
    },
    'POST /api/admin/users/oidc/requests/7/refuse': () => {
      requests = [];
      return { body: { ok: true } };
    },
    'GET /api/bootstrap': () => ({ body: bootstrapOf({ user: ADMIN }) }),
    ...extra,
  });
  const mounted = await mountApp('/admin/settings#section-users', bootstrapOf({ user: ADMIN }));
  await settle();
  return { ...mounted, fake };
}

describe('section Utilisateurs : authentification unique', () => {
  it('réglage relu sans secret ; pastille du fournisseur sur les comptes reliés', async () => {
    await openSection();
    expect(must($('[data-test="users-oidc-issuer"] input')).getAttribute('value') ?? '').toBe(
      SETTINGS.issuerUrl,
    );
    expect(
      (must($('[data-test="users-oidc-client-secret"] input')) as HTMLInputElement).value,
    ).toBe('');
    expect(must($('[data-test="users-oidc-redirect-uri"] input')).getAttribute('value')).toBe(
      SETTINGS.redirectUri,
    );
    expect(must($('[data-test="user-oidc-2"]')).textContent).toBe('Authentik');
    expect($('[data-test="user-oidc-1"]')).toBeNull();
    expect(must($('[data-test="user-sign-in-only-2"]')).textContent).toBe(
      t('users.external_only', { services: 'Authentik' }),
    );
  });

  it('enregistre sans renvoyer le secret laissé vide', async () => {
    const { fake } = await openSection();
    must($('[data-test="users-oidc-save"]')).click();
    await settle();
    expect(
      fake.calls.find(
        (call) => call.method === 'POST' && call.url === '/api/admin/users/oidc/settings',
      )?.body,
    ).toEqual({
      enabled: true,
      providerName: 'Authentik',
      issuerUrl: SETTINGS.issuerUrl,
      clientId: 'hubarr',
    });
  });

  it('fournisseur injoignable : message explicite', async () => {
    await openSection({
      'POST /api/admin/users/oidc/settings': () => ({
        status: 502,
        body: { code: 'OIDC_UNREACHABLE', message: 'découverte : HTTP 404' },
      }),
    });
    must($('[data-test="users-oidc-save"]')).click();
    await settle();
    expect(must($('[data-test="users-oidc-error"]')).textContent).toBe(
      t('users.oidc.error.unreachable'),
    );
  });

  it('demande en attente : validation avec rôle et droits', async () => {
    const { fake } = await openSection();
    expect(must($('[data-test="oidc-request-7"]')).textContent).toContain(
      t('users.oidc.pending.email_unverified'),
    );
    must($('[data-test="oidc-approve-7"]')).click();
    await settle();
    must($('[data-test="oidc-approve-submit"]')).click();
    await settle();
    expect(
      fake.calls.find((call) => call.url === '/api/admin/users/oidc/requests/7/approve')?.body,
    ).toEqual({ role: 'user', permissions: {} });
    expect($('[data-test="oidc-request-7"]')).toBeNull();
  });

  it('demande en attente : refus après confirmation', async () => {
    const { fake } = await openSection();
    must($('[data-test="oidc-refuse-7"]')).click();
    await settle();
    must($('[data-test="confirm"]')).click();
    await settle();
    expect(fake.calls.some((call) => call.url === '/api/admin/users/oidc/requests/7/refuse')).toBe(
      true,
    );
    expect($('[data-test="oidc-request-7"]')).toBeNull();
  });
});
