// SPDX-License-Identifier: AGPL-3.0-or-later
// Navigation mobile Cinéma (refonte Cinéma, lot 4) : dock flottant (entrées,
// libellé de l'active seulement, masquage par une vue) et page Plus en cartes
// (sections selon les services, note des services non activés et Paramètres
// réservés aux admins, À propos pour tous).
import type { BootstrapServices } from '@hubarr/shared';
import { mount } from '@vue/test-utils';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { dockHidden, useHideDock } from '../src/app/mobile-nav';
import { buildMoreSections, hiddenServiceCount } from '../src/app/more';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { SERVICE_PAGES } from '../src/app/services';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, setViewportWidth, settle } from './helpers';

const t = (key: string, values: Record<string, unknown> = {}) => i18n.global.t(key, values);
const USER = { ...ADMIN, id: 2, role: 'user' as const, displayName: 'Alex' };
const desktopWidth = window.innerWidth;

const on = { configured: true, disabled: false };
const instance = (slug: string, name: string) => ({ slug, name, enabled: true, isDefault: true });

/** Services de la maquette `B2-Menu-Complet`. */
function fullServices(): BootstrapServices {
  return {
    states: {
      tmdb: on,
      radarr: on,
      sonarr: on,
      lidarr: on,
      chaptarr: on,
      qbittorrent: on,
      prowlarr: on,
      bazarr: on,
      tautulli: on,
      seerr: on,
      truenas: on,
    },
    instances: {
      radarr: [instance('radarr', 'Radarr')],
      sonarr: [instance('sonarr', 'Sonarr')],
      lidarr: [instance('lidarr', 'Lidarr')],
    },
    sidebar: {},
  };
}

/** Services de la maquette `B2-Menu-Minimal` : Films, Téléchargements, Découvrir, Demandes. */
function minimalServices(): BootstrapServices {
  return {
    states: { tmdb: on, radarr: on, qbittorrent: on, seerr: on },
    instances: { radarr: [instance('radarr', 'Radarr')], sonarr: [] },
    sidebar: {},
  };
}

const keysOf = (services: BootstrapServices, admin: boolean) =>
  buildMoreSections(services, { admin }).map((section) => [
    section.titleKey,
    section.items.map((item) => item.key),
  ]);

beforeAll(async () => {
  await setLocale('fr');
});

describe('contenu de la page Plus', () => {
  it('services complets : Bibliothèques, Pipeline, Infrastructure puis Explorer', () => {
    expect(keysOf(fullServices(), true)).toEqual([
      ['sidebar.section.library', ['radarr', 'sonarr', 'lidarr', 'chaptarr', 'maintenance']],
      ['sidebar.section.pipeline', ['downloads', 'prowlarr', 'bazarr', 'activity']],
      ['sidebar.section.infrastructure', ['truenas', 'host', 'monitoring']],
      ['sidebar.section.explore', ['tmdb', 'seerr', 'weekly-digest']],
    ]);
  });

  it('compte non admin : ni Maintenance, ni Hôte, ni Services', () => {
    expect(keysOf(fullServices(), false)).toEqual([
      ['sidebar.section.library', ['radarr', 'sonarr', 'lidarr', 'chaptarr']],
      ['sidebar.section.pipeline', ['downloads', 'prowlarr', 'bazarr', 'activity']],
      ['sidebar.section.infrastructure', ['truenas']],
      ['sidebar.section.explore', ['tmdb', 'seerr', 'weekly-digest']],
    ]);
  });

  it('services réduits : les sections vides disparaissent', () => {
    expect(keysOf(minimalServices(), false)).toEqual([
      ['sidebar.section.library', ['radarr']],
      ['sidebar.section.pipeline', ['downloads']],
      ['sidebar.section.explore', ['tmdb', 'seerr', 'weekly-digest']],
    ]);
  });

  it('compte les services à pages qui ne sont pas activés', () => {
    const total = Object.keys(SERVICE_PAGES).length;
    expect(hiddenServiceCount(minimalServices())).toBe(total - 4);
    const disabled = minimalServices();
    disabled.states.seerr = { configured: false, disabled: true };
    expect(hiddenServiceCount(disabled)).toBe(total - 3);
  });
});

