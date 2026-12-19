// SPDX-License-Identifier: AGPL-3.0-or-later
// Shell, routeur et écrans hors session (P0.12) : gardes, assistant, connexion,
// déconnexion, accent par service.
import type { ProfileResponse } from '@hubarr/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RouteLocationNormalized } from 'vue-router';
import { VSelect } from 'vuetify/components';
import { ApiError } from '../src/app/api/client';
import { handleSessionError } from '../src/app/api/errors';
import { live } from '../src/app/live';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { resolveNavigation } from '../src/app/router/guards';
import {
  isSidebarRailShortcut,
  readSidebarRail,
  setSidebarRail,
  SIDEBAR_RAIL_STORAGE_KEY,
} from '../src/app/sidebar-rail';
import { loginErrorKey } from '../src/features/auth/login-error';
import { avatarProblem, membershipOf } from '../src/features/profile/membership';
import {
  accountMenuItem,
  ADMIN,
  bootstrapOf,
  fakeFetch,
  mountApp,
  setViewportWidth,
  settle,
  WIDE_DESKTOP_WIDTH,
} from './helpers';

const t = (key: string, values?: Record<string, unknown>) => i18n.global.t(key, values ?? {});
const defaultWidth = window.innerWidth;

beforeEach(async () => {
  await setLocale('en');
});
afterEach(() => {
  setViewportWidth(defaultWidth);
  vi.unstubAllGlobals();
  localStorage.clear();
  document.body.innerHTML = '';
});

function to(
  meta: RouteLocationNormalized['meta'],
  setup = false,
  location: { fullPath?: string; query?: Record<string, string> } = {},
): RouteLocationNormalized {
  return {
    meta,
    matched: [{ meta: setup ? { setup: true } : {} }],
    fullPath: location.fullPath ?? '/',
    query: location.query ?? {},
  } as unknown as RouteLocationNormalized;
}

describe('resolveNavigation', () => {
  const anon = { setupRequired: false, authenticated: false, isAdmin: false };
  const admin = { setupRequired: false, authenticated: true, isAdmin: true };
  const user = { setupRequired: false, authenticated: true, isAdmin: false };

  it('n’ouvre que l’assistant tant que l’installation est à faire', () => {
    const pending = { ...anon, setupRequired: true };
    expect(resolveNavigation(to({}), pending)).toEqual({ name: 'setup-welcome' });
    expect(resolveNavigation(to({ public: true, guestOnly: true }), pending)).toEqual({
      name: 'setup-welcome',
    });
    expect(resolveNavigation(to({}, true), pending)).toBe(true);
  });

  it('ferme l’assistant une fois l’installation faite', () => {
    expect(resolveNavigation(to({}, true), anon)).toEqual({ name: 'login' });
    expect(resolveNavigation(to({}, true), admin)).toEqual({ name: 'home' });
  });

  it('réserve la connexion aux visiteurs et le reste aux comptes', () => {
    expect(resolveNavigation(to({ guestOnly: true, public: true }), admin)).toEqual({
      name: 'home',
    });
    expect(resolveNavigation(to({ guestOnly: true, public: true }), anon)).toBe(true);
    expect(resolveNavigation(to({}), anon)).toEqual({ name: 'login' });
    expect(resolveNavigation(to({}), user)).toBe(true);
  });

  it('ramène à la page demandée après la connexion (#488), chemin interne seulement', () => {
    const page = to({}, false, { fullPath: '/medias/films/films/7?onglet=fichiers' });
    expect(resolveNavigation(page, anon)).toEqual({
      name: 'login',
      query: { redirect: '/medias/films/films/7?onglet=fichiers' },
    });
    const login = (redirect: string) =>
      to({ guestOnly: true, public: true }, false, { query: { redirect } });
    expect(resolveNavigation(login('/medias/films/films/7'), user)).toBe('/medias/films/films/7');
    expect(resolveNavigation(login('//evil.test/x'), user)).toEqual({ name: 'home' });
    expect(resolveNavigation(login('https://evil.test'), user)).toEqual({ name: 'home' });
    expect(resolveNavigation(login('/login'), user)).toEqual({ name: 'home' });
  });

  it('réserve les écrans d’administration au rôle admin', () => {
    expect(resolveNavigation(to({ requiresAdmin: true }), user)).toEqual({ name: 'home' });
    expect(resolveNavigation(to({ requiresAdmin: true }), admin)).toBe(true);
  });
});

