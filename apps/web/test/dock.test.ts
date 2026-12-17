// SPDX-License-Identifier: AGPL-3.0-or-later
// Dock mobile personnalisable (refonte Cinéma, lot 4B) : entrées proposables
// (celles du menu), dock construit depuis la préférence du compte, entrée
// active, entrée indisponible sautée, fenêtre de choix du profil.
import {
  DEFAULT_USER_PREFERENCES,
  type BootstrapServices,
  type DockEntry,
  type ProfileResponse,
  type UserPreferences,
} from '@hubarr/shared';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { RouteLocationNormalizedLoaded } from 'vue-router';
import {
  dockCandidates,
  mobileNavActive,
  mobileNavItems,
  resetLastInstances,
} from '../src/app/mobile-nav';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, setViewportWidth, settle } from './helpers';

const t = (key: string, values: Record<string, unknown> = {}) => i18n.global.t(key, values);
const USER = { ...ADMIN, id: 2, role: 'user' as const, displayName: 'Alex' };
const desktopWidth = window.innerWidth;

const on = { configured: true, disabled: false };
const instance = (slug: string, name: string, isDefault = true) => ({
  slug,
  name,
  enabled: true,
  isDefault,
});

function services(): BootstrapServices {
  return {
    states: {
      tmdb: on,
      radarr: on,
      sonarr: on,
      qbittorrent: on,
      prowlarr: on,
      tautulli: on,
      seerr: on,
    },
    instances: {
      radarr: [instance('films-4k', 'Films 4K', false), instance('radarr', 'Radarr')],
      sonarr: [instance('sonarr', 'Sonarr')],
    },
    sidebar: {},
  };
}

/** Page fictive : nom et service de la route. */
function routeOf(name: string, service?: string, meta: Record<string, unknown> = {}) {
  return {
    name,
    meta,
    params: {},
    matched: [{ meta: service === undefined ? {} : { service } }],
  } as unknown as RouteLocationNormalizedLoaded;
}

beforeAll(async () => {
  await setLocale('fr');
});
beforeEach(() => {
  resetLastInstances();
});
afterEach(() => {
  setViewportWidth(desktopWidth);
  localStorage.clear();
});

describe('entrées du dock', () => {
  it('proposables : celles du menu, dans son ordre ; Maintenance et Services pour les admins', () => {
    expect([...dockCandidates(services(), { admin: false }).keys()]).toEqual([
      'home',
      'discover',
      'calendar',
      'weekly-digest',
      'requests',
      'films',
      'series',
      'downloads',
      'indexers',
      'activity',
    ]);
    const admin = [...dockCandidates(services(), { admin: true }).keys()];
    expect(admin).toContain('maintenance');
    expect(admin).toContain('services');
  });

  it('dock par défaut : Accueil, Films, Séries, Calendrier, puis Plus', () => {
    const items = mobileNavItems(services(), DEFAULT_USER_PREFERENCES.dock);
    expect(items.map((item) => item.key)).toEqual(['home', 'films', 'series', 'calendar', 'more']);
    // Films : instance par défaut, puis la dernière consultée.
    expect(items[1]?.to).toEqual({ name: 'radarr', params: { slug: 'radarr' } });
  });

  it('suit l’ordre choisi et saute une entrée indisponible sans la retirer', () => {
    const dock: DockEntry[] = ['downloads', 'truenas', 'activity', 'home'];
    const items = mobileNavItems(services(), dock);
    expect(items.map((item) => item.key)).toEqual(['downloads', 'activity', 'home', 'more']);
    expect(items[0]?.to).toEqual({ name: 'downloads' });
    // Activité avec une seule source : lien direct vers elle.
    expect(items[1]?.labelKey).toBe('sidebar.nav.activity');
    // Masqué du menu : sauté aussi.
    const hidden = { ...services(), sidebar: { qbittorrent: false } };
    expect(mobileNavItems(hidden, dock).map((item) => item.key)).toEqual([
      'activity',
      'home',
      'more',
    ]);
    // Dock vide : Plus seul.
    expect(mobileNavItems(services(), []).map((item) => item.key)).toEqual(['more']);
  });

  it('entrée active : page, pages filles et service de l’entrée ; Plus sinon', () => {
    const items = mobileNavItems(services(), ['downloads', 'requests', 'films', 'home']);
    const active = (route: RouteLocationNormalizedLoaded) => mobileNavActive(route, items);
    expect(active(routeOf('dashboard'))).toBe('home');
    expect(active(routeOf('qbittorrent', 'qbittorrent'))).toBe('downloads');
    expect(active(routeOf('seerr-users', 'seerr'))).toBe('requests');
    expect(active(routeOf('radarr-movie', 'radarr'))).toBe('films');
    // Paramètres d'un service : jamais l'entrée du service.
    expect(active(routeOf('seerr-settings', 'seerr', { serviceSettings: true }))).toBe('more');
    // Calendrier non épinglé : page de second niveau.
    expect(active(routeOf('calendar'))).toBe('more');
  });
});

