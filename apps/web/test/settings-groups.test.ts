// SPDX-License-Identifier: AGPL-3.0-or-later
// Paramètres : groupes et adresses (lot 13).

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { setViewportWidth, settle } from './helpers';
import { open, settingsOf } from './settings-fixtures';

const t = (key: string, values?: Record<string, unknown>) => i18n.global.t(key, values ?? {});

beforeAll(async () => {
  await setLocale('en');
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('paramètres : groupes et adresses (lot 13)', () => {
  const desktopWidth = window.innerWidth;
  afterEach(() => {
    setViewportWidth(desktopWidth);
  });

  it('desktop : onglets des groupes, puces des sections, « Services » ouvert par défaut', async () => {
    const { wrapper, router } = await open(settingsOf());
    expect(router.currentRoute.value.fullPath).toBe('/admin/settings/services');
    expect(wrapper.findAll('[data-test^="settings-group-"]').map((group) => group.text())).toEqual([
      t('admin.nav.group_services'),
      t('admin.nav.users'),
      t('admin.nav.group_interface'),
      t('admin.nav.group_automation'),
      t('admin.nav.notifications'),
      t('admin.nav.group_system'),
    ]);
    // Groupe d'une seule section : pas de puces, l'onglet porte la section.
    expect(wrapper.get('[data-test="settings-group-services"]').classes()).toContain(
      'v-tab--selected',
    );
    expect(wrapper.find('[data-test="tab-services"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="settings-chips"]').exists()).toBe(false);

    await wrapper.get('[data-test="settings-group-automation"]').trigger('click');
    await settle();
    expect(router.currentRoute.value.fullPath).toBe('/admin/settings/automation/tasks');
    const chips = wrapper.findAll('[data-test="settings-chips"] a');
    expect(chips.map((chip) => chip.attributes('data-test'))).toEqual([
      'tab-tasks',
      'tab-stalled',
      'tab-playback-alerts',
      'tab-cleanup',
      'tab-orphans',
      'tab-plex-languages',
      'tab-monitoring',
      'tab-github-releases',
    ]);
    expect(wrapper.get('[data-test="tab-tasks"]').attributes('aria-current')).toBe('page');
    await wrapper.get('[data-test="tab-stalled"]').trigger('click');
    await settle();
    expect(router.currentRoute.value.fullPath).toBe('/admin/settings/automation/stalled');
    expect(wrapper.get('[data-test="tab-stalled"]').attributes('aria-current')).toBe('page');
    expect(wrapper.get('[data-test="tab-tasks"]').attributes('aria-current')).toBeUndefined();
  });

  it('les anciennes adresses mènent à la section', async () => {
    const { router } = await open(settingsOf(), {}, '#section-stalled');
    expect(router.currentRoute.value.fullPath).toBe('/admin/settings/automation/stalled');
    await router.push('/admin/settings#section-backup');
    await settle();
    expect(router.currentRoute.value.fullPath).toBe('/admin/settings/system/backup');
  });

  it('mobile : liste des sections, puis la section en page avec retour', async () => {
    setViewportWidth(412);
    const { wrapper, router } = await open(settingsOf());
    const $ = (selector: string) => document.querySelector<HTMLElement>(selector);
    expect(router.currentRoute.value.name).toBe('settings');
    expect($('[data-test="route-tabs"]')).toBeNull();
    expect($('[data-test="mobile-nav-more"]')?.getAttribute('aria-current')).toBe('page');
    expect(wrapper.findAll('[data-test^="tab-"]')).toHaveLength(16);
    expect(wrapper.find('.settings-content').exists()).toBe(false);
    expect($('[data-test="page-header"] .page-header__meta')?.textContent.trim()).toBe(
      t('admin.page.subtitle_short'),
    );

    await wrapper.get('[data-test="tab-backup"]').trigger('click');
    await settle();
    expect(router.currentRoute.value.fullPath).toBe('/admin/settings/system/backup');
    expect($('[data-test="page-title"]')?.textContent.trim()).toBe(t('admin.nav.backup'));
    expect($('[data-test="page-header"] .page-header__meta')?.textContent.trim()).toBe(
      t('admin.nav.group_system'),
    );
    expect(wrapper.find('[data-test="settings-nav"]').exists()).toBe(false);
    expect(wrapper.find('[data-section="backup"]').exists()).toBe(true);
    // Pas de puces de sections : la liste en tient lieu.
    expect(wrapper.find('[data-test="settings-chips"]').exists()).toBe(false);

    $('[data-test="page-back"]')?.click();
    await settle();
    expect(router.currentRoute.value.name).toBe('settings');
  });

  it('mobile : section ouverte directement, le retour mène à la liste', async () => {
    setViewportWidth(412);
    const { router } = await open(settingsOf(), {}, '#section-notifications');
    expect(router.currentRoute.value.fullPath).toBe('/admin/settings/notifications');
    document.querySelector<HTMLElement>('[data-test="page-back"]')?.click();
    await settle();
    expect(router.currentRoute.value.name).toBe('settings');
    // Ancienne adresse depuis la liste (même route) : redirigée aussi.
    await router.push('/admin/settings#section-backup');
    await settle();
    expect(router.currentRoute.value.fullPath).toBe('/admin/settings/system/backup');
  });
});