describe('assistant d’installation', () => {
  it('redirige toute page vers l’accueil de l’assistant', async () => {
    fakeFetch({ 'GET /api/setup': () => ({ body: { next: 'welcome' } }) });
    const { router, wrapper } = await mountApp('/profil', bootstrapOf({ setupRequired: true }));
    await settle();
    expect(router.currentRoute.value.name).toBe('setup-welcome');
    expect(wrapper.text()).toContain(t('setup.step.welcome.title'));
    expect(wrapper.find('[data-test="theme-toggle"]').exists()).toBe(true);
  });

  it('ferme une installation à moitié faite et renvoie vers la connexion', async () => {
    fakeFetch({ 'GET /api/setup': () => ({ body: { next: 'home' } }) });
    const { router, session } = await mountApp(
      '/setup/welcome',
      bootstrapOf({ setupRequired: true }),
    );
    await settle();
    expect(session.setupRequired).toBe(false);
    expect(router.currentRoute.value.name).toBe('login');
  });

  it('affiche toutes les erreurs de validation ensemble', async () => {
    fakeFetch({
      'GET /api/setup': () => ({ body: { next: 'welcome' } }),
      'POST /api/setup/admin': () => ({
        status: 400,
        body: {
          code: 'VALIDATION',
          details: [
            { path: ['email'], message: 'setup.error.email_invalid' },
            { path: ['passwordConfirm'], message: 'setup.error.password_mismatch' },
          ],
        },
      }),
    });
    const { wrapper } = await mountApp('/setup/admin', bootstrapOf({ setupRequired: true }));
    await settle();
    await wrapper.get('form').trigger('submit');
    await settle();
    const errors = wrapper.get('[data-test="setup-errors"]').text();
    expect(errors).toContain(t('setup.error.email_invalid'));
    expect(errors).toContain(t('setup.error.password_mismatch'));
  });

  it('crée l’admin, le connecte et passe à l’étape des services', async () => {
    const { calls } = fakeFetch({
      'GET /api/setup': () => ({ body: { next: 'welcome' } }),
      'POST /api/setup/admin': () => ({
        body: { user: ADMIN, csrfToken: 'csrf-2', next: 'services' },
      }),
    });
    const { wrapper, router, session } = await mountApp(
      '/setup/admin',
      bootstrapOf({ setupRequired: true }),
    );
    await settle();
    await wrapper.get('[data-test="setup-email"] input').setValue('admin@example.com');
    await wrapper.get('[data-test="setup-password"] input').setValue('password-1');
    await wrapper.get('[data-test="setup-password-confirm"] input').setValue('password-1');
    await wrapper.get('form').trigger('submit');
    await settle();
    expect(calls.find((c) => c.url === '/api/setup/admin')?.body).toEqual({
      email: 'admin@example.com',
      password: 'password-1',
      passwordConfirm: 'password-1',
    });
    expect(session.user).toEqual(ADMIN);
    expect(session.setupRequired).toBe(false);
    expect(router.currentRoute.value.name).toBe('setup-services');
  });

  it('change la langue de l’assistant en session', async () => {
    const { calls } = fakeFetch({
      'GET /api/setup': () => ({ body: { next: 'welcome' } }),
      'POST /api/setup/locale': () => ({ status: 204 }),
    });
    const { wrapper } = await mountApp('/setup/welcome', bootstrapOf({ setupRequired: true }));
    await settle();
    const select = wrapper.findComponent(VSelect);
    select.vm.$emit('update:modelValue', 'fr');
    await settle();
    expect(calls.find((c) => c.url === '/api/setup/locale')?.body).toEqual({ locale: 'fr' });
    // Catalogue FR chargé à la demande : plus lent sous la charge de `make check`.
    await vi.waitFor(() => {
      expect(i18n.global.locale.value).toBe('fr');
    });
    expect(document.documentElement.lang).toBe('fr');
  });
});

