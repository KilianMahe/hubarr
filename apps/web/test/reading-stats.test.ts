// SPDX-License-Identifier: AGPL-3.0-or-later
// Statistiques de lecture BookOrbit (#527) : niveaux et grille de la carte de
// chaleur (semaines de lundi à dimanche, mois), tendance de la semaine ;
// onglet « Mon BookOrbit » de la page Activité (tuiles, histogramme, carte,
// état vide, erreur), widget de l'accueil (série, semaine, lien vers
// l'onglet) et carte de la clé personnelle du Profil.

import type { BookorbitReadingDay, BookorbitReadingStats } from '@hubarr/shared';
import { VueQueryPlugin, QueryClient } from '@tanstack/vue-query';
import { mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, type Component } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { i18n } from '../src/app/plugins/i18n';
import { createHubarrVuetify } from '../src/app/plugins/vuetify';
import { useSessionStore } from '../src/app/stores/session';
import ActivityReading from '../src/features/activity/ActivityReading.vue';
import {
  heatLevel,
  heatmapWeeks,
  monthStarts,
  weekTrend,
  weekdayIndex,
} from '../src/features/activity/reading-stats';
import BookorbitStatsCard from '../src/features/dashboard/cards/BookorbitStatsCard.vue';
import BookorbitKeyCard from '../src/features/profile/BookorbitKeyCard.vue';
import { ADMIN, bootstrapOf, fakeFetch, settle } from './helpers';

/** `count` jours consécutifs finissant le 13/12/2026 (un dimanche). */
function days(count: number, seconds: (index: number) => number = () => 0): BookorbitReadingDay[] {
  const end = Date.UTC(2026, 11, 13);
  return Array.from({ length: count }, (_, index) => {
    const value = seconds(index);
    return {
      day: new Date(end - (count - 1 - index) * 86_400_000).toISOString().slice(0, 10),
      seconds: value,
      sessions: value > 0 ? 1 : 0,
    };
  });
}

describe('carte de chaleur', () => {
  it('niveaux : quarts du jour le plus lu, un jour lu au moins au niveau 1', () => {
    expect(heatLevel(0, 3600)).toBe(0);
    expect(heatLevel(10, 3600)).toBe(1);
    expect(heatLevel(1800, 3600)).toBe(2);
    expect(heatLevel(2701, 3600)).toBe(4);
    expect(heatLevel(3600, 3600)).toBe(4);
    expect(heatLevel(60, 0)).toBe(0);
  });

  it('semaines de lundi à dimanche, première semaine complétée', () => {
    expect(weekdayIndex('2026-12-14')).toBe(0);
    expect(weekdayIndex('2026-12-13')).toBe(6);
    // Du mercredi 2 au dimanche 13 décembre : 2 semaines, 2 cases vides au début.
    const weeks = heatmapWeeks(days(12));
    expect(weeks).toHaveLength(2);
    expect(weeks[0]?.slice(0, 2)).toEqual([null, null]);
    expect(weeks[0]?.[2]?.day).toBe('2026-12-02');
    expect(weeks[1]?.[6]?.day).toBe('2026-12-13');
    expect(heatmapWeeks([])).toEqual([]);
  });

  it('mois : première colonne de chaque mois, sans nom écrasé au début', () => {
    const weeks = heatmapWeeks(days(365));
    expect(weeks).toHaveLength(53);
    const starts = monthStarts(weeks);
    // Du 14/12/2025 au 13/12/2026 : décembre, puis les douze mois de 2026.
    expect(starts.map((start) => start.month)).toEqual([11, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(starts.every((start, i) => i === 0 || start.week > (starts[i - 1]?.week ?? 0))).toBe(
      true,
    );
  });

  it('tendance de la semaine', () => {
    expect(weekTrend(150, 100)).toBe(50);
    expect(weekTrend(50, 100)).toBe(-50);
    expect(weekTrend(50, 0)).toBeNull();
  });
});

const STATS: BookorbitReadingStats = {
  books: { tracked: 6, started: 4, inProgress: 2, completed: 2 },
  meanProgress: 57.3,
  todaySeconds: 1500,
  weekSeconds: 12_600,
  previousWeekSeconds: 8400,
  currentStreak: 6,
  longestStreak: 9,
  activeDays: 120,
  days: days(365, (index) => ((364 - index) % 3 === 0 ? 1800 : 0)),
};

function mountWith(component: Component) {
  const pinia = createPinia();
  useSessionStore(pinia).hydrate(
    bootstrapOf({
      user: ADMIN,
      services: {
        states: { bookorbit: { configured: true, disabled: false } },
        instances: { radarr: [], sonarr: [] },
        sidebar: {},
      },
    }),
  );
  const blank = defineComponent({ render: () => null });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: blank },
      { path: '/activite/mon-bookorbit', name: 'activity-mine-bookorbit', component: blank },
    ],
  });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return mount(component, {
    attachTo: document.body,
    global: {
      plugins: [
        pinia,
        i18n,
        router,
        createHubarrVuetify().plugin,
        [VueQueryPlugin, { queryClient }],
      ],
    },
  });
}

