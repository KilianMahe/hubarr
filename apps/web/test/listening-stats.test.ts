// SPDX-License-Identifier: AGPL-3.0-or-later
// « Mon Audiobookshelf » (#619) : onglet d'Activité (tuiles et période avec
// le vocabulaire de l'écoute, sans objectif ni abandons, écoutes en cours,
// livres terminés par mois, fiche d'un livre), état vide et erreur, widget
// de l'accueil et carte de la clé personnelle du Profil.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import type { Router } from 'vue-router';
import { setLocale } from '../src/app/plugins/i18n';
import ActivityListening from '../src/features/activity/ActivityListening.vue';
import { finishedByMonth } from '../src/features/activity/listening-stats';
import PersonalStatsCard from '../src/features/dashboard/cards/PersonalStatsCard.vue';
import PersonalKeyCard from '../src/features/profile/PersonalKeyCard.vue';
import { ADMIN, fakeFetch, settle } from './helpers';
import {
  HISTORY,
  IN_PROGRESS,
  LISTENING_PERIOD,
  LISTENING_STATS,
  PERSONAL_LISTENER,
} from './listening-fixtures';
import { mountWith, tr } from './reading-fixtures';

const BASE = '/api/activite/mon-audiobookshelf';

function routes(overrides: Record<string, () => { status?: number; body?: unknown }> = {}) {
  return fakeFetch({
    [`GET ${BASE}`]: () => ({ body: LISTENING_STATS }),
    [`GET ${BASE}/periode`]: () => ({ body: LISTENING_PERIOD }),
    [`GET ${BASE}/en-cours`]: () => ({ body: IN_PROGRESS }),
    [`GET ${BASE}/historique`]: () => ({ body: HISTORY }),
    ...overrides,
  });
}

