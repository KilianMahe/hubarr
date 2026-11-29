// SPDX-License-Identifier: AGPL-3.0-or-later
// Habillage mobile des vues de service (P5b.4) : barre
// basse avec libellés et FAB central, barre du haut « pilule » (recherche ou
// compteurs), appui long → barre contextuelle de la sélection, onglet
// « Serveur », speed-dial, snackbar en haut.

import type { MovieLibraryItem, MovieLibraryResponse } from '@hubarr/shared';
import {
  DEFAULT_MOVIE_LIBRARY_QUERY,
  DEFAULT_USER_PREFERENCES,
  type UserPreferences,
} from '@hubarr/shared';
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, withDirectives } from 'vue';
import type { useRoute } from 'vue-router';
import { bottomNavActive, bottomNavMenuActive } from '../src/app/navigation';
import { LONG_PRESS_MS, vLongPress } from '../src/app/long-press';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { RADARR_BOTTOM_NAV } from '../src/features/movies/radarr-pages';
import { SEERR_BOTTOM_NAV } from '../src/features/seerr/seerr-nav';
import { SONARR_BOTTOM_NAV } from '../src/features/series/sonarr-pages';
import { serviceSettingsBottomNav } from '../src/app/service-admin';
import { SETTINGS_BOTTOM_NAV } from '../src/features/settings/sections';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, setViewportWidth, settle } from './helpers';

const t = (key: string, values: Record<string, unknown> = {}) => i18n.global.t(key, values);
const mounted: VueWrapper[] = [];
const desktopWidth = window.innerWidth;

beforeAll(async () => {
  await setLocale('fr');
});
beforeEach(() => {
  setViewportWidth(412);
});
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  setViewportWidth(desktopWidth);
  vi.useRealTimers();
  localStorage.clear();
});

type Route = ReturnType<typeof useRoute>;
const routeNamed = (name: string) => ({ name }) as unknown as Route;

describe('onglets actifs de la barre basse', () => {
  it('Radarr : la fiche relève de la bibliothèque, l’administration du « Serveur »', () => {
    const active = (name: string) =>
      RADARR_BOTTOM_NAV.filter((item) => bottomNavActive(item, routeNamed(name))).map(
        (item) => item.labelKey,
      );
    // File d'attente à la place de l'historique (P5c.6, D143).
    expect(RADARR_BOTTOM_NAV.map((item) => item.to.name)).toEqual([
      'radarr',
      'radarr-missing',
      'radarr-queue',
      'radarr-server',
    ]);
    expect(active('radarr')).toEqual(['media.nav.films']);
    expect(active('radarr-movie')).toEqual(['media.nav.films']);
    expect(active('radarr-queue')).toEqual(['media.queue_page.title']);
    expect(active('radarr-history')).toEqual(['server.tab']);
    expect(active('radarr-blocklist')).toEqual(['server.tab']);
    expect(active('radarr-exclusions')).toEqual(['server.tab']);
  });

  it('Sonarr : séries, prochains épisodes, file d’attente et « Serveur » (D143)', () => {
    const active = (name: string) =>
      SONARR_BOTTOM_NAV.filter((item) => bottomNavActive(item, routeNamed(name))).map(
        (item) => item.to.name,
      );
    expect(SONARR_BOTTOM_NAV.map((item) => item.to.name)).toEqual([
      'sonarr',
      'sonarr-upcoming',
      'sonarr-queue',
      'sonarr-server',
    ]);
    expect(active('sonarr-series')).toEqual(['sonarr']);
    expect(active('sonarr-missing')).toEqual(['sonarr-server']);
    expect(active('sonarr-history')).toEqual(['sonarr-server']);
  });

  it('Seerr : plus d’onglet « Serveur » (D140), la fiche utilisateur relève des utilisateurs', () => {
    const active = (name: string) =>
      SEERR_BOTTOM_NAV.filter((item) => bottomNavActive(item, routeNamed(name))).map(
        (item) => item.to.name,
      );
    expect(SEERR_BOTTOM_NAV.map((item) => item.to.name)).toEqual(['seerr', 'seerr-users']);
    expect(active('seerr-settings-logs')).toEqual([]);
    expect(active('seerr-user')).toEqual(['seerr-users']);
  });
});