describe('connexion', () => {
  it('envoie un visiteur vers la connexion, avec la bascule de thème', async () => {
    fakeFetch({});
    const { router, wrapper } = await mountApp('/');
    await settle();
    expect(router.currentRoute.value.name).toBe('login');
    expect(wrapper.text()).toContain(t('login.forgot_hint'));
    expect(wrapper.find('[data-test="theme-toggle"]').exists()).toBe(true);
  });

  it('connecte, remplace le jeton CSRF et ouvre l’accueil', async () => {
    const { calls } = fakeFetch({
      'POST /api/auth/login': () => ({ body: { user: ADMIN, csrfToken: 'csrf-2' } }),
      // Version et préférences relues après la connexion (absentes du bootstrap anonyme).
      'GET /api/bootstrap': () => ({ body: bootstrapOf({ user: ADMIN, version: '9.9.9' }) }),
      'POST /api/auth/logout': () => ({ status: 204 }),
      'GET /api/auth/csrf': () => ({ body: { token: 'csrf-3' } }),
    });
    const { wrapper, router } = await mountApp('/login', bootstrapOf({ user: null, version: '' }));
    await wrapper.get('[data-test="login-email"] input').setValue('admin@example.com');
    await wrapper.get('[data-test="login-password"] input').setValue('password-1');
    await wrapper.get('form').trigger('submit');
    await settle();
    const login = calls.find((c) => c.url === '/api/auth/login');
    expect(login?.headers['x-csrf-token']).toBe('csrf-1');
    expect(login?.body).toEqual({
      email: 'admin@example.com',
      password: 'password-1',
      remember: true,
    });
    expect(router.currentRoute.value.name).toBe('dashboard');
    expect(wrapper.find('[data-test="dashboard-view"]').exists()).toBe(true);
    expect(document.body.textContent).toContain(t('footer.version', { version: '9.9.9' }));

    // Compte dans le menu latéral seulement (P5d.4, V34).
    expect(wrapper.find('[data-test="user-menu"]').exists()).toBe(false);
    await (await accountMenuItem(wrapper, 'drawer-logout')).trigger('click');
    await settle();
    const logout = calls.find((c) => c.url === '/api/auth/logout');
    expect(logout?.headers['x-csrf-token']).toBe('csrf-2');
    expect(router.currentRoute.value.name).toBe('login');
  });

  it('page ouverte sans session (lien d’une notification) : rouverte après la connexion', async () => {
    fakeFetch({
      'POST /api/auth/login': () => ({ body: { user: ADMIN, csrfToken: 'csrf-2' } }),
      'GET /api/bootstrap': () => ({ body: bootstrapOf({ user: ADMIN }) }),
    });
    const { wrapper, router } = await mountApp('/a-propos?depuis=ntfy');
    await settle();
    expect(router.currentRoute.value.name).toBe('login');
    expect(router.currentRoute.value.query).toEqual({ redirect: '/a-propos?depuis=ntfy' });
    await wrapper.get('[data-test="login-email"] input').setValue('admin@example.com');
    await wrapper.get('[data-test="login-password"] input').setValue('password-1');
    await wrapper.get('form').trigger('submit');
    await settle();
    expect(router.currentRoute.value.name).toBe('about');
    expect(router.currentRoute.value.query).toEqual({ depuis: 'ntfy' });
  });

  it('traduit les échecs : identifiants, trop de tentatives, autre', async () => {
    fakeFetch({
      'POST /api/auth/login': () => ({ status: 401, body: { code: 'INVALID_CREDENTIALS' } }),
    });
    const { wrapper } = await mountApp('/login');
    await wrapper.get('[data-test="login-email"] input').setValue('a@example.com');
    await wrapper.get('[data-test="login-password"] input').setValue('nope');
    await wrapper.get('form').trigger('submit');
    await settle();
    expect(wrapper.get('[data-test="login-error"]').text()).toBe(t('login.error.invalid'));

    expect(loginErrorKey(new ApiError(429, 'LOGIN_THROTTLED'))).toBe('login.error.throttled');
    expect(loginErrorKey(new ApiError(0, 'NETWORK'))).toBe('login.error.generic');
  });

  it('signale un serveur injoignable dès l’écran de connexion', async () => {
    fakeFetch({});
    const { wrapper } = await mountApp('/login', null);
    expect(wrapper.get('[data-test="login-error"]').text()).toBe(t('error.503.message'));
  });
});