describe('fenêtre de choix du dock', () => {
  const profile: ProfileResponse = {
    user: USER,
    displayNameRaw: 'Alex',
    createdAt: '2026-01-01T00:00:00.000Z',
    lastLoginAt: null,
    plexAccount: false,
    watchlist: { count: 0, recent: [] },
  };

  it('profil : résumé, épingler, réordonner au clavier, enregistrer pour le compte, focus rendu', async () => {
    setViewportWidth(412);
    let saved: UserPreferences | null = null;
    const { calls } = fakeFetch({
      'GET /api/profil': () => ({ body: profile }),
      'POST /api/profil/preferences': (call) => {
        saved = call.body as UserPreferences;
        return { body: saved };
      },
    });
    const { wrapper, session } = await mountApp(
      '/profil',
      bootstrapOf({ user: USER, services: services() }),
    );
    await settle();
    const setting = wrapper.get('[data-test="dock-setting"]');
    expect(setting.get('[data-test="dock-summary"]').text()).toBe(
      'Accueil · Films · Séries · Calendrier · Plus',
    );
    const edit = setting.get<HTMLElement>('[data-test="dock-edit"]');
    edit.element.focus();
    await edit.trigger('click');
    await settle();
    const dialog = () => document.querySelector<HTMLElement>('[data-test="dock-dialog"]');
    expect(dialog()).not.toBeNull();
    const click = async (selector: string) => {
      dialog()?.querySelector<HTMLElement>(selector)?.click();
      await settle();
    };
    // Plein : impossible d'épingler.
    expect(dialog()?.querySelector('[data-test="dock-full"]')).not.toBeNull();
    // Retire Séries, épingle Téléchargements, la remonte en tête.
    await click('[data-dock-pinned="series"] [data-test="dock-unpin"]');
    await click('[data-dock-available="downloads"] [data-test="dock-pin"]');
    for (let i = 0; i < 3; i++)
      await click('[data-dock-pinned="downloads"] [data-test="dock-move-up"]');
    expect(
      [...(dialog()?.querySelectorAll('[data-dock-pinned]') ?? [])].map((row) =>
        row.getAttribute('data-dock-pinned'),
      ),
    ).toEqual(['downloads', 'home', 'films', 'calendar', 'more']);
    // Enregistrer au clavier : le focus est dans la fenêtre.
    dialog()?.querySelector<HTMLElement>('[data-test="dock-save"]')?.focus();
    await click('[data-test="dock-save"]');
    expect(calls.some((call) => call.url === '/api/profil/preferences')).toBe(true);
    expect(saved).toEqual({
      ...DEFAULT_USER_PREFERENCES,
      dock: ['downloads', 'home', 'films', 'calendar'],
    });
    expect(session.userPreferences.dock).toEqual(['downloads', 'home', 'films', 'calendar']);
    // Fenêtre fermée : le focus revient au bouton d'ouverture (#560).
    expect(document.activeElement).toBe(edit.element);
    // Le dock suit.
    const dock = wrapper.get('[data-test="mobile-nav"]');
    expect(dock.findAll('a').map((item) => item.attributes('data-test'))).toEqual([
      'mobile-nav-downloads',
      'mobile-nav-home',
      'mobile-nav-films',
      'mobile-nav-calendar',
      'mobile-nav-more',
    ]);
    expect(dock.get('[data-test="mobile-nav-downloads"]').attributes('aria-label')).toBe(
      t('sidebar.nav.downloads'),
    );
  });

  it('entrée épinglée indisponible : signalée, gardée tant qu’on ne la retire pas', async () => {
    fakeFetch({ 'GET /api/profil': () => ({ body: profile }) });
    const { wrapper } = await mountApp(
      '/profil',
      bootstrapOf({
        user: USER,
        services: services(),
        userPreferences: { ...DEFAULT_USER_PREFERENCES, dock: ['truenas', 'home'] },
      }),
    );
    await settle();
    expect(wrapper.get('[data-test="dock-summary"]').text()).toBe('Accueil · Plus');
    await wrapper.get('[data-test="dock-edit"]').trigger('click');
    await settle();
    const row = document.querySelector('[data-dock-pinned="truenas"]');
    expect(row?.querySelector('[data-test="dock-unusable"]')?.textContent).toBe(
      t('profile.dock.unusable'),
    );
  });
});