describe('barre basse des paramètres (lot 3)', () => {
  const at = (name: string, hash = '') => ({ name, hash }) as unknown as Route;
  const activeIn = (items: typeof SETTINGS_BOTTOM_NAV, route: Route) =>
    items.filter((item) => bottomNavActive(item, route)).map((item) => item.labelKey);

  it('page Paramètres : quatre onglets, sections regroupées, « Services » sans fragment', () => {
    expect(SETTINGS_BOTTOM_NAV.map((item) => item.testId)).toEqual([
      'tab-services',
      'tab-users',
      'tab-group-interface',
      'tab-group-system',
    ]);
    expect(
      SETTINGS_BOTTOM_NAV.map((item) => item.menu?.map((entry) => entry.testId) ?? []),
    ).toEqual([
      [],
      [],
      ['tab-display', 'tab-languages'],
      ['tab-tasks', 'tab-backup', 'tab-logs', 'tab-about'],
    ]);
    expect(activeIn(SETTINGS_BOTTOM_NAV, at('settings'))).toEqual(['admin.nav.services']);
    expect(activeIn(SETTINGS_BOTTOM_NAV, at('settings', '#section-users'))).toEqual([
      'admin.nav.users',
    ]);
    expect(activeIn(SETTINGS_BOTTOM_NAV, at('settings', '#section-languages'))).toEqual([
      'admin.nav.group_interface',
    ]);
    expect(activeIn(SETTINGS_BOTTOM_NAV, at('settings', '#section-tasks'))).toEqual([
      'admin.nav.group_system',
    ]);
    expect(activeIn(SETTINGS_BOTTOM_NAV, at('dashboard'))).toEqual([]);
  });

  it('page Paramètres : seule l’entrée de la section ouverte est active dans son menu', () => {
    const system = SETTINGS_BOTTOM_NAV.find((item) => item.testId === 'tab-group-system');
    const route = at('settings', '#section-backup');
    expect(
      system?.menu?.filter((entry) => bottomNavMenuActive(entry, route)).map((e) => e.testId),
    ).toEqual(['tab-backup']);
  });

  it('paramètres d’un service : un onglet par groupe, actif sur chacune de ses pages', () => {
    const items = serviceSettingsBottomNav('radarr', 'radarr');
    expect(items.map((item) => item.labelKey)).toEqual([
      'media.group.profiles',
      'media.group.integrations',
      'media.group.general',
      'media.group.system',
    ]);
    expect(items.every((item) => item.testId === 'admin-group')).toBe(true);
    // État du système en tête du groupe système.
    expect(items[3]?.menu?.[0]?.id).toBe('radarr-system');
    expect(activeIn(items, at('radarr-tags'))).toEqual(['media.group.general']);
    expect(activeIn(items, at('radarr-system'))).toEqual(['media.group.system']);
    expect(serviceSettingsBottomNav('seerr').map((item) => item.labelKey)).toEqual([
      'jellyseerr.nav.settings',
      'server.group.system',
    ]);
  });
});

