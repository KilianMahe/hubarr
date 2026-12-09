// SPDX-License-Identifier: AGPL-3.0-or-later
// Pages de l'accueil (lot 11, refonte §3) : Découverte, Explorateur et
// Watchlist reliés par des onglets ; tableau de bord et calendrier dans la
// navigation (barre latérale, dock mobile) ; URL et page d'accueil inchangées.
import type { BootstrapServices } from '@hubarr/shared';
import { defaultDisplayValues } from '@hubarr/shared';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { useRoute } from 'vue-router';
import { DISCOVER_TABS, visibleBottomNav } from '../src/app/home-tabs';
import { bottomNavActive } from '../src/app/navigation';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { RADARR_BOTTOM_NAV } from '../src/features/movies/radarr-pages';
import {
  ADMIN,
  bootstrapOf,
  fakeFetch,
  mountApp,
  setViewportWidth,
  settle,
  WIDE_DESKTOP_WIDTH,
} from './helpers';

const desktopWidth = window.innerWidth;
const t = (key: string) => i18n.global.t(key);

beforeAll(async () => {
  await setLocale('en');
});
afterEach(() => {
  setViewportWidth(desktopWidth);
  vi.unstubAllGlobals();
  localStorage.clear();
  document.body.innerHTML = '';
});

function servicesOf(overrides: Partial<BootstrapServices> = {}): BootstrapServices {
  return {
    states: {
      tmdb: { configured: true, disabled: false },
      radarr: { configured: true, disabled: false },
    },
    instances: {
      radarr: [{ slug: 'films', name: 'Films', enabled: true, isDefault: true }],
      sonarr: [],
    },
    sidebar: {},
    ...overrides,
  };
}

type Route = ReturnType<typeof useRoute>;
const routeNamed = (name: string) => ({ name }) as unknown as Route;
const names = (services: BootstrapServices, isAdmin = true) =>
  visibleBottomNav(DISCOVER_TABS, { services, isAdmin, can: () => true }).map(
    (item) => item.to.name,
  );

describe('onglets de Découvrir', () => {
  it('seulement avec TMDB configuré et visible', () => {
    expect(names(servicesOf())).toEqual([
      'tmdb',
      'tmdb-explorer',
      'tmdb-collections',
      'tmdb-watchlist',
    ]);
    const noTmdb = servicesOf();
    noTmdb.states.tmdb = { configured: false, disabled: false };
    expect(names(noTmdb)).toEqual([]);
    expect(names(servicesOf({ sidebar: { tmdb: false } }))).toEqual([]);
  });

  it('laisse intactes les barres sans condition (services)', () => {
    expect(
      visibleBottomNav(RADARR_BOTTOM_NAV, {
        services: servicesOf({ states: {} }),
        isAdmin: true,
        can: () => true,
      }),
    ).toHaveLength(RADARR_BOTTOM_NAV.length);
  });

  it('explorateur et watchlist ont chacun leur onglet', () => {
    const active = (name: string) =>
      DISCOVER_TABS.filter((item) => bottomNavActive(item, routeNamed(name))).map(
        (item) => item.to.name,
      );
    expect(active('tmdb')).toEqual(['tmdb']);
    expect(active('tmdb-explorer')).toEqual(['tmdb-explorer']);
    expect(active('tmdb-watchlist')).toEqual(['tmdb-watchlist']);
    expect(active('tmdb-collections')).toEqual(['tmdb-collections']);
    expect(active('tmdb-section')).toEqual(['tmdb']);
    expect(active('calendar')).toEqual([]);
  });
});

