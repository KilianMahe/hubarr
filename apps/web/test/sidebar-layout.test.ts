// SPDX-License-Identifier: AGPL-3.0-or-later
// Menu PC du compte (ticket #408) : ordre et masquage des sections et des
// entrées de la barre latérale, appliqués après le masquage global et les
// droits, et fenêtre de choix du profil.
import {
  DEFAULT_SIDEBAR_LAYOUT,
  DEFAULT_USER_PREFERENCES,
  type BootstrapServices,
  type ProfileResponse,
  type SidebarLayout,
  type UserPreferences,
} from '@hubarr/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { applySidebarLayout, buildDrawerSections, orderKeys } from '../src/app/drawer';
import { setLocale } from '../src/app/plugins/i18n';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, settle } from './helpers';

const on = { configured: true, disabled: false };
const instance = (slug: string, name: string) => ({ slug, name, enabled: true, isDefault: true });

function services(sidebar: Record<string, boolean> = {}): BootstrapServices {
  return {
    states: {
      tmdb: on,
      radarr: on,
      sonarr: on,
      qbittorrent: on,
      prowlarr: on,
      tautulli: on,
      seerr: on,
      truenas: on,
    },
    instances: { radarr: [instance('radarr', 'Radarr')], sonarr: [instance('sonarr', 'Sonarr')] },
    sidebar,
  };
}

const layout = (patch: Partial<SidebarLayout>): SidebarLayout => ({
  ...DEFAULT_SIDEBAR_LAYOUT,
  ...patch,
});
const shape = (sections: ReturnType<typeof applySidebarLayout>) =>
  sections.map((section) => [section.id, section.items.map((item) => item.key)]);

beforeAll(async () => {
  await setLocale('fr');
});

describe('ordre préféré', () => {
  it('suit l’ordre choisi ; une clé nouvelle reprend sa position par défaut', () => {
    expect(orderKeys(['a', 'b', 'c'], [])).toEqual(['a', 'b', 'c']);
    expect(orderKeys(['a', 'b', 'c'], ['c', 'a', 'b'])).toEqual(['c', 'a', 'b']);
    // `c` ajoutée depuis : troisième, comme par défaut.
    expect(orderKeys(['a', 'b', 'c'], ['b', 'a'])).toEqual(['b', 'a', 'c']);
    // `a` : en tête. Clé inconnue ou en double : ignorée.
    expect(orderKeys(['a', 'b', 'c'], ['c', 'x', 'b', 'c'])).toEqual(['a', 'c', 'b']);
  });
});

describe('menu PC du compte', () => {
  const defaults = () => buildDrawerSections(services(), { admin: true });

  it('par défaut : menu inchangé', () => {
    expect(applySidebarLayout(defaults(), DEFAULT_SIDEBAR_LAYOUT)).toEqual(defaults());
  });

  it('sections et entrées réordonnées, chaque entrée dans sa section ; tête en tête', () => {
    const sections = applySidebarLayout(
      defaults(),
      layout({
        sectionOrder: ['infrastructure', 'library'],
        // Accueil ne bouge pas ; Téléchargements ne quitte pas Pipeline ;
        // Maintenance, ajoutée depuis, reprend son rang (troisième).
        itemOrder: [
          'seerr',
          'sidebar.nav.home',
          'tmdb',
          'calendar',
          'weekly-digest',
          'sonarr',
          'radarr',
          'downloads',
        ],
      }),
    );
    expect(sections.map((section) => section.id)).toEqual([
      'head',
      'infrastructure',
      // Pipeline, absente de l'ordre : deuxième, son rang par défaut.
      'pipeline',
      'library',
    ]);
    expect(sections[0]?.items.map((item) => item.key)).toEqual([
      'sidebar.nav.home',
      'seerr',
      'tmdb',
      'calendar',
      'weekly-digest',
    ]);
    expect(sections[3]?.items.map((item) => item.key)).toEqual(['sonarr', 'radarr', 'maintenance']);
  });

  it('masquage : entrées et sections ; section vidée retirée ; Accueil toujours visible', () => {
    const sections = applySidebarLayout(
      defaults(),
      layout({
        hiddenSections: ['pipeline'],
        hiddenItems: ['sidebar.nav.home', 'tmdb', 'truenas', 'host', 'glances', 'monitoring'],
      }),
    );
    expect(shape(sections)).toEqual([
      ['head', ['sidebar.nav.home', 'calendar', 'weekly-digest', 'seerr']],
      ['library', ['radarr', 'sonarr', 'maintenance']],
    ]);
    // Sans masquage (fenêtre du profil) : tout reste, dans l'ordre choisi.
    expect(
      applySidebarLayout(defaults(), layout({ hiddenSections: ['pipeline'] }), { hide: false }).map(
        (section) => section.id,
      ),
    ).toContain('pipeline');
  });

  it('le masquage global et les droits restent prioritaires', () => {
    // TrueNAS masqué du menu par l'admin : le réglage du compte ne le fait pas revenir.
    const sections = applySidebarLayout(
      buildDrawerSections(services({ truenas: false }), { admin: false }),
      layout({ itemOrder: ['truenas', 'monitoring'], sectionOrder: ['infrastructure'] }),
    );
    const keys = sections.flatMap((section) => section.items.map((item) => item.key));
    expect(keys).not.toContain('truenas');
    expect(keys).not.toContain('monitoring');
    expect(sections.some((section) => section.id === 'infrastructure')).toBe(false);
  });
});