describe('appui long', () => {
  function touch(el: Element, type: string, x = 10, y = 10): void {
    const event = new Event(type, { bubbles: true });
    Object.defineProperty(event, 'touches', {
      value: type === 'touchend' ? [] : [{ clientX: x, clientY: y }],
    });
    el.dispatchEvent(event);
  }
  function mountPressable() {
    const onPress = vi.fn();
    const onClick = vi.fn();
    const wrapper = mount(
      defineComponent({
        setup: () => () =>
          withDirectives(h('div', { onClick, 'data-test': 'target' }, 'x'), [
            [vLongPress, onPress],
          ]),
      }),
      { attachTo: document.body },
    );
    mounted.push(wrapper);
    return { el: wrapper.get('[data-test="target"]').element, onPress, onClick };
  }

  it('déclenche après le délai et absorbe le clic qui suit', () => {
    vi.useFakeTimers();
    const { el, onPress, onClick } = mountPressable();
    touch(el, 'touchstart');
    vi.advanceTimersByTime(LONG_PRESS_MS - 1);
    expect(onPress).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onPress).toHaveBeenCalledOnce();
    touch(el, 'touchend');
    (el as HTMLElement).click();
    expect(onClick).not.toHaveBeenCalled();
    // Le clic suivant passe normalement.
    (el as HTMLElement).click();
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('un déplacement (défilement) ou un relâchement précoce annule l’appui', () => {
    vi.useFakeTimers();
    const { el, onPress } = mountPressable();
    touch(el, 'touchstart');
    touch(el, 'touchmove', 10, 40);
    vi.advanceTimersByTime(LONG_PRESS_MS);
    touch(el, 'touchstart');
    vi.advanceTimersByTime(100);
    touch(el, 'touchend');
    vi.advanceTimersByTime(LONG_PRESS_MS);
    expect(onPress).not.toHaveBeenCalled();
  });
});

// ── Vues montées en largeur mobile ──────────────────────────────────────────

const RADARR_SERVICES = {
  states: { radarr: { configured: true, disabled: false } },
  instances: {
    radarr: [{ slug: 'radarr', name: 'Radarr', enabled: true, isDefault: true }],
    sonarr: [],
  },
  sidebar: {},
};

function movie(id: number, title: string): MovieLibraryItem {
  return {
    id,
    tmdbId: id,
    imdbId: null,
    title,
    sortTitle: title.toLowerCase(),
    year: 2020,
    overview: null,
    poster: null,
    status: 'released',
    hasFile: false,
    monitored: true,
    quality: null,
    qualityProfileId: 1,
    minimumAvailability: 'released',
    tags: [],
    added: null,
    sizeOnDisk: 0,
    sizeGb: null,
    genres: [],
    runtime: null,
  };
}

const LIBRARY = {
  items: [movie(1, 'The Matrix'), movie(2, 'Inception')],
  total: 2,
  libraryTotal: 2,
  page: 1,
  perPage: 200,
  totalPages: 1,
  unlimited: false,
  facets: { genres: [], qualities: [], languages: [] },
  stats: { total: 2, downloaded: 1, waiting: 1, totalGb: 12.5 },
  query: { ...DEFAULT_MOVIE_LIBRARY_QUERY },
} satisfies MovieLibraryResponse;

async function mountRadarr(
  path: string,
  routes: Parameters<typeof fakeFetch>[0] = {},
  prefs: Partial<UserPreferences> = {},
  user: typeof ADMIN = ADMIN,
) {
  const fetch = fakeFetch({
    'GET /api/health/services': () => ({
      body: {
        services: { radarr: true },
        instances: { radarr: [{ slug: 'radarr', name: 'Radarr', state: true }], sonarr: [] },
        ok: 1,
        total: 1,
        timestamp: '2026-11-18T12:00:00Z',
      },
    }),
    'GET /api/medias/radarr/films': () => ({ body: LIBRARY }),
    'GET /api/medias/radarr/films/warnings': () => ({ body: { warnings: [], indexerCount: 1 } }),
    ...routes,
  });
  const app = await mountApp(
    path,
    bootstrapOf({
      user,
      services: RADARR_SERVICES,
      userPreferences: { ...DEFAULT_USER_PREFERENCES, ...prefs },
    }),
  );
  mounted.push(app.wrapper);
  await settle();
  return { ...app, fetch };
}

const $ = (selector: string) => document.querySelector<HTMLElement>(selector);

describe('bibliothèque de films sur mobile', () => {
  it('onglets du service sous le titre, barre du bas globale, FAB flottant, recherche de la page', async () => {
    const { router } = await mountRadarr('/medias/radarr/films');
    const tabs = $('[data-test="route-tabs"]');
    expect(tabs).not.toBeNull();
    const labels = [...(tabs?.querySelectorAll('.route-tabs__tab') ?? [])].map((tab) =>
      tab.textContent.trim(),
    );
    expect(labels).toEqual([
      t('media.nav.films'),
      t('media.item.missing'),
      t('media.queue_page.title'),
      t('server.tab'),
    ]);
    expect(
      tabs?.querySelector(`[data-test="bottom-nav-media.nav.films"]`)?.getAttribute('aria-current'),
    ).toBe('page');
    // Barre du bas globale : Films active ; le FAB flotte au-dessus.
    expect($('[data-test="mobile-nav-films"]')?.classList).toContain('v-btn--active');
    expect($('.service-fab--above-nav [data-test="movies-add"]')).not.toBeNull();
    // Titre de la page dans l'en-tête, plus de barre du haut.
    expect($('[data-test="page-title"]')?.textContent.trim()).toBe(t('sidebar.nav.films'));
    expect($('[data-test="topbar-title"]')).toBeNull();

    // Recherche de la page sous le titre.
    expect($('[data-test="movies-search"]')).toBeNull();
    const input = $('[data-test="page-search"] input') as HTMLInputElement;
    expect(input.placeholder).toBe(t('media.films.filters.search_placeholder'));
    input.value = 'matrix';
    input.dispatchEvent(new Event('input'));
    await new Promise((resolve) => setTimeout(resolve, 350));
    await settle();
    expect(router.currentRoute.value.query.q).toBe('matrix');
  });

  it('le FAB ouvre l’ajout, depuis la bibliothèque comme depuis une autre page', async () => {
    const { router } = await mountRadarr('/medias/radarr/films/historique', {
      'GET /api/medias/radarr/films/historique': () => ({
        body: { items: [], page: 1, totalPages: 1, total: 0, eventType: '' },
      }),
    });
    $('[data-test="movies-add"]')?.click();
    await settle();
    expect(router.currentRoute.value.name).toBe('radarr');
    // Le paramètre `?action=add` est consommé.
    expect(router.currentRoute.value.query.action).toBeUndefined();
    expect($('[data-test="add-movie"]')).not.toBeNull();
  });

  it('appui long : sélection, barre contextuelle en haut, barre basse masquée', async () => {
    await mountRadarr('/medias/radarr/films', undefined, { moviesView: 'extended' });
    const row = $('[data-test="movies-content"] .movie-row');
    expect(row).not.toBeNull();
    const start = new Event('touchstart', { bubbles: true });
    // Le geste du tiroir (écouté sur la fenêtre) lit aussi `changedTouches`.
    const touches = [{ clientX: 5, clientY: 5 }];
    Object.defineProperty(start, 'touches', { value: touches });
    Object.defineProperty(start, 'changedTouches', { value: touches });
    row?.dispatchEvent(start);
    await new Promise((resolve) => setTimeout(resolve, LONG_PRESS_MS + 50));
    await settle();
    expect($('[data-test="selection-bar-count"]')?.textContent).toBe(
      t('common.ds.selected', { count: 1 }),
    );
    expect($('[data-test="mobile-nav"]')).toBeNull();
    expect($('[data-test="bulk-count"]')).toBeNull();
    expect($('[data-test="bulk-edit"]')).not.toBeNull();
    $('[data-test="selection-bar-all"]')?.click();
    await settle();
    expect($('[data-test="selection-bar-count"]')?.textContent).toBe(
      t('common.ds.selected', { count: 2 }),
    );
    $('[data-test="selection-bar-clear"]')?.click();
    await settle();
    expect($('[data-test="selection-bar"]')).toBeNull();
    expect($('[data-test="mobile-nav"]')).not.toBeNull();
  });
});

describe('sélecteur d’instance sur mobile', () => {
  it('contrôle segmenté sous le titre : change d’instance sur la même page', async () => {
    fakeFetch({
      'GET /api/medias/radarr/films': () => ({ body: LIBRARY }),
      'GET /api/medias/radarr-4k/films': () => ({ body: LIBRARY }),
      'GET /api/medias/radarr/films/warnings': () => ({ body: { warnings: [], indexerCount: 1 } }),
      'GET /api/medias/radarr-4k/films/warnings': () => ({
        body: { warnings: [], indexerCount: 1 },
      }),
    });
    const { router, wrapper } = await mountApp(
      '/medias/radarr/films',
      bootstrapOf({
        user: ADMIN,
        services: {
          ...RADARR_SERVICES,
          instances: {
            radarr: [
              { slug: 'radarr', name: 'Radarr', enabled: true, isDefault: true },
              { slug: 'radarr-4k', name: 'Radarr 4K', enabled: true, isDefault: false },
            ],
            sonarr: [],
          },
        },
      }),
    );
    mounted.push(wrapper);
    await settle();
    const switcher = $('[data-test="instance-switcher"]');
    expect(switcher?.getAttribute('role')).toBe('group');
    const buttons = [...(switcher?.querySelectorAll('button') ?? [])];
    expect(buttons.map((button) => button.textContent.trim())).toEqual(['Radarr', 'Radarr 4K']);
    expect(buttons[0]?.getAttribute('aria-pressed')).toBe('true');
    buttons[1]?.click();
    await settle();
    expect(router.currentRoute.value.params.slug).toBe('radarr-4k');
    expect(router.currentRoute.value.name).toBe('radarr');
  });
});

describe('onglet « Serveur »', () => {
  it('version, pages d’usage et commandes, sans administration (D140) ; compteurs dans la page', async () => {
    const { fetch } = await mountRadarr('/medias/radarr/radarr/serveur', {
      'GET /api/medias/radarr/radarr/systeme': () => ({
        body: {
          status: {
            version: '5.0.1',
            osName: null,
            osVersion: null,
            runtimeVersion: null,
            databaseVersion: null,
            startTime: null,
            urlBase: null,
            isDocker: null,
          },
          health: [],
          diskSpace: [],
          downloadClients: [],
          indexers: null,
          logs: [],
        },
      }),
      'POST /api/medias/radarr/films/command/refresh-all': () => ({ body: { ok: true, cmdId: 7 } }),
    });
    expect($('[data-test="server-version"]')?.textContent).toContain('5.0.1');
    for (const id of ['radarr-blocklist', 'radarr-exclusions', 'refresh-all', 'search-missing'])
      expect($(`[data-test="server-item-${id}"]`)).not.toBeNull();
    // Configuration et système : dans les paramètres de Hubarr (P5c.4, D140).
    for (const id of ['radarr-system', 'radarr-quality', 'radarr-backups'])
      expect($(`[data-test="server-item-${id}"]`)).toBeNull();
    expect($('[data-test="server-panel"]')?.textContent).not.toContain(t('media.group.profiles'));
    // Compteurs dans la page, sous la version (lot 3).
    expect($('[data-test="server-stats"]')?.textContent).toContain('12.5');
    // Onglet actif : « Serveur ».
    expect($('[data-test="bottom-nav-server.tab"]')?.getAttribute('aria-current')).toBe('page');
    expect($('[data-test="page-title"]')?.textContent.trim()).toBe(t('sidebar.nav.films'));

    $('[data-test="server-item-refresh-all"]')?.click();
    await settle();
    expect(
      fetch.calls.some((call) => call.url === '/api/medias/radarr/films/command/refresh-all'),
    ).toBe(true);
    expect(document.body.textContent).toContain(
      t('server.command_started', { name: t('media.films.actions.refresh_all_title') }),
    );
    // Snackbar en haut sur mobile.
    expect($('.v-snackbar')?.className).toContain('v-snackbar--top');
  });

  it('utilisateur : la page Système est réservée aux admins, la version n’est pas demandée', async () => {
    const user = {
      ...ADMIN,
      role: 'user' as const,
      permissions: { 'radarr:radarr': 'write' as const },
    };
    const { fetch } = await mountRadarr('/medias/radarr/radarr/serveur', {}, {}, user);
    expect($('[data-test="server-panel"]')).not.toBeNull();
    expect($('[data-test="server-version"]')).toBeNull();
    expect(fetch.calls.some((call) => call.url.endsWith('/radarr/systeme'))).toBe(false);
  });

  it('« Rechercher tous les manquants » demande confirmation', async () => {
    const { fetch } = await mountRadarr('/medias/radarr/radarr/serveur', {
      'POST /api/medias/radarr/films/recherche-manquants': () => ({ body: { ok: true, cmdId: 8 } }),
    });
    $('[data-test="server-item-search-missing"]')?.click();
    await settle();
    expect(document.body.textContent).toContain(t('server.commands.search_missing_confirm'));
    expect(fetch.calls.filter((call) => call.method === 'POST')).toHaveLength(0);
    $('[data-test="confirm"]')?.click();
    await settle();
    expect(fetch.calls.filter((call) => call.method === 'POST')).toHaveLength(1);
  });
});

describe('calendrier sur mobile', () => {
  const calendar = {
    events: [
      {
        type: 'film',
        releaseType: 'digital',
        date: '2026-11-25',
        airDateUtc: null,
        title: 'Matrix',
        seriesTitle: null,
        season: null,
        episode: null,
        year: 1999,
        poster: null,
        fanart: null,
        overview: null,
        status: 'released',
        hasFile: false,
        monitored: true,
        downloadStatus: 'missing',
        id: 7,
        runtime: 120,
        studio: null,
        network: null,
        genres: [],
        certification: null,
        instanceSlug: 'radarr',
        instanceName: 'Radarr',
      },
    ],
    totalFilms: 1,
    totalEpisodes: 0,
    radarrFailed: false,
    sonarrFailed: false,
    radarrConfigured: true,
    sonarrConfigured: false,
  };

  it('grille à points, le jour touché listé dessous, filtres en feuille du bas', async () => {
    await mountRadarr('/calendrier?date=2026-11-02', {
      'GET /api/calendrier': () => ({ body: calendar }),
    });
    const month = $('[data-test="calendar-month"]');
    expect(month?.textContent).not.toContain('Matrix');
    expect(month?.querySelectorAll('[data-test="calendar-cell"] .cal-dot')).toHaveLength(1);
    // Mobile : en-têtes de jours d'une lettre.
    expect(month?.querySelector('.cal-grid__weekday')?.textContent.trim()).toBe(
      t('calendar.weekdays.narrow.0'),
    );
    expect($('[data-test="calendar-day"]')?.textContent).toContain(t('calendar.day.empty'));
    const cell = $('[data-day="2026-11-25"]');
    expect(cell?.getAttribute('aria-label')).toContain(t('calendar.day.films', { count: 1 }));
    cell?.click();
    await settle();
    expect(cell?.getAttribute('aria-pressed')).toBe('true');
    expect($('[data-test="calendar-day"]')?.textContent).toContain('Matrix');
    // Type et iCal dans la feuille du bas des filtres, pas dans l'en-tête.
    expect($('[data-test="page-header"] [data-test="segmented-control"]')).toBeNull();
    $('[data-test="calendar-filters-open"]')?.click();
    await settle();
    expect(
      $('.v-bottom-sheet [data-test="calendar-filters"] [data-test="segmented-control"]'),
    ).not.toBeNull();
  });
});

describe('grand écran', () => {
  it('ni pilule, ni barre basse, ni FAB : la barre du haut et les onglets restent', async () => {
    setViewportWidth(desktopWidth);
    await mountRadarr('/medias/radarr/films');
    expect($('[data-test="topbar-pill"]')).toBeNull();
    expect($('[data-test="service-bottom-nav"]')).toBeNull();
    expect($('[data-test="radarr-nav"] .v-tabs')).not.toBeNull();
    expect($('[data-test="movies-search"]')).not.toBeNull();
  });
});
