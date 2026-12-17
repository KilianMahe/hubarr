// SPDX-License-Identifier: AGPL-3.0-or-later
// Livres de « Mon BookOrbit » (#579) : livres en cours (cinq puis tous,
// délaissé, temps restant), suite des séries, historique (bilan, mois, filtre
// par fin, année, page suivante), couvertures servies par Hubarr, ouverture
// d'un livre selon le droit de lecture du compte ; fonctions pures.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { useRouter } from 'vue-router';
import ReadingHistory from '../src/features/activity/ReadingHistory.vue';
import ReadingNightstand from '../src/features/activity/ReadingNightstand.vue';
import ReadingUpNext from '../src/features/activity/ReadingUpNext.vue';
import {
  groupByMonth,
  myBookorbitCover,
  visibleBooks,
} from '../src/features/activity/reading-books';
import { defineComponent, h } from 'vue';
import { fakeFetch, settle } from './helpers';
import {
  HISTORY_PAGE,
  HISTORY_SUMMARY,
  NIGHTSTAND,
  PERSONAL_USER,
  UP_NEXT,
  mountWith,
  tr,
} from './reading-fixtures';
import type { AuthUser } from '@hubarr/shared';

const BASE = '/api/activite/mon-bookorbit';

/** Monte une section avec le droit d'ouvrir les livres du compte, comme l'onglet. */
function mountSection(section: typeof ReadingNightstand, user?: AuthUser) {
  let path = '';
  const host = defineComponent({
    setup() {
      const router = useRouter();
      router.afterEach((to) => {
        path = to.fullPath;
      });
      return () =>
        h(section, {
          canOpen: user === undefined,
          onOpen: (id: number) =>
            void router.push({ name: 'bookorbit-book', params: { id: String(id) } }),
        });
    },
  });
  const wrapper = user === undefined ? mountWith(host) : mountWith(host, user);
  return { wrapper, path: () => path };
}

describe('fonctions pures', () => {
  it('lectures rangées par mois de fin, nombre du mois tiré de BookOrbit', () => {
    expect(
      groupByMonth(HISTORY_PAGE.items, HISTORY_PAGE.months).map((group) => [
        group.month,
        group.reads,
        group.items.map((item) => item.id),
      ]),
    ).toEqual([
      ['2026-12', 3, [1, 2]],
      ['2026-09', 1, [3]],
      ['undated', 1, [4]],
    ]);
    // Page suivante sans les mois : au moins les lectures chargées.
    expect(groupByMonth(HISTORY_PAGE.items.slice(0, 2), null)[0]?.reads).toBe(2);
  });

  it('couverture lue avec la clé personnelle, version en cache ; rien sans couverture', () => {
    expect(myBookorbitCover(5, true, 'v 1')).toBe(
      'api/activite/mon-bookorbit/livres/5/couverture?t=v%201',
    );
    expect(myBookorbitCover(5, true, '')).toBe('api/activite/mon-bookorbit/livres/5/couverture');
    expect(myBookorbitCover(5, false, 'v')).toBeNull();
    expect(myBookorbitCover(null, true, 'v')).toBeNull();
  });

  it('cinq livres en cours, puis tous', () => {
    expect(visibleBooks([1, 2, 3, 4, 5, 6], false)).toEqual([1, 2, 3, 4, 5]);
    expect(visibleBooks([1, 2, 3, 4, 5, 6], true)).toHaveLength(6);
  });
});

