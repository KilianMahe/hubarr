// SPDX-License-Identifier: AGPL-3.0-or-later
// Navigation mobile Cinéma (refonte Cinéma, lot 4) : dock flottant (entrées,
// libellé de l'active seulement, masquage par une vue) et page Plus en cartes
// (sections selon les services et le menu du compte, note des services non
// activés et Paramètres réservés aux admins, À propos pour tous).
import {
  DEFAULT_SIDEBAR_LAYOUT,
  DEFAULT_USER_PREFERENCES,
  type BootstrapServices,
  type SidebarLayout,
  type UserPreferences,
} from '@hubarr/shared';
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
  it('services complets : Explorer, puis Bibliothèques, Pipeline, Infrastructure', () => {
    expect(keysOf(fullServices(), true)).toEqual([
      ['sidebar.section.explore', ['tmdb', 'weekly-digest', 'seerr']],
      ['sidebar.section.library', ['radarr', 'sonarr', 'lidarr', 'chaptarr', 'maintenance']],
      ['sidebar.section.pipeline', ['downloads', 'prowlarr', 'bazarr', 'activity']],
      ['sidebar.section.infrastructure', ['truenas', 'host', 'monitoring']],
    ]);
  });

  it('compte non admin : ni Maintenance, ni Hôte, ni Services', () => {
    expect(keysOf(fullServices(), false)).toEqual([
      ['sidebar.section.explore', ['tmdb', 'weekly-digest', 'seerr']],
      ['sidebar.section.library', ['radarr', 'sonarr', 'lidarr', 'chaptarr']],
      ['sidebar.section.pipeline', ['downloads', 'prowlarr', 'bazarr', 'activity']],
      ['sidebar.section.infrastructure', ['truenas']],
    ]);
  });

  it('services réduits : les sections vides disparaissent', () => {
    expect(keysOf(minimalServices(), false)).toEqual([
      ['sidebar.section.explore', ['tmdb', 'weekly-digest', 'seerr']],
      ['sidebar.section.library', ['radarr']],
      ['sidebar.section.pipeline', ['downloads']],
    ]);
  });

  it('Demandes de Seerr et BookOrbit : le groupe et ses deux lignes dans Explorer', () => {
    const services = minimalServices();
    services.states.bookorbit = on;
    const explore = buildMoreSections(services).find(
      (section) => section.titleKey === 'sidebar.section.explore',
    );
    const requests = explore?.items.find((item) => item.key === 'requests');
    expect(explore?.items.map((item) => item.key)).toEqual(['tmdb', 'weekly-digest', 'requests']);
    expect(requests?.children?.map((item) => item.key)).toEqual(['seerr', 'bookorbit-requests']);
  });

  it('Demandes de BookOrbit seul : lien direct dans Explorer', () => {
    const services = minimalServices();
    services.states.seerr = { configured: false, disabled: true };
    services.states.bookorbit = on;
    expect(keysOf(services, false)[0]).toEqual([
      'sidebar.section.explore',
      ['tmdb', 'weekly-digest', 'bookorbit-requests'],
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

describe('page Plus et menu du compte (#557)', () => {
  const layout = (patch: Partial<SidebarLayout>): SidebarLayout => ({
    ...DEFAULT_SIDEBAR_LAYOUT,
    ...patch,
  });
  const shapeOf = (sidebar: SidebarLayout) =>
    buildMoreSections(fullServices(), { admin: true, layout: sidebar }).map((section) => [
      section.titleKey,
      section.items.map((item) => item.key),
    ]);

  it('sections et entrées dans l’ordre choisi ; Explorer en tête, comme la tête du menu', () => {
    expect(
      shapeOf(
        layout({
          sectionOrder: ['infrastructure', 'pipeline', 'library'],
          itemOrder: [
            ...['weekly-digest', 'seerr', 'tmdb', 'calendar'],
            ...['activity', 'downloads', 'prowlarr', 'bazarr'],
          ],
        }),
      ),
    ).toEqual([
      ['sidebar.section.explore', ['weekly-digest', 'seerr', 'tmdb']],
      ['sidebar.section.infrastructure', ['truenas', 'host', 'monitoring']],
      ['sidebar.section.pipeline', ['activity', 'downloads', 'prowlarr', 'bazarr']],
      ['sidebar.section.library', ['radarr', 'sonarr', 'lidarr', 'chaptarr', 'maintenance']],
    ]);
  });

  it('entrées et sections masquées retirées ; Explorer vidé disparaît', () => {
    expect(
      shapeOf(
        layout({
          hiddenSections: ['infrastructure'],
          hiddenItems: ['lidarr', 'bazarr', 'tmdb', 'seerr', 'weekly-digest'],
        }),
      ),
    ).toEqual([
      ['sidebar.section.library', ['radarr', 'sonarr', 'chaptarr', 'maintenance']],
      ['sidebar.section.pipeline', ['downloads', 'prowlarr', 'activity']],
    ]);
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
      'sidebar.section.explore',
      'sidebar.section.library',
      'sidebar.section.pipeline',
      // Hôte et Services (Monitoring), réservés aux admins.
      'sidebar.section.infrastructure',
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

  it('suit le menu du compte ; une entrée épinglée masquée reste dans le dock', async () => {
    fakeFetch({});
    const { wrapper } = await mountApp(
      '/plus',
      bootstrapOf({
        user: USER,
        services: minimalServices(),
        userPreferences: {
          ...DEFAULT_USER_PREFERENCES,
          dock: ['home', 'downloads'],
          sidebar: {
            ...DEFAULT_SIDEBAR_LAYOUT,
            sectionOrder: ['pipeline', 'library'],
            hiddenItems: ['downloads'],
          },
        },
      }),
    );
    await settle();
    const more = wrapper.get('[data-test="more-view"]');
    expect(
      more.findAll('[data-more-section]').map((section) => section.attributes('data-more-section')),
    ).toEqual(['sidebar.section.explore', 'sidebar.section.library']);
    expect(more.find('[data-drawer-item="downloads"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="mobile-nav-downloads"]').exists()).toBe(true);
  });

  it('« Personnaliser » ouvre la fenêtre du menu ; la page suit l’enregistrement, focus rendu', async () => {
    let saved: UserPreferences | null = null;
    fakeFetch({
      'POST /api/profil/preferences': (call) => {
        saved = call.body as UserPreferences;
        return { body: saved };
      },
    });
    const { wrapper } = await mountApp(
      '/plus',
      bootstrapOf({ user: USER, services: minimalServices() }),
    );
    await settle();
    const customize = wrapper.get<HTMLElement>('[data-test="more-customize"]');
    customize.element.focus();
    await customize.trigger('click');
    await settle();
    const dialog = document.querySelector<HTMLElement>('[data-test="sidebar-dialog"]');
    expect(dialog).not.toBeNull();
    // Plein écran sur mobile.
    expect(dialog?.closest('.v-dialog')?.classList.contains('v-dialog--fullscreen')).toBe(true);
    dialog
      ?.querySelector<HTMLElement>('[data-sidebar-item="radarr"] [data-test="sidebar-item-toggle"]')
      ?.click();
    await settle();
    const save = document.querySelector<HTMLElement>('[data-test="sidebar-save"]');
    // Enregistrer au clavier : le focus est dans la fenêtre.
    save?.focus();
    save?.click();
    await settle();
    expect((saved as UserPreferences | null)?.sidebar.hiddenItems).toEqual(['radarr']);
    // Fenêtre fermée : le focus revient à « Personnaliser » (#560).
    expect(document.activeElement).toBe(customize.element);
    const more = wrapper.get('[data-test="more-view"]');
    expect(more.find('[data-drawer-item="radarr"]').exists()).toBe(false);
    expect(more.find('[data-more-section="sidebar.section.library"]').exists()).toBe(false);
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