describe('onglet « Mon Audiobookshelf »', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('tuiles et période avec le vocabulaire de l’écoute, sans objectif ni abandons', async () => {
    const { calls } = routes();
    const wrapper = mountWith(ActivityListening);
    await settle();
    const tile = (key: string) =>
      wrapper.find(`[data-test="activity-reading-tiles"] [data-tile="${key}"]`).text();
    expect(tile('today')).toContain('20m');
    expect(tile('week')).toContain(tr('activity.reading.tiles.trend', { percent: '-25' }));
    expect(tile('active_days')).toContain(
      tr('activity.reading.tiles.active_days', { medium: 'listening' }),
    );
    expect(tile('completed')).toContain(tr('activity.reading.tiles.in_progress', { count: 3 }));
    expect(tile('progress')).toContain('42 %');
    expect(wrapper.find('[data-test="activity-reading-daily"]').text()).toContain(
      tr('activity.reading.daily', { days: 30, medium: 'listening' }),
    );
    expect(calls.find((call) => call.url.includes(`${BASE}/periode`))?.url).toContain(
      '?period=last-12-months',
    );

    const summary = (key: string) =>
      wrapper.find(`[data-test="activity-reading-summary"] [data-tile="${key}"]`).text();
    expect(summary('total')).toContain(
      tr('activity.reading.summary.total', { medium: 'listening' }),
    );
    // Pas de période d'avant : pas de tendance ; pas d'objectif.
    expect(summary('total')).not.toContain('%');
    expect(summary('finished')).toBe(`${tr('activity.reading.summary.finished')}5`);
    expect(wrapper.find('[data-test="reading-heatmap"]').attributes('aria-label')).toBe(
      tr('activity.reading.heatmap.label', {
        period: tr('activity.reading.period.rolling'),
        count: 80,
        longest: 11,
        medium: 'listening',
      }),
    );
    expect(wrapper.find('[data-test="activity-reading-rhythm"]').text()).toContain(
      tr('activity.reading.rhythm.title', { medium: 'listening' }),
    );
    // Libellé du moment le plus actif : celui de l'écoute.
    await setLocale('fr');
    await nextTick();
    expect(wrapper.find('[data-test="reading-rhythm-peak"]').text()).toMatch(
      /^Moment le plus écouté : \S+ vers 21 h$/,
    );
    await setLocale('en');
    expect(wrapper.find('[data-test="activity-reading-genres"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="activity-reading-stops"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it('écoutes en cours : cinq puis toutes ; un livre ouvre sa fiche', async () => {
    routes();
    const wrapper = mountWith(ActivityListening);
    await settle();
    const card = () => wrapper.find('[data-test="activity-listening-in-progress"]');
    expect(card().findAll('[data-test="listening-in-progress-book"]')).toHaveLength(5);
    const cover = card().find('[data-book="wayfarers"] img');
    expect(cover.attributes('src')).toContain(
      'api/activite/mon-audiobookshelf/livres/wayfarers/couverture?t=1797',
    );
    await card().find('[data-test="listening-in-progress-toggle"]').trigger('click');
    expect(card().findAll('[data-test="listening-in-progress-book"]')).toHaveLength(6);
    await card().find('[data-book="wayfarers"] button').trigger('click');
    await settle();
    const router = (wrapper.vm as unknown as { $router: Router }).$router;
    expect(router.currentRoute.value.fullPath).toBe('/livres/audiobookshelf/wayfarers');
    wrapper.unmount();
  });

  it('livres terminés par mois de fin, durée et temps d’écoute', async () => {
    routes();
    const wrapper = mountWith(ActivityListening);
    await settle();
    const months = wrapper.findAll('[data-test="listening-history-month"]');
    expect(months.map((month) => month.attributes('data-month'))).toEqual(['2026-12', '2026-11']);
    expect(months[0]?.text()).toContain(tr('activity.listening.history.books', { count: 2 }));
    const first = months[0]?.find('[data-test="listening-history-book"]');
    expect(first?.text()).toContain('Finished dec-2');
    expect(first?.text()).toContain(
      tr('activity.listening.history.duration', { duration: '10h 00m' }),
    );
    expect(first?.text()).toContain(
      tr('activity.listening.history.listened', { duration: '8h 20m' }),
    );
    expect(wrapper.find('[data-test="listening-history-more"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it('niveau personnel : lignes passives, sans fiche', async () => {
    routes();
    const wrapper = mountWith(ActivityListening, PERSONAL_LISTENER);
    await settle();
    const row = wrapper.find('[data-test="listening-in-progress-book"][data-book="wayfarers"]');
    expect(row.find('button').exists()).toBe(false);
    wrapper.unmount();
  });

  it('aucune écoute : état vide ; Audiobookshelf injoignable : erreur', async () => {
    routes({
      [`GET ${BASE}`]: () => ({ body: { ...LISTENING_STATS, activeDays: 0 } }),
      [`GET ${BASE}/periode`]: () => ({ body: { ...LISTENING_PERIOD, years: [2026] } }),
    });
    const empty = mountWith(ActivityListening);
    await settle();
    expect(empty.find('[data-test="activity-listening-empty"]').text()).toBe(
      tr('activity.listening.empty'),
    );
    empty.unmount();
    vi.unstubAllGlobals();

    routes({ [`GET ${BASE}`]: () => ({ status: 502, body: { code: 'SERVICE_UNREACHABLE' } }) });
    const failed = mountWith(ActivityListening);
    await settle();
    expect(failed.find('[data-test="activity-listening-error"]').text()).toBe(
      tr('activity.listening.error'),
    );
    failed.unmount();
  });

  it('regroupement par mois, dans l’ordre reçu', () => {
    expect(
      finishedByMonth(HISTORY.books).map((group) => [group.month, group.books.length]),
    ).toEqual([
      ['2026-12', 2],
      ['2026-11', 1],
    ]);
    expect(finishedByMonth([])).toEqual([]);
  });
});

describe('widget Statistiques d’écoute', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('série et semaine, écoute par jour, lien vers l’onglet « Mon Audiobookshelf »', async () => {
    fakeFetch({ [`GET ${BASE}`]: () => ({ body: LISTENING_STATS }) });
    const wrapper = mountWith(PersonalStatsCard, ADMIN, { service: 'audiobookshelf' });
    await settle();
    expect(wrapper.find('[data-test="audiobookshelf-stats-streak"]').text()).toContain(
      tr('activity.reading.days', { count: 4 }),
    );
    expect(wrapper.find('[data-test="audiobookshelf-stats-week"]').text()).toContain('2h 30m');
    expect(wrapper.find('[data-test="card-audiobookshelf-stats"]').text()).toContain(
      tr('dashboard.audiobookshelf_stats.title'),
    );
    const link = wrapper.find('[data-test="card-audiobookshelf-stats"] a');
    expect(link.attributes('href')).toBe('/activite/mon-audiobookshelf');
    wrapper.unmount();
  });
});

describe('carte Audiobookshelf du Profil', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('clé refusée : message sous le champ ; clé acceptée : utilisateur affiché', async () => {
    let accepted = false;
    const { calls } = fakeFetch({
      'GET /api/profil/audiobookshelf': () => ({
        body: { hasKey: false, account: null, problem: null },
      }),
      'POST /api/profil/audiobookshelf': () =>
        accepted
          ? { body: { hasKey: true, account: 'listener', problem: null } }
          : {
              status: 400,
              body: { code: 'AUDIOBOOKSHELF_KEY_INVALID', service: 'audiobookshelf' },
            },
      'GET /api/bootstrap': () => ({ status: 500 }),
    });
    const wrapper = mountWith(PersonalKeyCard, ADMIN, { service: 'audiobookshelf' });
    await settle();
    expect(wrapper.find('[data-test="profile-audiobookshelf-account"]').text()).toBe(
      tr('profile.audiobookshelf.no_key'),
    );
    await wrapper.find('[data-test="profile-audiobookshelf-key"] input').setValue('abs_wrong');
    await wrapper.find('[data-test="profile-audiobookshelf-save"]').trigger('click');
    await settle();
    expect(wrapper.text()).toContain(tr('profile.audiobookshelf.invalid'));
    expect(calls.find((call) => call.method === 'POST')?.url).toContain(
      '/api/profil/audiobookshelf',
    );

    accepted = true;
    await wrapper.find('[data-test="profile-audiobookshelf-key"] input').setValue('abs_mine');
    await wrapper.find('[data-test="profile-audiobookshelf-save"]').trigger('click');
    await settle();
    expect(wrapper.find('[data-test="profile-audiobookshelf-account"]').text()).toBe(
      tr('profile.audiobookshelf.linked_to', { name: 'listener' }),
    );
    expect(wrapper.find('[data-test="profile-audiobookshelf-remove"]').exists()).toBe(true);
    wrapper.unmount();
  });
});