describe('shell connecté', () => {
  beforeEach(() => {
    setViewportWidth(WIDE_DESKTOP_WIDTH);
  });

  it('affiche le tiroir et la version', async () => {
    fakeFetch({});
    const { wrapper } = await mountApp('/', bootstrapOf({ user: ADMIN }));
    await settle();
    const drawer = wrapper.get('[data-test="nav-drawer"]');
    expect(drawer.text()).toContain(t('footer.version', { version: '1.2.3' }));
    expect(drawer.get('[data-test="drawer-version"]').text()).toBe('1.2.3');
    expect(drawer.get('[data-test="drawer-settings"]').attributes('aria-label')).toBe(
      t('sidebar.footer.settings'),
    );
    expect(drawer.find('[data-test="theme-toggle"]').exists()).toBe(true);
  });

  it('bas de la barre latérale : compte et rôle ; profil, À propos, repli et déconnexion dans son menu', async () => {
    fakeFetch({});
    const { wrapper, router } = await mountApp('/', bootstrapOf({ user: ADMIN }));
    await settle();
    const drawer = wrapper.get('[data-test="nav-drawer"]');
    expect(drawer.find('[data-test="drawer-footer"]').exists()).toBe(false);
    expect(drawer.text()).not.toContain(t('footer.source_code'));
    const profile = drawer.get('[data-test="drawer-profile"]');
    expect(profile.text()).toContain(t('users.role.admin'));
    expect(profile.attributes('aria-label')).toBe(
      t('sidebar.footer.account', { name: ADMIN.displayName }),
    );
    // Menu fermé : ses entrées ne sont pas rendues.
    expect(document.querySelector('[data-test="drawer-logout"]')).toBeNull();
    for (const id of ['drawer-profile-link', 'drawer-about', 'drawer-rail-toggle', 'drawer-logout'])
      expect((await accountMenuItem(wrapper, id)).exists()).toBe(true);
    await (await accountMenuItem(wrapper, 'drawer-profile-link')).trigger('click');
    await settle();
    expect(router.currentRoute.value.name).toBe('profile');
  });

  it('barre latérale repliable en rail : menu du compte, touche `[`, choix mémorisé', async () => {
    setSidebarRail(false);
    fakeFetch({});
    const { wrapper } = await mountApp('/', bootstrapOf({ user: ADMIN }));
    await settle();
    const drawer = () => wrapper.get('[data-test="nav-drawer"]');
    const toggle = () => accountMenuItem(wrapper, 'drawer-rail-toggle');
    expect((await toggle()).text()).toContain(t('sidebar.footer.collapse'));

    await (await toggle()).trigger('click');
    await settle();
    expect(drawer().classes()).toContain('sidebar--rail');
    expect(localStorage.getItem(SIDEBAR_RAIL_STORAGE_KEY)).toBe('rail');
    expect((await toggle()).text()).toContain(t('sidebar.footer.expand'));
    // Libellés masqués.
    expect(drawer().find('[data-test="drawer-version"]').exists()).toBe(false);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: '[' }));
    await settle();
    expect(drawer().classes()).not.toContain('sidebar--rail');
    expect(readSidebarRail()).toBe(false);
  });

  it('entre 960 et 1279 px : rail d’office, sans toucher au choix enregistré', async () => {
    setSidebarRail(false);
    setViewportWidth(1100);
    fakeFetch({});
    const { wrapper } = await mountApp('/', bootstrapOf({ user: ADMIN }));
    await settle();
    const drawer = () => wrapper.get('[data-test="nav-drawer"]');
    expect(drawer().classes()).toContain('sidebar--rail');
    // Déplié pour la session seulement.
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '[' }));
    await settle();
    expect(drawer().classes()).not.toContain('sidebar--rail');
    expect(readSidebarRail()).toBe(false);
    expect(localStorage.getItem(SIDEBAR_RAIL_STORAGE_KEY)).not.toBe('rail');
    // De retour en grand écran : le choix enregistré (déplié) s'applique.
    setViewportWidth(WIDE_DESKTOP_WIDTH);
    await settle();
    expect(drawer().classes()).not.toContain('sidebar--rail');
  });

  it('cache les paramètres à un utilisateur non admin', async () => {
    fakeFetch({});
    const user = { ...ADMIN, role: 'user' as const };
    const { router, wrapper } = await mountApp('/admin/settings', bootstrapOf({ user }));
    await settle();
    expect(router.currentRoute.value.name).toBe('dashboard');
    expect(wrapper.find('[data-test="drawer-settings"]').exists()).toBe(false);
  });

  it('affiche la page introuvable dans le shell', async () => {
    fakeFetch({});
    const { wrapper } = await mountApp('/nulle/part', bootstrapOf({ user: ADMIN }));
    await settle();
    expect(wrapper.text()).toContain(t('error.404.title'));
  });

  it('renvoie vers la connexion quand la session expire, vers l’assistant si la base est neuve', async () => {
    fakeFetch({});
    const { router, session } = await mountApp('/profil', bootstrapOf({ user: ADMIN }));
    // On attend la navigation lancée par `handleSessionError` elle-même plutôt
    // qu'un délai : sous la charge de `make check` (tests serveur en parallèle),
    // `settle()` puis `vi.waitFor` (5 s) ne suffisaient pas toujours.
    const replace = vi.spyOn(router, 'replace');
    const lastNavigation = async () => {
      await (replace.mock.results.at(-1)?.value as Promise<unknown> | undefined);
      return router.currentRoute.value.name;
    };
    expect(handleSessionError(new ApiError(401, 'UNAUTHENTICATED'), router)).toBe(true);
    expect(await lastNavigation()).toBe('login');
    expect(router.currentRoute.value.query).toEqual({ redirect: '/profil' });
    expect(session.user).toBeNull();
    expect(handleSessionError(new ApiError(409, 'SETUP_REQUIRED'), router)).toBe(true);
    expect(await lastNavigation()).toBe('setup-welcome');
    expect(handleSessionError(new ApiError(400, 'VALIDATION'), router)).toBe(false);
  });
});