describe('onglet « Mon BookOrbit »', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('tuiles, lecture par jour sur 30 jours, carte de chaleur de l’année', async () => {
    fakeFetch({ 'GET /api/activite/mon-bookorbit': () => ({ body: STATS }) });
    const wrapper = mountWith(ActivityReading);
    await settle();
    const tile = (key: string) => wrapper.find(`[data-tile="${key}"]`).text();
    expect(tile('today')).toContain('25m');
    expect(tile('week')).toContain('3h 30m');
    expect(tile('week')).toContain(
      i18n.global.t('activity.reading.tiles.trend', { percent: '+50' }),
    );
    expect(tile('streak')).toContain(i18n.global.t('activity.reading.days', { count: 6 }));
    expect(tile('streak')).toContain(i18n.global.t('activity.reading.tiles.record', { count: 9 }));
    expect(tile('completed')).toContain('2');
    expect(tile('progress')).toContain('57 %');
    expect(wrapper.find('[data-test="activity-reading-daily"]').exists()).toBe(true);
    const heatmap = wrapper.find('[data-test="reading-heatmap"]');
    expect(heatmap.attributes('role')).toBe('img');
    expect(heatmap.attributes('aria-label')).toBe(
      i18n.global.t('activity.reading.heatmap.label', { count: 120, longest: 9 }),
    );
    expect(heatmap.findAll('[data-day]')).toHaveLength(365);
    const today = heatmap.find('[data-day="2026-12-13"]');
    expect(today.attributes('data-level')).toBe('4');
    expect(heatmap.find('[data-day="2026-12-12"]').attributes('data-level')).toBe('0');
    wrapper.unmount();
  });

  it('aucune lecture sur l’année : état vide ; BookOrbit en panne : erreur', async () => {
    fakeFetch({
      'GET /api/activite/mon-bookorbit': () => ({
        body: { ...STATS, activeDays: 0, days: days(365) },
      }),
    });
    const empty = mountWith(ActivityReading);
    await settle();
    expect(empty.find('[data-test="activity-reading-empty"]').exists()).toBe(true);
    expect(empty.find('[data-test="reading-heatmap"]').exists()).toBe(false);
    empty.unmount();

    fakeFetch({
      'GET /api/activite/mon-bookorbit': () => ({
        status: 502,
        body: { code: 'UPSTREAM_UNAVAILABLE', service: 'bookorbit' },
      }),
    });
    const failed = mountWith(ActivityReading);
    await settle();
    expect(failed.find('[data-test="activity-reading-error"]').exists()).toBe(true);
    failed.unmount();
  });
});

describe('widget Statistiques de lecture', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('série et semaine, lecture par jour, lien vers l’onglet « Mon BookOrbit »', async () => {
    fakeFetch({ 'GET /api/activite/mon-bookorbit': () => ({ body: STATS }) });
    const wrapper = mountWith(BookorbitStatsCard);
    await settle();
    expect(wrapper.find('[data-test="bookorbit-stats-streak"]').text()).toContain(
      i18n.global.t('activity.reading.days', { count: 6 }),
    );
    expect(wrapper.find('[data-test="bookorbit-stats-week"]').text()).toContain('3h 30m');
    expect(wrapper.find('[data-test="bookorbit-stats-daily"]').exists()).toBe(true);
    const link = wrapper.find('[data-test="card-bookorbit-stats"] a');
    expect(link.attributes('href')).toBe('/activite/mon-bookorbit');
    wrapper.unmount();
  });
});