describe('fenêtre « Dans le menu » du profil', () => {
  const profile: ProfileResponse = {
    user: ADMIN,
    displayNameRaw: 'Admin',
    createdAt: '2026-01-01T00:00:00.000Z',
    lastLoginAt: null,
    plexAccount: false,
    watchlist: { count: 0, recent: [] },
  };

  it('masque, réordonne au clavier, enregistre pour le compte ; la barre latérale suit, focus rendu', async () => {
    let saved: UserPreferences | null = null;
    fakeFetch({
      'GET /api/profil': () => ({ body: profile }),
      'POST /api/profil/preferences': (call) => {
        saved = call.body as UserPreferences;
        return { body: saved };
      },
    });
    const { wrapper, session } = await mountApp(
      '/profil',
      bootstrapOf({ user: ADMIN, services: services() }),
    );
    await settle();
    const setting = wrapper.get('[data-test="sidebar-setting"]');
    expect(setting.get('[data-test="sidebar-summary"]').text()).toBe('Par défaut');
    const edit = setting.get<HTMLElement>('[data-test="sidebar-edit"]');
    edit.element.focus();
    await edit.trigger('click');
    await settle();
    const dialog = () => document.querySelector<HTMLElement>('[data-test="sidebar-dialog"]');
    const click = async (selector: string) => {
      const target = dialog()?.querySelector<HTMLElement>(selector);
      expect(target, selector).not.toBeNull();
      target?.click();
      await settle();
    };
    // Accueil : sans commande.
    expect(
      dialog()?.querySelector(
        '[data-sidebar-item="sidebar.nav.home"] [data-test="sidebar-item-toggle"]',
      ),
    ).toBeNull();
    await click('[data-sidebar-item="sonarr"] [data-test="sidebar-item-up"]');
    await click('[data-sidebar-item="seerr"] [data-test="sidebar-item-toggle"]');
    await click('[data-sidebar-section="infrastructure"] [data-test="sidebar-section-up"]');
    await click('[data-sidebar-section="infrastructure"] [data-test="sidebar-section-up"]');
    await click('[data-sidebar-section="pipeline"] [data-test="sidebar-section-toggle"]');
    expect(dialog()?.querySelector('[data-test="sidebar-section-hidden"]')).not.toBeNull();
    // Enregistrer au clavier : le focus est dans la fenêtre.
    dialog()?.querySelector<HTMLElement>('[data-test="sidebar-save"]')?.focus();
    await click('[data-test="sidebar-save"]');
    expect(saved).toEqual({
      ...DEFAULT_USER_PREFERENCES,
      sidebar: {
        sectionOrder: ['infrastructure', 'library', 'pipeline'],
        hiddenSections: ['pipeline'],
        itemOrder: [
          'tmdb',
          'calendar',
          'weekly-digest',
          'seerr',
          'truenas',
          'host',
          'monitoring',
          'sonarr',
          'radarr',
          'maintenance',
          'downloads',
          'prowlarr',
          'activity',
        ],
        hiddenItems: ['seerr'],
      },
    });
    expect(session.userPreferences.sidebar.hiddenItems).toEqual(['seerr']);
    // Fenêtre fermée : le focus revient au bouton d'ouverture (#560).
    expect(document.activeElement).toBe(edit.element);
    const drawer = wrapper.get('[data-test="nav-drawer"]');
    const items = drawer
      .findAll('[data-drawer-item]')
      .map((el) => el.attributes('data-drawer-item'));
    expect(items).not.toContain('seerr');
    expect(items).not.toContain('downloads');
    expect(items.indexOf('truenas')).toBeLessThan(items.indexOf('sonarr'));
    expect(items.indexOf('sonarr')).toBeLessThan(items.indexOf('radarr'));
    expect(wrapper.get('[data-test="sidebar-summary"]').text()).toBe(
      'Personnalisé · 4 entrées masquées',
    );
  });

  it('retour au menu par défaut ; masquage d’une entrée absente gardé', async () => {
    let saved: UserPreferences | null = null;
    fakeFetch({
      'GET /api/profil': () => ({ body: profile }),
      'POST /api/profil/preferences': (call) => {
        saved = call.body as UserPreferences;
        return { body: saved };
      },
    });
    const { wrapper } = await mountApp(
      '/profil',
      bootstrapOf({
        user: ADMIN,
        services: services(),
        userPreferences: {
          ...DEFAULT_USER_PREFERENCES,
          sidebar: layout({
            sectionOrder: ['pipeline'],
            hiddenItems: ['bazarr', 'tmdb'],
          }),
        },
      }),
    );
    await settle();
    expect(wrapper.get('[data-test="sidebar-summary"]').text()).toBe(
      'Personnalisé · 1 entrée masquée',
    );
    await wrapper.get('[data-test="sidebar-edit"]').trigger('click');
    await settle();
    document.querySelector<HTMLElement>('[data-test="sidebar-default"]')?.click();
    await settle();
    document.querySelector<HTMLElement>('[data-test="sidebar-save"]')?.click();
    await settle();
    // Bazarr (non configuré) reste masqué pour le jour où il le sera.
    expect((saved as UserPreferences | null)?.sidebar).toEqual(
      layout({
        sectionOrder: ['library', 'pipeline', 'infrastructure'],
        itemOrder: [
          'tmdb',
          'calendar',
          'weekly-digest',
          'seerr',
          'radarr',
          'sonarr',
          'maintenance',
          'downloads',
          'prowlarr',
          'activity',
          'truenas',
          'host',
          'monitoring',
        ],
        hiddenItems: ['bazarr'],
      }),
    );
  });
});
