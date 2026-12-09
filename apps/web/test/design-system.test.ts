// SPDX-License-Identifier: AGPL-3.0-or-later
// Design system commun (P5b.3, design/cinema/DESIGN.md §5) : rendu des
// composants partagés, défauts Vuetify,
// geste « tirer pour rafraîchir », et garde-fou contre les classes
// utilitaires absentes de Vuetify 4 (cause des textes collés, P5b.1 Q1/Q2).

import { mount } from '@vue/test-utils';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { createPinia } from 'pinia';
import { h, nextTick } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import BulkActionBar from '../src/components/ds/BulkActionBar.vue';
import ExtendedFab from '../src/components/ds/ExtendedFab.vue';
import FilterChips from '../src/components/ds/FilterChips.vue';
import MetaLine from '../src/components/ds/MetaLine.vue';
import PageHeader from '../src/components/ds/PageHeader.vue';
import PosterCard from '../src/components/ds/PosterCard.vue';
import SegmentedControl from '../src/components/ds/SegmentedControl.vue';
import ServiceDot from '../src/components/ds/ServiceDot.vue';
import SettingRow from '../src/components/ds/SettingRow.vue';
import SettingsCard from '../src/components/ds/SettingsCard.vue';
import StatTile from '../src/components/ds/StatTile.vue';
import StatusChip from '../src/components/ds/StatusChip.vue';
import StatusDot from '../src/components/ds/StatusDot.vue';
import ToggleChips from '../src/components/ds/ToggleChips.vue';
import QualityChip from '../src/components/ds/QualityChip.vue';
import { progressColor } from '../src/components/ds/progress';
import ResponsiveDialog from '../src/components/ResponsiveDialog.vue';
import RouteTabs from '../src/components/RouteTabs.vue';
import SettingsSectionHead from '../src/features/settings/SettingsSectionHead.vue';
import SubPageHead from '../src/components/ds/SubPageHead.vue';
import { setViewportWidth } from './helpers';
import {
  BADGE_TONES,
  OVERLAY_BADGE,
  STATUS_COLORS,
  STATUS_KINDS,
  badgeTone,
} from '../src/components/ds/status';
import { LIGHT_PALETTE } from '@hubarr/shared';
import { pullDistance, PULL_THRESHOLD } from '../src/components/ds/pull';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { COMPONENT_DEFAULTS, createHubarrVuetify } from '../src/app/plugins/vuetify';

const vuetify = createHubarrVuetify();
const global = { plugins: [i18n, vuetify.plugin] };

beforeAll(async () => {
  await setLocale('fr');
});

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(vue|ts)$/.test(name) ? [path] : [];
  });
}