describe('profil', () => {
  const profile: ProfileResponse = {
    user: ADMIN,
    displayNameRaw: 'Admin',
    createdAt: '2026-01-01T00:00:00.000Z',
    lastLoginAt: null,
    plexAccount: false,
    watchlist: { count: 0, recent: [] },
  };

  it('enregistre le nom et le mot de passe en un envoi, et vide les mots de passe', async () => {
    const { calls } = fakeFetch({
      'GET /api/profil': () => ({ body: profile }),
      'POST /api/profil': () => ({
        body: { ...profile, displayNameRaw: 'Neo', user: { ...ADMIN, displayName: 'Neo' } },
      }),
    });
    const { wrapper, session } = await mountApp('/profil', bootstrapOf({ user: ADMIN }));
    await settle();
    await wrapper.get('[data-test="profile-display-name"] input').setValue('Neo');
    await wrapper.get('[data-test="profile-current-password"] input').setValue('old-password');
    await wrapper.get('[data-test="profile-new-password"] input').setValue('new-password');
    await wrapper.get('[data-test="profile-confirm-password"] input').setValue('new-password');
    await wrapper.get('form').trigger('submit');
    await settle();
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({
      displayName: 'Neo',
      currentPassword: 'old-password',
      newPassword: 'new-password',
      confirmPassword: 'new-password',
    });
    expect(session.user?.displayName).toBe('Neo');
    expect(
      (wrapper.get('[data-test="profile-current-password"] input').element as HTMLInputElement)
        .value,
    ).toBe('');
  });

  it('compte Plex : pas de changement de mot de passe', async () => {
    fakeFetch({ 'GET /api/profil': () => ({ body: { ...profile, plexAccount: true } }) });
    const { wrapper } = await mountApp('/profil', bootstrapOf({ user: ADMIN }));
    await settle();
    expect(wrapper.get('[data-test="profile-password-plex"]').text()).toBe(
      t('profile.password.plex'),
    );
    expect(wrapper.find('[data-test="profile-current-password"]').exists()).toBe(false);
  });

  it('affiche l’erreur du mot de passe actuel', async () => {
    fakeFetch({
      'GET /api/profil': () => ({ body: profile }),
      'POST /api/profil': () => ({
        status: 400,
        body: {
          code: 'VALIDATION',
          details: [{ path: 'currentPassword', message: 'flash.password.current_wrong' }],
        },
      }),
    });
    const { wrapper } = await mountApp('/profil', bootstrapOf({ user: ADMIN }));
    await settle();
    await wrapper.get('form').trigger('submit');
    await settle();
    expect(wrapper.get('[data-test="profile-errors"]').text()).toContain(
      t('flash.password.current_wrong'),
    );
  });

  it('préférences d’affichage : lignes des services configurés, enregistrées pour le compte', async () => {
    const saved = {
      moviesView: 'table',
      seriesView: 'auto',
      chaptarrView: 'auto',
      bookorbitView: 'auto',
      audiobookshelfView: 'auto',
      audibleView: 'wall',
      torrentsView: 'compact',
      torrentsFilter: 'downloading',
      downloadsSort: 'added',
      refreshRate: 'fast',
      dock: ['home', 'films', 'series', 'calendar'],
      upcomingScope: 'all',
      sidebar: { sectionOrder: [], hiddenSections: [], itemOrder: [], hiddenItems: [] },
    };
    const { calls } = fakeFetch({
      'GET /api/profil': () => ({ body: profile }),
      'POST /api/profil/preferences': () => ({ body: saved }),
    });
    const services = {
      states: {
        radarr: { configured: true, disabled: false },
        qbittorrent: { configured: true, disabled: false },
        audible: { configured: true, disabled: false },
      },
      instances: { radarr: [], sonarr: [] },
      sidebar: {},
    };
    const { wrapper, session } = await mountApp('/profil', bootstrapOf({ user: ADMIN, services }));
    await settle();
    const card = wrapper.get('[data-test="profile-preferences"]');
    expect(card.find('[data-test="pref-movies-view"]').exists()).toBe(true);
    expect(card.find('[data-test="pref-series-view"]').exists()).toBe(false);
    // Livres (#558) : seulement les services configurés.
    expect(card.find('[data-test="pref-audible-view"]').exists()).toBe(true);
    expect(card.find('[data-test="pref-chaptarr-view"]').exists()).toBe(false);
    expect(card.find('[data-test="pref-bookorbit-view"]').exists()).toBe(false);
    // Lignes de réglage : la liste porte le `data-test` de sa ligne (libellé dans la ligne).
    const select = (test: string) =>
      wrapper
        .findAllComponents(VSelect)
        .find((component) => component.attributes('data-test') === test);
    select('pref-movies-view')?.vm.$emit('update:modelValue', 'table');
    expect(select('pref-audible-view')?.props('items')).toHaveLength(5);
    select('pref-audible-view')?.vm.$emit('update:modelValue', 'wall');
    select('pref-torrents-view')?.vm.$emit('update:modelValue', 'compact');
    select('pref-torrents-filter')?.vm.$emit('update:modelValue', 'downloading');
    select('pref-downloads-sort')?.vm.$emit('update:modelValue', 'added');
    // Rafraîchissement (lot 25) : toujours proposé, appliqué au flux temps réel.
    expect(card.find('[data-test="pref-refresh-rate"]').exists()).toBe(true);
    select('pref-refresh-rate')?.vm.$emit('update:modelValue', 'fast');
    await settle();
    await card.get('form').trigger('submit');
    await settle();
    expect(calls.find((c) => c.url === '/api/profil/preferences')?.body).toEqual(saved);
    expect(session.userPreferences).toEqual(saved);
    expect(live.state.rate).toBe('fast');
    session.setUserPreferences({ ...session.userPreferences, refreshRate: 'normal' });
    await settle();
    expect(live.state.rate).toBe('normal');
  });

  it('calcule l’ancienneté et contrôle l’avatar avant l’envoi', () => {
    const now = Date.parse('2026-11-18T12:00:00Z');
    expect(membershipOf('2026-11-18T08:00:00Z', now)).toEqual({
      key: 'profile.stats.today',
      count: 0,
    });
    expect(membershipOf('2026-11-08T12:00:00Z', now)).toEqual({
      key: 'profile.stats.days_short',
      count: 10,
    });
    expect(membershipOf('2026-07-01T12:00:00Z', now)).toEqual({
      key: 'profile.stats.months_short',
      count: 5,
    });
    expect(membershipOf('2024-11-01T12:00:00Z', now)).toEqual({
      key: 'profile.stats.years_short',
      count: 2,
    });
    const types = ['image/png'];
    expect(avatarProblem({ size: 10, type: 'image/png' }, 100, types)).toBeNull();
    expect(avatarProblem({ size: 200, type: 'image/png' }, 100, types)).toBe(
      'flash.profile.avatar_too_big',
    );
    expect(avatarProblem({ size: 10, type: 'image/bmp' }, 100, types)).toBe(
      'flash.profile.avatar_invalid_mime',
    );
  });
});

