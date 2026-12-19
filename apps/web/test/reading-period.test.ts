// SPDX-License-Identifier: AGPL-3.0-or-later
// Onglet « Mon BookOrbit » de la page Activité (#527, #578) : tuiles du
// moment et lecture par jour ; statistiques d'une période (choix de la
// période, bilan, carte de chaleur, rythme, genres, abandons, sessions) ;
// état vide, erreurs ; fonctions pures du rythme et de l'entonnoir.

import { afterEach, describe, expect, it, vi } from 'vitest';
import ActivityReading from '../src/features/activity/ActivityReading.vue';
import { funnelRows, rhythmGrid, rhythmPeak, share } from '../src/features/activity/reading-stats';
import { fakeFetch, settle } from './helpers';
import { PERIOD_STATS, STATS, days, mountWith, tr } from './reading-fixtures';

const PERIOD = '/api/activite/mon-bookorbit/periode';
/** Jour au format de l'onglet (anglais, chargé par `setup.ts`). */
const dateOf = (day: string) =>
  new Intl.DateTimeFormat('en', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(
    new Date(`${day}T12:00:00Z`),
  );

describe('rythme et entonnoir', () => {
  it('grille de 7 × 24 cases, lecture et écoute additionnées, case la plus lue', () => {
    const grid = rhythmGrid([
      ...PERIOD_STATS.rhythm,
      { weekday: 6, hour: 21, readingSeconds: 0, listeningSeconds: 600, sessions: 1 },
    ]);
    expect(grid).toHaveLength(7);
    expect(grid.every((row) => row.length === 24)).toBe(true);
    expect(grid[6]?.[21]).toEqual({ weekday: 6, hour: 21, seconds: 7800, sessions: 5 });
    expect(grid[0]?.[8]?.seconds).toBe(1800);
    expect(rhythmPeak(grid)).toMatchObject({ weekday: 6, hour: 21 });
    expect(rhythmPeak(rhythmGrid([]))).toBeNull();
  });

  it('entonnoir : part des livres commencés, période précédente', () => {
    const { current, previous } = PERIOD_STATS.stops;
    expect(funnelRows(current.all, previous.all)).toEqual([
      { stage: 'started', count: 20, percent: 100, previous: 10 },
      { stage: 'reached25', count: 16, percent: 80, previous: 8 },
      { stage: 'reached50', count: 12, percent: 60, previous: 6 },
      { stage: 'reached75', count: 10, percent: 50, previous: 5 },
      { stage: 'finished', count: 8, percent: 40, previous: 4 },
    ]);
    expect(funnelRows(previous.listening, previous.listening)[4]?.percent).toBe(0);
    expect(share(1, 3)).toBe(33);
    expect(share(5, 0)).toBe(0);
  });
});

describe('onglet « Mon BookOrbit »', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('tuiles du moment et lecture par jour sur 30 jours', async () => {
    fakeFetch({
      'GET /api/activite/mon-bookorbit': () => ({ body: STATS }),
      [`GET ${PERIOD}`]: () => ({ body: PERIOD_STATS }),
    });
    const wrapper = mountWith(ActivityReading);
    await settle();
    const tile = (key: string) =>
      wrapper.find(`[data-test="activity-reading-tiles"] [data-tile="${key}"]`).text();
    expect(tile('today')).toContain('25m');
    expect(tile('week')).toContain('3h 30m');
    expect(tile('week')).toContain(tr('activity.reading.tiles.trend', { percent: '+50' }));
    expect(tile('streak')).toContain(tr('activity.reading.days', { count: 6 }));
    expect(tile('streak')).toContain(tr('activity.reading.tiles.record', { count: 9 }));
    expect(tile('completed')).toContain('2');
    expect(tile('progress')).toContain('57 %');
    expect(wrapper.find('[data-test="activity-reading-daily"]').exists()).toBe(true);
    wrapper.unmount();
  });

  it('période : 12 derniers mois par défaut, années de BookOrbit, bilan et blocs', async () => {
    const { calls } = fakeFetch({
      'GET /api/activite/mon-bookorbit': () => ({ body: STATS }),
      [`GET ${PERIOD}`]: () => ({ body: PERIOD_STATS }),
    });
    const wrapper = mountWith(ActivityReading);
    await settle();
    expect(calls.find((call) => call.url.includes(PERIOD))?.url).toContain(
      '?period=last-12-months',
    );

    const summary = (key: string) =>
      wrapper.find(`[data-test="activity-reading-summary"] [data-tile="${key}"]`).text();
    expect(summary('total')).toContain('100h 00m');
    expect(summary('total')).toContain(tr('activity.reading.summary.trend', { percent: '+50' }));
    expect(summary('finished')).toContain('14');
    expect(summary('finished')).toContain(tr('activity.reading.summary.goal', { count: 20 }));
    expect(summary('days_read')).toContain(
      tr('activity.reading.summary.days_elapsed', { count: 347 }),
    );
    expect(summary('longest')).toContain(tr('activity.reading.days', { count: 12 }));

    const heatmap = wrapper.find('[data-test="reading-heatmap"]');
    expect(heatmap.attributes('aria-label')).toBe(
      tr('activity.reading.heatmap.label', {
        period: tr('activity.reading.period.rolling'),
        count: 110,
        longest: 12,
        medium: 'reading',
      }),
    );
    expect(heatmap.findAll('[data-day]')).toHaveLength(347);

    const rhythm = wrapper.find('[data-test="reading-rhythm"]');
    expect(rhythm.findAll('.reading-rhythm__cell')).toHaveLength(168);
    expect(wrapper.find('[data-test="reading-rhythm-peak"]').text()).toBe(
      tr('activity.reading.rhythm.label', {
        weekday: tr('calendar.weekdays.full.6'),
        hour: 21,
        medium: 'reading',
      }),
    );

    const genres = wrapper.findAll('[data-test="reading-genre"]');
    expect(genres).toHaveLength(2);
    expect(genres[0]?.text()).toContain('Fantasy');
    expect(genres[0]?.text()).toContain('Robin Hobb 33h 20m');
    expect(genres[0]?.text()).toContain(tr('activity.reading.genres.no_author'));
    expect(genres[0]?.text()).toContain(tr('activity.reading.genres.more_authors', { count: 2 }));
    expect(genres[1]?.text()).toContain(tr('activity.reading.genres.no_genre'));
    expect(wrapper.find('[data-test="reading-genres-more"]').text()).toContain(
      tr('activity.reading.genres.more', { count: 3 }),
    );

    const finished = wrapper.find('[data-test="reading-stops"] [data-stage="finished"]');
    expect(finished.text()).toContain(tr('activity.reading.stops.books', { count: 8 }));
    expect(finished.text()).toContain('40%');
    // Écoute seule : la période précédente n'a aucun livre écouté.
    const listening = wrapper
      .findAll('[data-test="reading-stops-medium"] button')
      .find((button) => button.text() === tr('activity.reading.stops.medium.listening'));
    await listening?.trigger('click');
    expect(wrapper.find('[data-test="reading-stops"] [data-stage="finished"]').text()).toContain(
      tr('activity.reading.stops.previous', { count: 0 }),
    );

    expect(wrapper.find('[data-test="reading-sessions-typical"]').text()).toContain('25m');
    expect(wrapper.find('[data-test="reading-sessions"] [data-bucket="medium"]').text()).toContain(
      '60%',
    );
    wrapper.unmount();
  });

  it('période d’une année : demandée à l’API, objectif atteint et série datés', async () => {
    const reached = {
      ...PERIOD_STATS,
      summary: { ...PERIOD_STATS.summary, goalReachedOn: '2026-10-05' },
    };
    const { calls } = fakeFetch({
      'GET /api/activite/mon-bookorbit': () => ({ body: STATS }),
      [`GET ${PERIOD}`]: () => ({ body: reached }),
    });
    const wrapper = mountWith(ActivityReading);
    await settle();
    const select = wrapper.findComponent({ name: 'VFilterSelect' });
    expect((select.props('items') as { value: string }[]).map((item) => item.value)).toEqual([
      'last-12-months',
      '2026',
      '2025',
    ]);
    await select.setValue('2025');
    await settle();
    expect(calls.some((call) => call.url.endsWith(`${PERIOD}?period=2025`))).toBe(true);
    const summary = wrapper.find('[data-test="activity-reading-summary"]').text();
    expect(summary).toContain(
      tr('activity.reading.summary.goal_reached', { date: dateOf('2026-10-05') }),
    );
    expect(summary).toContain(
      tr('activity.reading.summary.longest_end', { date: dateOf('2026-08-02') }),
    );
    wrapper.unmount();
  });

  it('aucune lecture : état vide ; BookOrbit en panne : erreur ; période en panne', async () => {
    const none = {
      ...PERIOD_STATS,
      years: [2026],
      rhythm: [],
      genres: { totalSeconds: 0, items: [], moreGenres: 0, moreGenresSeconds: 0 },
    };
    fakeFetch({
      'GET /api/activite/mon-bookorbit': () => ({
        body: { ...STATS, activeDays: 0, days: days(365) },
      }),
      [`GET ${PERIOD}`]: () => ({ body: none }),
    });
    const empty = mountWith(ActivityReading);
    await settle();
    expect(empty.find('[data-test="activity-reading-empty"]').exists()).toBe(true);
    expect(empty.find('[data-test="reading-heatmap"]').exists()).toBe(false);
    empty.unmount();

    // Rien sur les 12 derniers mois, mais une année passée : l'onglet reste ouvert.
    fakeFetch({
      'GET /api/activite/mon-bookorbit': () => ({
        body: { ...STATS, activeDays: 0, days: days(365) },
      }),
      [`GET ${PERIOD}`]: () => ({ body: { ...none, years: [2026, 2024] } }),
    });
    const past = mountWith(ActivityReading);
    await settle();
    expect(past.find('[data-test="activity-reading-empty"]').exists()).toBe(false);
    expect(past.find('[data-test="reading-rhythm-empty"]').exists()).toBe(true);
    expect(past.find('[data-test="reading-genres-empty"]').exists()).toBe(true);
    past.unmount();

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

    fakeFetch({
      'GET /api/activite/mon-bookorbit': () => ({ body: STATS }),
      [`GET ${PERIOD}`]: () => ({
        status: 502,
        body: { code: 'UPSTREAM_UNAVAILABLE', service: 'bookorbit' },
      }),
    });
    const periodFailed = mountWith(ActivityReading);
    await settle();
    expect(periodFailed.find('[data-test="activity-reading-error"]').exists()).toBe(false);
    expect(periodFailed.find('[data-test="activity-reading-tiles"]').exists()).toBe(true);
    expect(periodFailed.find('[data-test="activity-reading-period-error"]').exists()).toBe(true);
    periodFailed.unmount();
  });
});
