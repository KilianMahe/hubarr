// SPDX-License-Identifier: AGPL-3.0-or-later
// Design system commun (P5b.3) : rendu des composants partagés,
// geste « tirer pour rafraîchir », et garde-fou contre les classes
// utilitaires absentes de Vuetify 4 (cause des textes collés, P5b.1 Q1/Q2).

import { mount } from '@vue/test-utils';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { createPinia } from 'pinia';
import { h } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import BulkActionBar from '../src/components/ds/BulkActionBar.vue';
import FilterChips from '../src/components/ds/FilterChips.vue';
import MetaLine from '../src/components/ds/MetaLine.vue';
import PageHeader from '../src/components/ds/PageHeader.vue';
import PosterCard from '../src/components/ds/PosterCard.vue';
import SegmentedControl from '../src/components/ds/SegmentedControl.vue';
import ServiceDot from '../src/components/ds/ServiceDot.vue';
import StatTile from '../src/components/ds/StatTile.vue';
import StatusDot from '../src/components/ds/StatusDot.vue';
import { STATUS_COLORS, STATUS_KINDS } from '../src/components/ds/status';
import { pullDistance, PULL_THRESHOLD } from '../src/components/ds/pull';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { createHubarrVuetify } from '../src/app/plugins/vuetify';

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

  it('StatTile : libellé, valeur mono, détail teinté par la couleur', () => {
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
    expect(tile.find('.stat-tile__value').classes()).toContain('mono');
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

  it('PosterCard : point d’état et année sous l’affiche, qualité en info-bulle, progression, sélection', async () => {
    const card = mount(PosterCard, {
      global,
      props: {
        title: 'Archipel',
        subtitle: '2011',
        status: { label: 'Téléchargé', color: 'success' },
        quality: 'Bluray-1080p',
        progress: 42,
      },
    });
    // Plus de badge sur l'affiche : état et année dans la légende.
    expect(card.find('.poster-card__poster [data-test="status-chip"]').exists()).toBe(false);
    expect(card.get('.poster-card__meta [data-test="status-chip"]').text()).toBe('Téléchargé');
    expect(card.get('.poster-card__year').text()).toBe('2011');
    expect(card.find('[data-test="quality-chip"]').exists()).toBe(false);
    expect(card.get('button').attributes('title')).toBe('Archipel · 2011 · Bluray-1080p');
    expect(card.get('.poster-card__progress > span').attributes('style')).toContain('width: 42%');
    await card.find('button').trigger('click');
    expect(card.emitted('open')).toHaveLength(1);
    await card.setProps({ selectMode: true });
    expect(card.classes()).toContain('poster-card--dimmed');
    await card.find('button').trigger('click');
    expect(card.emitted('select')).toHaveLength(1);
    await card.setProps({ selected: true });
    expect(card.classes()).not.toContain('poster-card--dimmed');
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