describe('design system', () => {
  it('aucune classe de gouttière inexistante (Vuetify 4 : gc-*, gr-*)', () => {
    const offenders = sources(join(__dirname, '../src')).filter((file) =>
      /\bga-[xy]-\d/.test(readFileSync(file, 'utf8')),
    );
    expect(offenders).toEqual([]);
  });

  it('chaque dialogue a la croix de fermeture commune (`DialogTitle` ou `dialog-close`)', () => {
    // Dialogues construits à la main (hors `ResponsiveDialog`, qui l'intègre).
    const offenders = sources(join(__dirname, '../src'))
      .filter((file) => file.endsWith('.vue'))
      .filter((file) => {
        const code = readFileSync(file, 'utf8');
        const opens = /<v-dialog\b|<v-bottom-sheet\b|VBottomSheet : VDialog/.test(code);
        return opens && !/<DialogTitle\b|data-test="dialog-close"|<TmdbDetailBody\b/.test(code);
      });
    expect(offenders).toEqual([]);
  });

  it('une fenêtre à onglets passe par `ResponsiveDialog` (hauteur fixe, slot `tabs`)', () => {
    const offenders = sources(join(__dirname, '../src'))
      .filter((file) => file.endsWith('.vue'))
      .filter((file) => {
        const code = readFileSync(file, 'utf8');
        return /<v-dialog\b|<v-bottom-sheet\b/.test(code) && /<v-tabs\b/.test(code);
      });
    expect(offenders).toEqual([]);
  });

  it('administration des services (lot 14C-2) : ni style inline, ni `v-chip`, tableaux en carte', () => {
    const src = join(__dirname, '../src');
    const files = [
      ...sources(join(src, 'features/arr-admin')),
      ...sources(join(src, 'features/prowlarr/views')),
      join(src, 'components/ArrSystemView.vue'),
      join(src, 'components/ServerPanel.vue'),
    ].filter((file) => file.endsWith('.vue'));
    const offenders = files.filter((file) => {
      const code = readFileSync(file, 'utf8');
      return /\sstyle="|<v-chip\b|<v-card variant="flat" border/.test(code);
    });
    expect(offenders).toEqual([]);
  });

  it('Musique, Livres et Sous-titres (lot 14C-3) : ni style inline, ni `v-chip`', () => {
    const src = join(__dirname, '../src');
    const files = [
      ...sources(join(src, 'features/music')),
      ...sources(join(src, 'features/books')),
      ...sources(join(src, 'features/bazarr')),
    ].filter((file) => file.endsWith('.vue'));
    const offenders = files.filter((file) => {
      const code = readFileSync(file, 'utf8');
      return /\sstyle="|<v-chip\b|<v-card variant="flat" border/.test(code);
    });
    expect(offenders).toEqual([]);
  });

  it('Seerr hors demandes et Découverte (lot 14C-4) : ni style inline, ni `v-chip`', () => {
    const src = join(__dirname, '../src');
    const files = [
      ...sources(join(src, 'features/seerr/views')),
      ...[
        'CollectionsView',
        'CollectionSheet',
        'WatchlistView',
        'TmdbDetailDialog',
        'TmdbDetailBody',
        'PersonSheet',
        'SeerrRequestDialog',
        'DiscoverPoster',
        'MediaCard',
      ].map((name) => join(src, `features/discover/${name}.vue`)),
    ].filter((file) => file.endsWith('.vue'));
    const offenders = files.filter((file) => {
      const code = readFileSync(file, 'utf8');
      return /\sstyle="|<v-chip\b|<v-card variant="flat" border/.test(code);
    });
    expect(offenders).toEqual([]);
  });

  it('MetaLine : un séparateur entre chaque élément', () => {
    const wrapper = mount(MetaLine, {
      global,
      slots: { default: () => [h('span', 'a'), h('span', 'b'), h('span', 'c')] },
    });
    expect(wrapper.classes()).toContain('meta-line');
    expect(wrapper.findAll('.meta-line__items > span')).toHaveLength(3);
  });

  it('StatTile : bouton seulement si cliquable, état pressé', async () => {
    const plain = mount(StatTile, { global, props: { value: 4, label: 'Total' } });
    expect((plain.element as HTMLElement).tagName).toBe('DIV');
    expect(plain.find('[data-test="stat-tile-detail"]').exists()).toBe(false);
    const tile = mount(StatTile, {
      global,
      props: { value: 1, label: 'Pause', clickable: true, active: true, unit: 'Go' },
    });
    expect((tile.element as HTMLElement).tagName).toBe('BUTTON');
    expect(tile.attributes('aria-pressed')).toBe('true');
    expect(tile.text()).toContain('Go');
    await tile.trigger('click');
    expect(tile.emitted('click')).toHaveLength(1);
  });

  it('StatTile : libellé, valeur en chiffres tabulaires, détail teinté par la couleur', () => {
    const tile = mount(StatTile, {
      global,
      props: { value: 2, label: "Files d'attente", detail: '1 import bloqué', color: 'warning' },
    });
    const parts = tile.findAll('.stat-tile > span');
    expect(parts.map((part) => part.classes()[0])).toEqual([
      'stat-tile__label',
      'stat-tile__value',
      'stat-tile__detail',
    ]);
    expect(tile.find('.stat-tile__value').classes()).toContain('num');
    expect(tile.find('.stat-tile__dot').attributes('aria-hidden')).toBe('true');
    expect(tile.get('[data-test="stat-tile-detail"]').text()).toBe('1 import bloqué');
    expect(tile.attributes('style')).toContain('--stat-color: rgb(var(--v-theme-warning))');
  });

  it('ServiceDot : couleur de repère du service, ou couleur imposée, décoratif', () => {
    const dot = mount(ServiceDot, { global, props: { service: 'radarr' } });
    expect(dot.attributes('aria-hidden')).toBe('true');
    expect(dot.attributes('style')).toContain('--dot-color: #f5c518');
    expect(dot.attributes('style')).toContain('--dot-size: 8px');
    const custom = mount(ServiceDot, { global, props: { color: '#a78bfa', size: 10 } });
    expect(custom.attributes('style')).toContain('--dot-color: #a78bfa');
    expect(custom.attributes('style')).toContain('--dot-size: 10px');
  });

  it('StatusDot : point et libellé, couleur de l’état ou imposée', () => {
    expect(Object.keys(STATUS_COLORS).sort()).toEqual([...STATUS_KINDS].sort());
    const missing = mount(StatusDot, { global, props: { status: 'missing', label: 'Manquant' } });
    expect(missing.text()).toBe('Manquant');
    expect(missing.attributes('data-status')).toBe('missing');
    expect(missing.attributes('style')).toContain('rgb(var(--v-theme-warning))');
    expect(missing.find('.status-dot__point').attributes('aria-hidden')).toBe('true');
    const online = mount(StatusDot, { global, props: { label: 'En ligne', color: 'success' } });
    expect(online.attributes('style')).toContain('rgb(var(--v-theme-success))');
  });

  it('SegmentedControl : groupe nommé, segments aria-pressed, choix unique', async () => {
    const control = mount(SegmentedControl, {
      global,
      props: {
        modelValue: 'month',
        ariaLabel: 'Vue',
        options: [
          { value: 'month', label: 'Mois' },
          { value: 'week', label: 'Semaine', dataTest: 'view-week' },
          { value: 'list', icon: 'list', ariaLabel: 'Liste' },
        ],
      },
    });
    expect(control.attributes('role')).toBe('group');
    expect(control.attributes('aria-label')).toBe('Vue');
    const buttons = control.findAll('button');
    expect(buttons.map((b) => b.attributes('aria-pressed'))).toEqual(['true', 'false', 'false']);
    expect(buttons[2]?.attributes('aria-label')).toBe('Liste');
    await buttons[0]?.trigger('click');
    expect(control.emitted('update:modelValue')).toBeUndefined();
    await control.get('[data-test="view-week"]').trigger('click');
    expect(control.emitted('update:modelValue')).toEqual([['week']]);
    expect(control.classes()).not.toContain('segmented--large');
    await control.setProps({ size: 'large' });
    expect(control.classes()).toContain('segmented--large');
  });

  it('PageHeader : fil d’Ariane, pastille, titre, méta et actions', async () => {
    // L'en-tête lit la route (onglets du service, retour) et la session.
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/', name: 'home', component: { render: () => null } }],
    });
    await router.push('/');
    const header = mount(PageHeader, {
      global: { plugins: [...global.plugins, router, createPinia()] },
      props: { service: 'radarr', title: 'Radarr', subtitle: '12 films' },
      slots: { breadcrumb: () => 'Films', default: () => h('button', 'Ajouter') },
    });
    expect(header.get('h1').text()).toContain('Radarr');
    expect(header.find('.page-header__breadcrumb').text()).toBe('Films');
    expect(header.find('.page-header__meta').text()).toBe('12 films');
    expect(header.find('.page-header__actions button').text()).toBe('Ajouter');
  });

  it('RouteTabs (segmenté) : liens sans icône, libellé court, nom complet, page courante', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', name: 'radarr', component: { render: () => null } },
        { path: '/queue', name: 'radarr-queue', component: { render: () => null } },
      ],
    });
    await router.push('/queue');
    const tabs = mount(RouteTabs, {
      global: { plugins: [...global.plugins, router] },
      props: {
        items: [
          { labelKey: 'media.nav.films', icon: 'films', to: { name: 'radarr' } },
          {
            labelKey: 'media.queue_page.title',
            shortLabelKey: 'media.queue_page.short',
            icon: 'queue',
            to: { name: 'radarr-queue' },
          },
        ],
      },
    });
    expect(tabs.findAll('.v-icon')).toHaveLength(0);
    const queue = tabs.findAll('a')[1];
    expect(queue?.text()).toBe('File');
    expect(queue?.attributes('aria-label')).toBe("File d'attente");
    expect(queue?.attributes('aria-current')).toBe('page');
  });

  it('ExtendedFab : pilule libellée, compteur dans le nom accessible, clic', async () => {
    const fab = mount(ExtendedFab, {
      global,
      props: { icon: 'tune', label: 'Filtrer · Trier', count: 2, testId: 'fab' },
    });
    expect(fab.text()).toContain('Filtrer · Trier');
    expect(fab.get('.extended-fab__count').text()).toBe('2');
    expect(fab.attributes('aria-label')).toContain('2');
    await fab.trigger('click');
    expect(fab.emitted('click')).toHaveLength(1);
    await fab.setProps({ count: 0 });
    expect(fab.find('.extended-fab__count').exists()).toBe(false);
    expect(fab.attributes('aria-label')).toBeUndefined();
  });

  it('PosterCard : badge d’état sur l’affiche, titre et sous-titre dessous, qualité en info-bulle, progression, sélection', async () => {
    const card = mount(PosterCard, {
      global,
      props: {
        title: 'Archipel',
        subtitle: '2011',
        status: { label: 'Téléchargé', color: 'success' },
        quality: 'Bluray-1080p',
        progress: 42,
      },
      slots: { badges: () => h('span', { class: 'sub-badge' }, 'ST') },
    });
    // Badge clair en haut à gauche de l'affiche, plus de ligne d'état dessous.
    const badge = card.get('.poster-card__poster [data-test="status-chip"]');
    expect(badge.text()).toBe('Téléchargé');
    expect(badge.classes()).toContain('status-chip--overlay');
    expect(badge.attributes('data-tone')).toBe('success');
    expect(card.get('.poster-card__title').text()).toBe('Archipel');
    expect(card.get('.poster-card__subtitle').text()).toBe('2011');
    expect(card.find('[data-test="quality-chip"]').exists()).toBe(false);
    expect(card.get('.poster-card__badges .sub-badge').text()).toBe('ST');
    expect(card.get('button').attributes('title')).toBe('Archipel · 2011 · Bluray-1080p');
    expect(card.get('.poster-card__progress > span').attributes('style')).toContain('width: 42%');
    await card.find('button').trigger('click');
    expect(card.emitted('open')).toHaveLength(1);
    await card.setProps({ selectMode: true });
    expect(card.classes()).toContain('poster-card--dimmed');
    // En sélection, ni badges ni action : la coche les remplace.
    expect(card.find('.poster-card__badges').exists()).toBe(false);
    await card.find('button').trigger('click');
    expect(card.emitted('select')).toHaveLength(1);
    await card.setProps({ selected: true });
    expect(card.classes()).not.toContain('poster-card--dimmed');
    // Mur : point d'état sur l'affiche, sans légende.
    await card.setProps({ selectMode: false, compact: true });
    expect(card.find('[data-test="status-chip"]').exists()).toBe(false);
    expect(card.get('.poster-card__dot').attributes('aria-label')).toBe('Téléchargé');
    expect(card.find('.poster-card__caption').exists()).toBe(false);
  });

  it('FilterChips : onglets ou puces, boutons pressés, compteur des manquants en orange', async () => {
    const chips = mount(FilterChips, {
      global,
      props: {
        modelValue: 'all',
        variant: 'tabs',
        warnValue: 'missing',
        label: 'Statut',
        testPrefix: 'status',
        options: [
          { value: 'all', label: 'Tous', count: 12 },
          { value: 'missing', label: 'Manquants', count: 4 },
        ],
      },
    });
    expect(chips.attributes('role')).toBe('group');
    expect(chips.classes()).toContain('filter-chips--tabs');
    expect(chips.get('[data-test="status-all"]').attributes('aria-pressed')).toBe('true');
    expect(chips.get('[data-test="status-missing"] .filter-chips__count').classes()).toContain(
      'filter-chips__count--warn',
    );
    await chips.get('[data-test="status-missing"]').trigger('click');
    expect(chips.emitted('update:modelValue')).toEqual([['missing']]);
    // Puces : compteur collé au libellé, sans séparateur (« Tous 12 »).
    await chips.setProps({ variant: 'chips' });
    expect(chips.get('[data-test="status-all"] .filter-chips__count').text()).toBe('12');
    expect(chips.get('[data-test="status-all"]').text()).toBe('Tous12');
    // Point de couleur (repère d'un service), décoratif, à la place d'une icône.
    await chips.setProps({
      options: [
        { value: 'all', label: 'Tous' },
        { value: 'missing', label: 'Films', dot: '#ff9900' },
      ],
    });
    expect(chips.find('[data-test="status-all"] .filter-chips__dot').exists()).toBe(false);
    const dot = chips.get('[data-test="status-missing"] .filter-chips__dot');
    expect(dot.attributes('aria-hidden')).toBe('true');
    expect(dot.attributes('style')).toContain('background');
  });

  it('ToggleChips : choix multiple, boutons pressés, coche sur les puces cochées', async () => {
    const chips = mount(ToggleChips, {
      global,
      props: {
        modelValue: ['radarr'],
        label: 'Services',
        options: [
          { value: 'radarr', label: 'Radarr', dataTest: 'chip-radarr' },
          { value: 'sonarr', label: 'Sonarr', dataTest: 'chip-sonarr' },
        ],
      },
    });
    expect(chips.attributes('role')).toBe('group');
    expect(chips.attributes('aria-label')).toBe('Services');
    expect(chips.get('[data-test="chip-radarr"]').attributes('aria-pressed')).toBe('true');
    expect(chips.find('[data-test="chip-radarr"] .v-icon').exists()).toBe(true);
    expect(chips.get('[data-test="chip-sonarr"]').attributes('aria-pressed')).toBe('false');
    expect(chips.find('[data-test="chip-sonarr"] .v-icon').exists()).toBe(false);
    await chips.get('[data-test="chip-sonarr"]').trigger('click');
    expect(chips.emitted('update:modelValue')?.at(-1)).toEqual([['radarr', 'sonarr']]);
    await chips.setProps({ modelValue: ['radarr', 'sonarr'] });
    await chips.get('[data-test="chip-radarr"]').trigger('click');
    expect(chips.emitted('update:modelValue')?.at(-1)).toEqual([['sonarr']]);
  });

  it('SettingRow et SettingsCard : titre, aide reliés au contrôle, variante en ligne', () => {
    const row = mount(SettingRow, {
      global,
      props: { title: 'Thème', help: 'Propre au navigateur' },
      slots: {
        default: `<template #default="{ labelId, helpId }"><input data-test="ctl" :aria-labelledby="labelId" :aria-describedby="helpId" /></template>`,
      },
    });
    const input = row.get('[data-test="ctl"]');
    expect(row.get(`#${input.attributes('aria-labelledby') ?? ''}`).text()).toBe('Thème');
    expect(row.get(`#${input.attributes('aria-describedby') ?? ''}`).text()).toBe(
      'Propre au navigateur',
    );
    expect(row.classes()).not.toContain('hb-setting-row--inline');

    const bare = mount(SettingRow, {
      global,
      props: { title: 'Toasts', inline: true },
      slots: {
        default: `<template #default="{ helpId }"><span data-test="help">{{ String(helpId) }}</span></template>`,
      },
    });
    expect(bare.classes()).toContain('hb-setting-row--inline');
    expect(bare.find('.hb-setting-row__help').exists()).toBe(false);
    expect(bare.get('[data-test="help"]').text()).toBe('undefined');

    const card = mount(SettingsCard, {
      global,
      props: { title: 'Général', icon: 'M0 0', description: 'Préférences', danger: true },
      slots: { default: '<p>contenu</p>', actions: '<button>Tout afficher</button>' },
    });
    const heading = card.get('h3');
    expect(card.attributes('aria-labelledby')).toBe(heading.attributes('id'));
    expect(heading.text()).toBe('Général');
    expect(card.classes()).toContain('hb-settings-card--danger');
    expect(card.get('.hb-settings-card__actions').text()).toBe('Tout afficher');
    expect(card.get('.hb-settings-card__description').text()).toBe('Préférences');
  });

  it('SubPageHead : titre de section, compteur facultatif, actions seulement si fournies', () => {
    const full = mount(SubPageHead, {
      global,
      props: { title: 'Historique', count: 0, titleTest: 'page-title' },
      slots: { default: '<button>Filtrer</button>' },
    });
    expect(full.get('h2.hb-section-title').text()).toBe('Historique');
    expect(full.get('h2').attributes('data-test')).toBe('page-title');
    // 0 est un compteur valable ; `null` le masque.
    expect(full.get('.hb-count').text()).toBe('0');
    expect(full.get('.hb-toolbar__controls').text()).toBe('Filtrer');

    const bare = mount(SubPageHead, { global, props: { title: 'Prochains', count: null } });
    expect(bare.find('.hb-count').exists()).toBe(false);
    expect(bare.find('.hb-toolbar__controls').exists()).toBe(false);
  });

  it('SettingsSectionHead : titre sur PC seulement, description et actions', () => {
    const width = window.innerWidth;
    const pc = mount(SettingsSectionHead, {
      global,
      props: { title: 'Utilisateurs', description: 'Comptes' },
      slots: { actions: '<button>Ajouter</button>' },
    });
    expect(pc.get('h2').text()).toBe('Utilisateurs');
    expect(pc.get('.hb-section-head__description').text()).toBe('Comptes');
    expect(pc.get('.hb-section-head__actions').text()).toBe('Ajouter');

    // Mobile : le titre de la page est déjà le nom de la section ; sans
    // description ni action, l'en-tête disparaît.
    setViewportWidth(390);
    try {
      const mobile = createHubarrVuetify();
      const plugins = { plugins: [i18n, mobile.plugin] };
      const described = mount(SettingsSectionHead, {
        global: plugins,
        props: { title: 'Utilisateurs', description: 'Comptes' },
      });
      expect(described.find('h2').exists()).toBe(false);
      expect(described.get('.hb-section-head__description').text()).toBe('Comptes');
      const bare = mount(SettingsSectionHead, { global: plugins, props: { title: 'Journaux' } });
      expect(bare.find('.hb-section-head').exists()).toBe(false);
    } finally {
      setViewportWidth(width);
    }
  });

  it('ResponsiveDialog `fullscreen` : plein écran et pied fixe sur mobile, carte nommée', async () => {
    const width = window.innerWidth;
    setViewportWidth(390);
    try {
      const mobile = createHubarrVuetify();
      const wrapper = mount(ResponsiveDialog, {
        global: { plugins: [i18n, mobile.plugin] },
        props: { modelValue: true, title: 'Compte', fullscreen: true, dataTest: 'user-dialog' },
        slots: { default: '<p>corps</p>', actions: '<button>Enregistrer</button>' },
        attachTo: document.body,
      });
      await nextTick();
      await nextTick();
      const card = document.querySelector('[data-test="user-dialog"]');
      expect(card).not.toBeNull();
      expect(card?.closest('.v-dialog--fullscreen')).not.toBeNull();
      expect(card?.closest('.v-bottom-sheet')).toBeNull();
      expect(card?.querySelector('.dialog-title--large')?.textContent).toContain('Compte');
      expect(card?.querySelector('.responsive-dialog__actions--mobile')?.textContent).toContain(
        'Enregistrer',
      );
      wrapper.unmount();
    } finally {
      setViewportWidth(width);
    }
  });

  it('StatusChip : badge à point et libellé, tons, version sur affiche et petite taille', () => {
    expect(BADGE_TONES).toEqual(['success', 'warning', 'error', 'info', 'neutral']);
    expect(badgeTone('success')).toBe('success');
    expect(badgeTone('primary')).toBe('info');
    expect(badgeTone('faint')).toBe('neutral');
    expect(badgeTone(undefined)).toBe('neutral');
    // Chaque couleur d'état a un ton de badge.
    for (const color of Object.values(STATUS_COLORS)) {
      expect(BADGE_TONES).toContain(badgeTone(color));
    }
    const chip = mount(StatusChip, { global, props: { label: 'Manquant', color: 'warning' } });
    expect(chip.text()).toBe('Manquant');
    expect(chip.classes()).toContain('status-chip--warning');
    expect(chip.find('.status-chip__dot').attributes('aria-hidden')).toBe('true');
    expect(chip.attributes('style')).toBeUndefined();
    const overlay = mount(StatusChip, {
      global,
      props: { label: 'Téléchargé', color: 'success', overlay: true, size: 'small' },
    });
    expect(overlay.classes()).toEqual(
      expect.arrayContaining(['status-chip--overlay', 'status-chip--small']),
    );
    // Badge clair quel que soit le thème : couleurs de la variante claire.
    const style = overlay.attributes('style') ?? '';
    expect(style).toContain(`--badge-bg: ${LIGHT_PALETTE.surface}`);
    expect(style).toContain(`--badge-fg: ${LIGHT_PALETTE.text}`);
    expect(style).toContain(`--badge-dot: ${LIGHT_PALETTE.success}`);
    expect(OVERLAY_BADGE.dots.neutral).toBe(LIGHT_PALETTE.textFaint);
    // Affiches TMDB : « En bibliothèque » teinté de vert, « Absent » reste blanc.
    const tinted = (color: string) =>
      mount(StatusChip, {
        global,
        props: { label: 'x', color, overlay: true, tinted: true },
      }).attributes('style') ?? '';
    expect(tinted('success')).toContain(`--badge-bg: ${LIGHT_PALETTE.successSoft}`);
    expect(tinted('success')).toContain(`--badge-fg: ${LIGHT_PALETTE.success}`);
    expect(tinted('neutral')).toContain(`--badge-bg: ${LIGHT_PALETTE.surface}`);
  });

  it('QualityChip : badge neutre, nom complet en info-bulle', () => {
    const chip = mount(QualityChip, { global, props: { quality: 'Bluray-1080p' } });
    expect(chip.text()).toBe('Bluray-1080p');
    expect(chip.attributes('title')).toBe('Bluray-1080p');
    expect(chip.classes()).not.toContain('quality-chip--overlay');
  });

  it('défauts Vuetify : interrupteur, cases, progression et onglets à l’accent', () => {
    expect(COMPONENT_DEFAULTS.VSwitch).toEqual({ inset: true, color: 'primary', flat: true });
    expect(COMPONENT_DEFAULTS.VCheckbox.color).toBe('primary');
    expect(COMPONENT_DEFAULTS.VCheckboxBtn.color).toBe('primary');
    expect(COMPONENT_DEFAULTS.VProgressLinear).toEqual({
      color: 'primary',
      height: 8,
      rounded: true,
    });
    expect(COMPONENT_DEFAULTS.VTabs.sliderColor).toBe('primary');
    expect(COMPONENT_DEFAULTS.VTextField).toEqual({ variant: 'outlined', density: 'compact' });
    expect(progressColor('active')).toBe('primary');
    expect(progressColor('done')).toBe('success');
    expect(progressColor('warning')).toBe('warning');
    expect(progressColor('error')).toBe('error');
  });

  it('BulkActionBar : compteur pluriel et sortie', async () => {
    const bar = mount(BulkActionBar, { global, props: { count: 3 } });
    expect(bar.find('[data-test="bulk-count"]').text()).toBe('3 sélectionnés');
    await bar.find('[data-test="bulk-clear"]').trigger('click');
    expect(bar.emitted('clear')).toHaveLength(1);
  });

  it('tirer pour rafraîchir : amorti, plafonné, rien vers le haut', () => {
    expect(pullDistance(-40)).toBe(0);
    expect(pullDistance(60)).toBe(30);
    expect(pullDistance(PULL_THRESHOLD * 2)).toBe(PULL_THRESHOLD);
    expect(pullDistance(1000)).toBe(96);
  });
});