describe('accent unique', () => {
  it('les couleurs `service` reprennent l’accent du thème, sans teinte par service', async () => {
    fakeFetch({});
    await mountApp('/', bootstrapOf({ user: ADMIN }));
    await settle();
    const css = [...document.querySelectorAll('style')].map((s) => s.textContent).join('');
    // Indigo #7c97ff (variante sombre).
    expect(css).toMatch(/--v-theme-primary:\s*124,\s*151,\s*255/);
    expect(css).toMatch(/--v-theme-service:\s*124,\s*151,\s*255/);
  });
});

describe('raccourci du rail', () => {
  const key = (init: KeyboardEventInit, target?: HTMLElement) => {
    const event = new KeyboardEvent('keydown', { key: '[', ...init });
    if (target) Object.defineProperty(event, 'target', { value: target });
    return event;
  };

  it('touche `[` seule, hors champ de saisie et hors dialogue', () => {
    expect(isSidebarRailShortcut(key({}))).toBe(true);
    expect(isSidebarRailShortcut(key({}, document.createElement('button')))).toBe(true);
    expect(isSidebarRailShortcut(key({ key: ']' }))).toBe(false);
    expect(isSidebarRailShortcut(key({ ctrlKey: true }))).toBe(false);
    expect(isSidebarRailShortcut(key({}, document.createElement('input')))).toBe(false);
    const overlay = document.createElement('div');
    overlay.className = 'v-overlay__content';
    const inside = document.createElement('button');
    overlay.append(inside);
    expect(isSidebarRailShortcut(key({}, inside))).toBe(false);
  });

  it('valeur inconnue ou stockage absent : barre dépliée', () => {
    localStorage.setItem(SIDEBAR_RAIL_STORAGE_KEY, 'other');
    expect(readSidebarRail()).toBe(false);
    expect(readSidebarRail(null)).toBe(false);
    localStorage.setItem(SIDEBAR_RAIL_STORAGE_KEY, 'rail');
    expect(readSidebarRail()).toBe(true);
  });
});