describe('sections de « Mon BookOrbit »', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('en cours : cinq livres puis tous, délaissé, temps restant ; un livre ouvre sa fiche', async () => {
    fakeFetch({ [`GET ${BASE}/en-cours`]: () => ({ body: NIGHTSTAND }) });
    const { wrapper, path } = mountSection(ReadingNightstand);
    await settle();
    const rows = () => wrapper.findAll('[data-test="reading-nightstand-book"]');
    expect(rows()).toHaveLength(5);
    const first = rows()[0];
    expect(first?.text()).toContain('Livre 1');
    expect(first?.text()).toContain('Saga');
    expect(first?.text()).toContain(
      tr('activity.reading.nightstand.time_left', { duration: '1h 00m' }),
    );
    expect(first?.find('img').attributes('src')).toBe(
      'api/activite/mon-bookorbit/livres/1/couverture?t=v1',
    );
    // Sans couverture : icône de repli.
    expect(rows()[1]?.find('img').exists()).toBe(false);
    expect(wrapper.findAll('[data-test="reading-nightstand-stalled"]')).toHaveLength(1);
    expect(rows()[4]?.find('[data-test="reading-nightstand-stalled"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="reading-nightstand-hidden"]').exists()).toBe(false);

    await wrapper.find('[data-test="reading-nightstand-toggle"]').trigger('click');
    expect(rows()).toHaveLength(7);
    expect(wrapper.find('[data-test="reading-nightstand-hidden"]').text()).toBe(
      tr('activity.reading.nightstand.hidden', { count: 2 }),
    );

    await rows()[2]?.find('button').trigger('click');
    await settle();
    expect(path()).toBe('/livres/bookorbit/3');
  });

  it('en cours, niveau personnel seulement : lignes sans bouton ; liste vide ; erreur', async () => {
    fakeFetch({ [`GET ${BASE}/en-cours`]: () => ({ body: NIGHTSTAND }) });
    const personal = mountSection(ReadingNightstand, PERSONAL_USER).wrapper;
    await settle();
    const row = personal.find('[data-test="reading-nightstand-book"]');
    expect(row.exists()).toBe(true);
    expect(row.find('button').exists()).toBe(false);
    personal.unmount();

    fakeFetch({ [`GET ${BASE}/en-cours`]: () => ({ body: { total: 0, books: [] } }) });
    const empty = mountSection(ReadingNightstand).wrapper;
    await settle();
    expect(empty.find('[data-test="reading-nightstand-empty"]').exists()).toBe(true);
    empty.unmount();

    fakeFetch({ [`GET ${BASE}/en-cours`]: () => ({ status: 502, body: { code: 'X' } }) });
    const failed = mountSection(ReadingNightstand).wrapper;
    await settle();
    expect(failed.find('[data-test="reading-nightstand-error"]').exists()).toBe(true);
  });

  it('suite des séries : couverture, série et tome ; masquée sans livre', async () => {
    fakeFetch({ [`GET ${BASE}/series`]: () => ({ body: { books: UP_NEXT } }) });
    const { wrapper } = mountSection(ReadingUpNext);
    await settle();
    const tile = wrapper.find('[data-test="reading-up-next-book"]');
    expect(tile.text()).toContain('Dracula');
    expect(tile.text()).toContain(
      tr('activity.reading.up_next.volume', { series: 'Gothic Tales', index: '2' }),
    );
    wrapper.unmount();

    fakeFetch({ [`GET ${BASE}/series`]: () => ({ body: { books: [] } }) });
    const empty = mountSection(ReadingUpNext).wrapper;
    await settle();
    expect(empty.find('[data-test="activity-reading-up-next"]').exists()).toBe(false);
  });

  it('historique : bilan, mois, fins, relecture, livre retiré ; filtre, année et page suivante transmis', async () => {
    const { calls } = fakeFetch({
      [`GET ${BASE}/historique`]: () => ({ body: HISTORY_PAGE }),
      [`GET ${BASE}/historique/bilan`]: () => ({ body: HISTORY_SUMMARY }),
    });
    const { wrapper, path } = mountSection(ReadingHistory);
    await settle();
    const tiles = wrapper.findAll('[data-test="reading-history-summary"] [data-tile]');
    expect(tiles.map((tile) => tile.attributes('data-tile'))).toEqual([
      'reads',
      'time',
      'pages',
      'rating',
    ]);
    expect(tiles[0]?.text()).toContain(
      tr('activity.reading.history.summary.rereads', { count: 2 }),
    );
    expect(tiles[3]?.text()).toContain('4.3');
    const months = wrapper.findAll('[data-test="reading-history-month"]');
    expect(months.map((month) => month.attributes('data-month'))).toEqual([
      '2026-12',
      '2026-09',
      'undated',
    ]);
    expect(months[0]?.text()).toContain('December 2026');
    expect(months[0]?.text()).toContain(tr('activity.reading.history.reads', { count: 3 }));
    expect(months[2]?.text()).toContain(tr('activity.reading.history.undated'));
    const items = wrapper.findAll('[data-test="reading-history-item"]');
    expect(items[0]?.find('[data-test="reading-history-reread"]').text()).toBe(
      tr('activity.reading.history.reread', { count: 2 }),
    );
    expect(items[1]?.find('[data-test="reading-history-reread"]').exists()).toBe(false);
    // Lecture abandonnée d'un livre retiré : avancement, ni couverture ni ouverture.
    expect(items[2]?.attributes('data-outcome')).toBe('abandoned');
    expect(items[2]?.text()).toContain('23 %');
    expect(items[2]?.find('img').exists()).toBe(false);
    expect(items[2]?.find('button').exists()).toBe(false);
    await items[0]?.find('button').trigger('click');
    await settle();
    expect(path()).toBe('/livres/bookorbit/1');

    const pages = () => calls.filter((call) => call.url.startsWith(`${BASE}/historique?`));
    expect(pages().map((call) => call.url)).toEqual([`${BASE}/historique?outcome=all&offset=0`]);
    await wrapper.find('[data-test="reading-history-more"]').trigger('click');
    await settle();
    expect(pages().at(-1)?.url).toBe(`${BASE}/historique?outcome=all&offset=50`);

    const outcome = wrapper.find('[data-test="reading-history-outcome"]');
    expect(outcome.text()).toContain(`${tr('activity.reading.history.outcome.abandoned')} · 2`);
    const abandoned = outcome
      .findAll('button')
      .find((button) => button.text().startsWith(tr('activity.reading.history.outcome.abandoned')));
    await abandoned?.trigger('click');
    await settle();
    expect(pages().at(-1)?.url).toBe(`${BASE}/historique?outcome=abandoned&offset=0`);

    await wrapper.findComponent({ name: 'VFilterSelect' }).setValue(2025);
    await settle();
    expect(pages().at(-1)?.url).toBe(`${BASE}/historique?year=2025&outcome=abandoned&offset=0`);
    expect(calls.some((call) => call.url === `${BASE}/historique/bilan?year=2025`)).toBe(true);
  });

  it('historique vide, erreur', async () => {
    fakeFetch({
      [`GET ${BASE}/historique`]: () => ({
        body: { ...HISTORY_PAGE, items: [], total: 0, months: [] },
      }),
      [`GET ${BASE}/historique/bilan`]: () => ({ body: HISTORY_SUMMARY }),
    });
    const empty = mountSection(ReadingHistory).wrapper;
    await settle();
    expect(empty.find('[data-test="reading-history-empty"]').exists()).toBe(true);
    expect(empty.find('[data-test="reading-history-more"]').exists()).toBe(false);
    empty.unmount();

    fakeFetch({});
    const failed = mountSection(ReadingHistory).wrapper;
    await settle();
    expect(failed.find('[data-test="reading-history-error"]').exists()).toBe(true);
    expect(failed.find('[data-test="reading-history-empty"]').exists()).toBe(false);
  });
});