describe('shell', () => {
  it('grand écran : une entrée par page dans la barre latérale, onglets de Découvrir seuls', async () => {
    setViewportWidth(WIDE_DESKTOP_WIDTH);
    fakeFetch({});
    const { wrapper, router } = await mountApp(
      '/calendrier',
      bootstrapOf({ user: ADMIN, services: servicesOf() }),
    );
    await settle();
    expect(wrapper.find('[data-test="home-tabs"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="service-bottom-nav"]').exists()).toBe(false);
    const calendar = wrapper.get('[data-drawer-item="calendar"]');
    expect(calendar.text()).toBe('Calendar');
    expect(calendar.classes()).toContain('v-list-item--active');
    expect(calendar.attributes('aria-current')).toBe('page');
    expect(wrapper.get('[data-drawer-item="sidebar.nav.home"]').classes()).not.toContain(
      'v-list-item--active',
    );

    await router.push('/decouverte/watchlist');
    await settle();
    const tabs = wrapper.get('[data-test="home-tabs"]');
    expect(tabs.findAll('.v-tab').map((tab) => tab.text())).toEqual([
      'Discover',
      'Explorer',
      'Collections',
      'Watchlist',
    ]);
    expect(wrapper.get('[data-test="home-tab-watchlist"]').classes()).toContain('v-tab--selected');
    expect(wrapper.get('[data-test="home-tab-discover"]').classes()).not.toContain(
      'v-tab--selected',
    );
    // Découvrir reste active sur ses onglets.
    expect(wrapper.get('[data-drawer-item="tmdb"]').classes()).toContain('v-list-item--active');

    await router.push('/tableau-de-bord');
    await settle();
    expect(wrapper.get('[data-drawer-item="sidebar.nav.home"]').classes()).toContain(
      'v-list-item--active',
    );

    await router.push('/profil');
    await settle();
    expect(wrapper.find('[data-test="home-tabs"]').exists()).toBe(false);
    expect(wrapper.get('[data-drawer-item="sidebar.nav.home"]').classes()).not.toContain(
      'v-list-item--active',
    );
  });

  it('mobile : barre du bas globale, onglets de Découvrir sous le titre', async () => {
    setViewportWidth(412);
    fakeFetch({});
    const { wrapper, router } = await mountApp(
      '/tableau-de-bord',
      bootstrapOf({ user: ADMIN, services: servicesOf() }),
    );
    await settle();
    const bar = wrapper.get('[data-test="mobile-nav"]');
    expect(bar.findAll('a').map((item) => item.attributes('data-test'))).toEqual([
      'mobile-nav-home',
      'mobile-nav-films',
      'mobile-nav-calendar',
      'mobile-nav-more',
    ]);
    expect(bar.get('[data-test="mobile-nav-home"]').attributes('aria-current')).toBe('page');
    // Seule l'entrée active porte son libellé ; les autres sont nommées par `aria-label`.
    expect(bar.findAll('.hb-dock__label').map((label) => label.text())).toEqual([
      t('sidebar.nav.home'),
    ]);
    expect(bar.get('[data-test="mobile-nav-films"]').attributes('aria-label')).toBe(
      t('sidebar.nav.films'),
    );
    expect(wrapper.find('[data-test="route-tabs"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="nav-drawer"]').exists()).toBe(false);

    await router.push('/decouverte/explorer');
    await settle();
    const tabs = wrapper.get('[data-test="route-tabs"]');
    expect(tabs.findAll('a').map((tab) => tab.attributes('data-test'))).toEqual([
      'home-tab-discover',
      'home-tab-explorer',
      'home-tab-collections',
      'home-tab-watchlist',
    ]);
    expect(tabs.get('[data-test="home-tab-explorer"]').attributes('aria-current')).toBe('page');
    expect(wrapper.get('[data-test="mobile-nav-more"]').attributes('aria-current')).toBe('page');
    expect(wrapper.find('[data-test="page-back"]').exists()).toBe(true);

    // Calendrier : entrée de la barre du bas (plus dans Plus) ; Téléchargements dans Plus.
    await router.push('/calendrier');
    await settle();
    expect(wrapper.get('[data-test="mobile-nav-calendar"]').attributes('aria-current')).toBe(
      'page',
    );
    await router.push('/plus');
    await settle();
    const more = wrapper.get('[data-test="more-view"]');
    expect(more.find('[data-drawer-item="calendar"]').exists()).toBe(false);
  });

  it('la page d’accueil choisie (`/`) reste servie', async () => {
    fakeFetch({});
    const { router } = await mountApp(
      '/',
      bootstrapOf({
        user: ADMIN,
        services: servicesOf(),
        preferences: { ...defaultDisplayValues(), display_home_page: 'discovery' },
      }),
    );
    await settle();
    expect(router.currentRoute.value.name).toBe('tmdb');
  });
});