describe('masquage du dock par une vue', () => {
  it('tant que la vue le demande et qu’elle est montée', async () => {
    const hide = ref(true);
    const wrapper = mount(
      defineComponent({
        setup() {
          useHideDock(() => hide.value);
          return () => h('div');
        },
      }),
    );
    expect(dockHidden.value).toBe(true);
    hide.value = false;
    await nextTick();
    expect(dockHidden.value).toBe(false);
    hide.value = true;
    await nextTick();
    expect(dockHidden.value).toBe(true);
    wrapper.unmount();
    expect(dockHidden.value).toBe(false);
  });
});

describe('page Plus montée', () => {
  beforeEach(() => {
    setViewportWidth(390);
  });
  afterEach(() => {
    setViewportWidth(desktopWidth);
    localStorage.clear();
    document.body.innerHTML = '';
  });

  it('admin : profil, Paramètres, cartes, note des services non activés et À propos', async () => {
    fakeFetch({});
    const { wrapper, router } = await mountApp(
      '/plus',
      bootstrapOf({ user: ADMIN, services: minimalServices() }),
    );
    await settle();
    const more = wrapper.get('[data-test="more-view"]');
    expect(more.get('[data-test="page-title"]').text()).toBe(t('sidebar.mobile.more'));
    expect(more.find('[data-test="global-search-open"]').exists()).toBe(true);
    expect(more.find('[data-test="drawer-settings"]').exists()).toBe(true);
    expect(more.find('[data-test="drawer-logout"]').exists()).toBe(true);
    expect(
      more.findAll('[data-more-section]').map((section) => section.attributes('data-more-section')),
    ).toEqual([
      'sidebar.section.library',
      'sidebar.section.pipeline',
      // Hôte et Services (Monitoring), réservés aux admins.
      'sidebar.section.infrastructure',
      'sidebar.section.explore',
    ]);
    // Ni Accueil ni Calendrier (dans le dock).
    expect(more.find('[data-drawer-item="sidebar.nav.home"]').exists()).toBe(false);
    expect(more.find('[data-drawer-item="calendar"]').exists()).toBe(false);
    expect(more.get('[data-drawer-item="radarr"]').text()).toContain(t('sidebar.nav.films'));

    const count = hiddenServiceCount(minimalServices());
    expect(more.get('[data-test="more-hidden-services"]').text()).toContain(
      t('sidebar.mobile.hidden_services', { count }),
    );
    await more.get('[data-test="more-manage-services"]').trigger('click');
    await settle();
    expect(router.currentRoute.value.name).toBe('settings-services');
  });

  it('compte non admin : ni Paramètres, ni note ; À propos reste accessible', async () => {
    fakeFetch({});
    const { wrapper } = await mountApp(
      '/plus',
      bootstrapOf({ user: USER, services: minimalServices() }),
    );
    await settle();
    const more = wrapper.get('[data-test="more-view"]');
    expect(more.get('[data-test="drawer-profile"]').text()).toContain('Alex');
    expect(more.find('[data-test="drawer-settings"]').exists()).toBe(false);
    expect(more.find('[data-test="more-hidden-services"]').exists()).toBe(false);
    expect(more.find('[data-test="drawer-about"]').exists()).toBe(true);
    expect(more.find('[data-test="theme-toggle"]').exists()).toBe(true);
    expect(more.get('[data-test="drawer-version"]').text()).toContain('1.2.3');
  });

  it('dock : quatre emplacements sans Séries, Plus actif en pilule', async () => {
    fakeFetch({});
    const { wrapper } = await mountApp(
      '/plus',
      bootstrapOf({ user: ADMIN, services: minimalServices() }),
    );
    await settle();
    const dock = wrapper.get('[data-test="mobile-nav"]');
    expect(dock.element.tagName).toBe('NAV');
    expect(dock.findAll('a').map((item) => item.attributes('data-test'))).toEqual([
      'mobile-nav-home',
      'mobile-nav-films',
      'mobile-nav-calendar',
      'mobile-nav-more',
    ]);
    const more = dock.get('[data-test="mobile-nav-more"]');
    expect(more.attributes('aria-current')).toBe('page');
    expect(more.classes()).toContain('hb-dock__item--active');
    expect(more.text()).toBe(t('sidebar.mobile.more'));
    expect(dock.get('[data-test="mobile-nav-home"]').attributes('aria-current')).toBeUndefined();
    expect(dock.get('[data-test="mobile-nav-home"]').text()).toBe('');
    // L'espace du dock est réservé sous le contenu.
    expect(wrapper.get('#main-content').classes()).toContain('main-content--dock');
  });
});