describe('carte BookOrbit du Profil', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  const NO_KEY = { hasKey: false, account: null, problem: null };

  it('sans clé : invitation ; clé refusée : message sous le champ, rien d’enregistré', async () => {
    const { calls } = fakeFetch({
      'GET /api/profil/bookorbit': () => ({ body: NO_KEY }),
      'POST /api/profil/bookorbit': () => ({
        status: 400,
        body: { code: 'BOOKORBIT_KEY_INVALID', service: 'bookorbit' },
      }),
    });
    const wrapper = mountWith(BookorbitKeyCard);
    await settle();
    expect(wrapper.find('[data-test="profile-bookorbit-account"]').text()).toBe(
      i18n.global.t('profile.bookorbit.no_key'),
    );
    expect(wrapper.find('[data-test="profile-bookorbit-remove"]').exists()).toBe(false);
    await wrapper.find('[data-test="profile-bookorbit-key"] input').setValue(' bok_wrong ');
    await wrapper.find('[data-test="profile-bookorbit-save"]').trigger('click');
    await settle();
    expect(calls.find((call) => call.method === 'POST')?.body).toEqual({ apiKey: 'bok_wrong' });
    expect(wrapper.text()).toContain(i18n.global.t('profile.bookorbit.invalid'));
    expect(calls.some((call) => call.url.endsWith('/api/bootstrap'))).toBe(false);
    wrapper.unmount();
  });

  it('clé acceptée : compte BookOrbit affiché, menu relu ; « Retirer la clé »', async () => {
    const saved = { hasKey: true, account: 'Reader', problem: null };
    const { calls } = fakeFetch({
      'GET /api/profil/bookorbit': () => ({ body: NO_KEY }),
      'POST /api/profil/bookorbit': () => ({ body: saved }),
      'POST /api/profil/bookorbit/delete': () => ({ body: NO_KEY }),
      'GET /api/bootstrap': () => ({
        body: bootstrapOf({
          user: ADMIN,
          services: {
            states: { bookorbit: { configured: true, disabled: false } },
            instances: { radarr: [], sonarr: [] },
            sidebar: {},
            bookorbitPersonal: true,
            myBookorbit: true,
          },
        }),
      }),
    });
    const wrapper = mountWith(BookorbitKeyCard);
    await settle();
    await wrapper.find('[data-test="profile-bookorbit-key"] input').setValue('bok_mine');
    await wrapper.find('[data-test="profile-bookorbit-save"]').trigger('click');
    await settle();
    expect(wrapper.find('[data-test="profile-bookorbit-account"]').text()).toBe(
      i18n.global.t('profile.bookorbit.linked_to', { name: 'Reader' }),
    );
    expect(calls.some((call) => call.url.endsWith('/api/bootstrap'))).toBe(true);
    expect(
      (wrapper.find('[data-test="profile-bookorbit-key"] input').element as HTMLInputElement).value,
    ).toBe('');

    await wrapper.find('[data-test="profile-bookorbit-remove"]').trigger('click');
    await settle();
    expect(calls.some((call) => call.url.endsWith('/api/profil/bookorbit/delete'))).toBe(true);
    expect(wrapper.find('[data-test="profile-bookorbit-account"]').text()).toBe(
      i18n.global.t('profile.bookorbit.no_key'),
    );
    wrapper.unmount();
  });

  it('clé enregistrée que BookOrbit refuse désormais : avertissement', async () => {
    fakeFetch({
      'GET /api/profil/bookorbit': () => ({
        body: { hasKey: true, account: null, problem: 'invalid_key' },
      }),
    });
    const wrapper = mountWith(BookorbitKeyCard);
    await settle();
    expect(wrapper.find('[data-test="profile-bookorbit-account"]').text()).toBe(
      i18n.global.t('profile.bookorbit.key_refused'),
    );
    expect(wrapper.find('[data-test="profile-bookorbit-remove"]').exists()).toBe(true);
    wrapper.unmount();
  });
});
