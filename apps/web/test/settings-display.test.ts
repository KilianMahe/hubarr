// SPDX-License-Identifier: AGPL-3.0-or-later
// Paramètres : Affichage (lot 13) et recherche d'un réglage (lot 13C).

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { useNotifyStore } from '../src/app/stores/notify';
import { setViewportWidth, settle } from './helpers';
import { afterSaveDelay, instance, open, settingsOf, type } from './settings-fixtures';

const t = (key: string, values?: Record<string, unknown>) => i18n.global.t(key, values ?? {});

beforeAll(async () => {
  await setLocale('en');
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('paramètres : Affichage (lot 13)', () => {
  const desktopWidth = window.innerWidth;
  afterEach(() => {
    setViewportWidth(desktopWidth);
    localStorage.clear();
  });

  it('PC : cartes en lignes, rafraîchissement des seuls clients configurés, aperçus', async () => {
    const { wrapper } = await open(
      settingsOf({ qbittorrent: { saved: true, configured: true, url: 'http://q:8080' } }),
      {},
      '#section-display',
    );
    expect(
      wrapper.findAll('[data-display-card]').map((card) => card.attributes('data-display-card')),
    ).toEqual(['general', 'datetime', 'live', 'sidebar', 'layout']);
    expect(wrapper.find('[data-display-option="display_qbit_refresh"]').exists()).toBe(true);
    expect(wrapper.find('[data-display-option="display_deluge_refresh"]').exists()).toBe(false);
    expect(wrapper.find('[data-display-option="display_transmission_refresh"]').exists()).toBe(
      false,
    );
    // Segmenté du format d'heure ; l'aperçu suit le brouillon.
    const time = wrapper.get('[data-display-option="display_time_format"]');
    expect(time.get('[data-test="display_time_format-24h"]').attributes('aria-pressed')).toBe(
      'true',
    );
    expect(time.text()).toMatch(/\d{2}:\d{2}/);
    await time.get('[data-test="display_time_format-12h"]').trigger('click');
    expect(time.text()).toMatch(/(AM|PM)/);
    expect(time.get('[data-test="display_time_format-12h"]').attributes('aria-pressed')).toBe(
      'true',
    ); // Envoi (refusé par le faux serveur) terminé avant le test suivant.
    await afterSaveDelay();
  });

  it('PC : thème Clair / Sombre / Auto, propre au navigateur, sans envoi', async () => {
    const { wrapper, fake } = await open(settingsOf(), {}, '#section-display');
    const row = wrapper.get('[data-display-option="theme"]');
    expect(row.get('[data-test="theme-dark"]').attributes('aria-pressed')).toBe('true');
    await row.get('[data-test="theme-light"]').trigger('click');
    await settle();
    expect(document.documentElement.getAttribute('data-theme-mode')).toBe('light');
    expect(row.get('[data-test="theme-light"]').attributes('aria-pressed')).toBe('true');
    await row.get('[data-test="theme-auto"]').trigger('click');
    await settle();
    expect(row.get('[data-test="theme-auto"]').attributes('aria-pressed')).toBe('true');
    expect(['light', 'dark']).toContain(document.documentElement.getAttribute('data-theme-mode'));
    await afterSaveDelay();
    expect(fake.calls.some((call) => call.method === 'POST')).toBe(false);
    await row.get('[data-test="theme-dark"]').trigger('click');
  });

  it('PC : menu latéral, compteur, Tout masquer / afficher et aperçu', async () => {
    const { wrapper, fake } = await open(
      settingsOf({}, { radarr: [instance()] }),
      {
        'POST /api/admin/settings': () => {
          const next = settingsOf({}, { radarr: [instance()] });
          next.sidebar.sonarr = false;
          return { body: next };
        },
      },
      '#section-display',
    );
    const card = wrapper.get('[data-display-card="sidebar"]');
    const count = () => card.get('[data-test="sidebar-count"]').text();
    expect(count()).toBe(t('admin.display.sidebar.count', { visible: 25, total: 25 }));
    const preview = () => card.get('[data-test="menu-preview"]');
    expect(
      preview().find('[data-preview-entry="calendar"]').attributes('data-hidden'),
    ).toBeUndefined();

    await card.get('[data-test="sidebar-toggle-calendar"]').trigger('click');
    expect(count()).toBe(t('admin.display.sidebar.count', { visible: 24, total: 25 }));
    expect(card.get('[data-test="sidebar-toggle-calendar"]').attributes('aria-pressed')).toBe(
      'false',
    );
    expect(preview().get('[data-preview-entry="calendar"]').attributes('data-hidden')).toBe('true');

    await card.get('[data-test="sidebar-hide-all"]').trigger('click');
    expect(count()).toBe(t('admin.display.sidebar.count', { visible: 0, total: 25 }));
    await card.get('[data-test="sidebar-show-all"]').trigger('click');
    expect(count()).toBe(t('admin.display.sidebar.count', { visible: 25, total: 25 }));
    await card.get('[data-test="sidebar-toggle-sonarr"]').trigger('click');

    // Enregistrement immédiat : les changements rapprochés partent ensemble,
    // seuls les réglages modifiés (Calendrier masqué puis réaffiché : rien).
    await afterSaveDelay();
    const posts = fake.calls.filter((item) => item.method === 'POST');
    expect(posts).toHaveLength(1);
    expect(posts[0]?.body).toEqual({ sidebar: { sonarr: false } });
  });

  it('enregistrement immédiat : envoi partiel, état « Enregistré », pas de bouton', async () => {
    const { wrapper, fake } = await open(
      settingsOf(),
      {
        'POST /api/admin/settings': () => {
          const next = settingsOf();
          next.display.display_time_format = '12h';
          return { body: next };
        },
      },
      '#section-display',
    );
    expect(wrapper.find('[data-test="display-save"]').exists()).toBe(false);
    const time = wrapper.get('[data-display-option="display_time_format"]');
    await time.get('[data-test="display_time_format-12h"]').trigger('click');
    // Rien ne part avant la courte pause.
    expect(fake.calls.some((call) => call.method === 'POST')).toBe(false);
    await afterSaveDelay();
    const posts = fake.calls.filter((call) => call.method === 'POST');
    expect(posts).toHaveLength(1);
    expect(posts[0]?.body).toEqual({ display: { display_time_format: '12h' } });
    expect(wrapper.get('[data-test="display-save-state"]').text()).toBe(t('admin.display.saved'));
    expect(time.get('[data-test="display_time_format-12h"]').attributes('aria-pressed')).toBe(
      'true',
    );
  });

  it('enregistrement immédiat : en cas d’échec, la valeur enregistrée revient', async () => {
    const { wrapper } = await open(
      settingsOf(),
      { 'POST /api/admin/settings': () => ({ status: 500, body: { code: 'INTERNAL' } }) },
      '#section-display',
    );
    const time = wrapper.get('[data-display-option="display_time_format"]');
    await time.get('[data-test="display_time_format-12h"]').trigger('click');
    await afterSaveDelay();
    expect(time.get('[data-test="display_time_format-24h"]').attributes('aria-pressed')).toBe(
      'true',
    );
    expect(useNotifyStore().queue.at(-1)).toMatchObject({ kind: 'error' });
  });

  it('mobile : préférences en champs, une ligne par service, service non activé grisé', async () => {
    setViewportWidth(412);
    const { wrapper } = await open(
      settingsOf({ prowlarr: { saved: true, configured: true, url: 'http://p:9696' } }),
      {},
      '#section-display',
    );
    expect(wrapper.find('[data-display-card="preferences"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="menu-preview"]').exists()).toBe(false);
    const prowlarr = wrapper.get('[data-sidebar-toggle="prowlarr"]');
    expect(prowlarr.find('input').element.disabled).toBe(false);
    const lidarr = wrapper.get('[data-sidebar-toggle="lidarr"]');
    expect(lidarr.find('input').element.disabled).toBe(true);
    const rows = wrapper.findAll('[data-display-card="sidebar"] .hb-setting-row');
    expect(rows).toHaveLength(25);
    const indexers = rows.find((row) => row.text().includes(t('sidebar.nav.indexers')));
    expect(indexers?.text()).toContain('Prowlarr');
    expect(wrapper.text()).toContain(t('admin.display.sidebar.inactive', { service: 'Lidarr' }));
  });
});

describe('paramètres : rechercher un réglage (lot 13C)', () => {
  const desktopWidth = window.innerWidth;
  afterEach(() => {
    setViewportWidth(desktopWidth);
  });

  it('PC : combobox dans l’en-tête, Entrée ouvre la section et montre le réglage', async () => {
    const { wrapper, router } = await open(settingsOf());
    const input = wrapper.get<HTMLInputElement>('[data-test="settings-search-input"] input');
    expect(input.attributes('role')).toBe('combobox');
    expect(input.attributes('aria-expanded')).toBe('false');

    await input.trigger('focus');
    type('TIMEZONE', input.element);
    await settle();
    expect(input.attributes('aria-expanded')).toBe('true');
    const list = wrapper.get('[data-test="settings-search-results"]');
    expect(list.attributes('role')).toBe('listbox');
    expect(input.attributes('aria-controls')).toBe(list.attributes('id'));
    const options = list.findAll('[role="option"]');
    expect(options[0]?.attributes('data-setting-result')).toBe('display_timezone');
    expect(input.attributes('aria-activedescendant')).toBe(options[0]?.attributes('id'));

    await input.trigger('keydown', { key: 'Enter' });
    await settle();
    expect(router.currentRoute.value.path).toBe('/admin/settings/interface/display');
    const row = document.querySelector('[data-setting="display_timezone"]');
    expect(row?.hasAttribute('data-setting-highlight')).toBe(true);
    expect(row?.contains(document.activeElement)).toBe(true);
    // Le paramètre `?reglage=` est retiré une fois le réglage montré.
    expect(router.currentRoute.value.query).toEqual({});
    expect(input.element.value).toBe('');
  });

  it('PC : Échap ferme la liste, aucun résultat annoncé', async () => {
    const { wrapper } = await open(settingsOf());
    const input = wrapper.get<HTMLInputElement>('[data-test="settings-search-input"] input');
    await input.trigger('focus');
    type('zzzz', input.element);
    await settle();
    expect(wrapper.find('[data-test="settings-search-empty"]').exists()).toBe(true);
    expect(wrapper.text()).toContain(t('admin.search.count', { count: 0 }));
    await input.trigger('keydown', { key: 'Escape' });
    await settle();
    expect(input.attributes('aria-expanded')).toBe('false');
  });

  it('mobile : en tête de la liste des sections, un service mène à sa carte', async () => {
    setViewportWidth(412);
    const { wrapper, router } = await open(settingsOf());
    expect(router.currentRoute.value.name).toBe('settings');
    const input = wrapper.get<HTMLInputElement>(
      '[data-test="settings-nav"] [data-test="settings-search-input"] input',
    );
    await input.trigger('focus');
    type('sonarr', input.element);
    await settle();
    await wrapper.get('[data-setting-result="service-sonarr"]').trigger('click');
    await settle();
    expect(router.currentRoute.value.path).toBe('/admin/settings/services');
    const card = document.querySelector('[data-setting="service-sonarr"]');
    expect(card?.hasAttribute('data-setting-highlight')).toBe(true);
  });
});
