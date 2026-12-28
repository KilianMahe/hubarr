// SPDX-License-Identifier: AGPL-3.0-or-later
// Découvrir de BookOrbit (Vikunja #298) : réunion des pages, sorties à venir
// et récentes, filtres, tri et modes d'affichage, empêchements expliqués, recherche lancée par le lecteur,
// détail d'une suggestion et suggestions sur la fiche d'un livre.

import {
  DEFAULT_USER_PREFERENCES,
  type BookorbitDiscoverPage,
  type BookorbitSuggestion,
  type BookViewMode,
} from '@hubarr/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import BookorbitBookSuggestions from '../src/features/bookorbit/BookorbitBookSuggestions.vue';
import {
  discoverCoverUrl,
  discoverListOf,
  discoverSuggestions,
  splitReleases,
} from '../src/features/bookorbit/discover';
import {
  discoverCriteriaOf,
  discoverRouteQuery,
  filterSuggestions,
  sortSuggestions,
  suggestionKinds,
} from '../src/features/bookorbit/discover-criteria';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, settle } from './helpers';
import { mountWith, tr } from './reading-fixtures';

const suggestion = (
  key: string,
  overrides: Partial<BookorbitSuggestion> = {},
): BookorbitSuggestion => ({
  key,
  title: `Title ${key}`,
  authors: ['Sheridan Le Fanu'],
  narrators: [],
  cover: null,
  square: false,
  links: [],
  seriesName: null,
  seriesIndex: null,
  description: null,
  durationSeconds: null,
  ratings: [],
  releaseDate: null,
  reasons: [],
  saved: false,
  ...overrides,
});
const page = (
  suggestions: BookorbitSuggestion[],
  overrides: Partial<BookorbitDiscoverPage> = {},
): BookorbitDiscoverPage => ({
  suggestions,
  outcome: suggestions.length > 0 ? 'ok' : 'noMatch',
  partial: false,
  nextCursor: null,
  retryAfterSeconds: null,
  restarted: false,
  ...overrides,
});
const READY = {
  state: 'ready',
  sources: ['audible', 'goodreads'],
  forYou: true,
  book: true,
  canMark: false,
  canRequest: false,
};
const DRACULA = { bookId: 11, title: 'Dracula', kind: 'favorite' as const };
const EMMA = { bookId: 5, title: 'Emma', kind: 'finished' as const };
const CURSOR = 'a1b2c3d4e5f60718.0';

const text = (key: string, values?: Record<string, unknown>) =>
  tr(`books.bookorbit.discover.${key}`, values);
const LIBRARIES = {
  'GET /api/livres/bookorbit/bibliotheques': () => ({ body: { libraries: [] } }),
};

afterEach(() => {
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

describe('réunion des pages de Découvrir', () => {
  it('sans doublon, raisons et liens réunis', () => {
    const audible = { source: 'audible' as const, id: 'B1', url: 'https://www.audible.com/pd/1' };
    const goodreads = {
      source: 'goodreads' as const,
      id: '1',
      url: 'https://www.goodreads.com/book/1',
    };
    const list = discoverSuggestions([
      page([suggestion('a', { reasons: [DRACULA], links: [audible] }), suggestion('b')]),
      page([suggestion('c'), suggestion('a', { reasons: [DRACULA, EMMA], links: [goodreads] })]),
    ]);
    expect(list.map((item) => item.key)).toEqual(['a', 'b', 'c']);
    expect(list[0]).toMatchObject({ reasons: [DRACULA, EMMA], links: [audible, goodreads] });
  });

  it('une page qui repart du début remplace les précédentes', () => {
    const list = discoverSuggestions([
      page([suggestion('a')]),
      page([suggestion('b')], { restarted: true }),
      page([suggestion('c')]),
    ]);
    expect(list.map((item) => item.key)).toEqual(['b', 'c']);
    expect(discoverSuggestions([])).toEqual([]);
  });

  it('sorties : à venir la plus proche d’abord, récentes la dernière d’abord', () => {
    const dates = ['2027-02-01', '2026-12-01', '2027-01-05', '2026-12-28'];
    const { upcoming, recent } = splitReleases(
      [...dates.map((releaseDate) => suggestion(releaseDate, { releaseDate })), suggestion('x')],
      '2026-12-28',
    );
    expect(upcoming.map((item) => item.key)).toEqual(['2027-01-05', '2027-02-01']);
    expect(recent.map((item) => item.key)).toEqual(['2026-12-28', '2026-12-01']);
  });

  it('couverture relayée et liste de l’URL', () => {
    expect(discoverCoverUrl({ source: 'audible', image: '51+abc' })).toBe(
      'api/livres/bookorbit/decouvrir/couvertures/audible/51%2Babc',
    );
    expect(discoverCoverUrl(null)).toBeNull();
    expect(discoverListOf({ list: 'releases' })).toBe('releases');
    expect(discoverListOf({ list: 'autre' })).toBe('for-you');
  });
});

async function mountPage(
  status: object,
  list: () => object = () => page([]),
  { view = 'extended', query = '' }: { view?: BookViewMode | 'auto'; query?: string } = {},
) {
  const { calls } = fakeFetch({
    ...LIBRARIES,
    'GET /api/livres/bookorbit/decouvrir/etat': () => ({ body: status }),
    'GET /api/livres/bookorbit/decouvrir': () => ({ body: list() }),
  });
  const { wrapper, router } = await mountApp(
    `/livres/bookorbit/decouvrir${query}`,
    bootstrapOf({
      user: ADMIN,
      userPreferences: { ...DEFAULT_USER_PREFERENCES, bookorbitView: view },
      services: {
        states: { bookorbit: { configured: true, disabled: false } },
        instances: { radarr: [], sonarr: [], lidarr: [] },
        sidebar: {},
      },
    }),
  );
  await settle();
  return {
    wrapper,
    router,
    lists: () => calls.filter((call) => /decouvrir(\?|$)/.test(call.url)).map((call) => call.url),
  };
}

describe('page Découvrir', () => {
  const blocked = (state: string) => ({
    state,
    sources: [],
    forYou: false,
    book: false,
    canMark: false,
    canRequest: false,
  });

  it.each(['no_key', 'key_refused', 'outdated', 'no_permission', 'disabled', 'not_acknowledged'])(
    'empêchement expliqué : %s',
    async (state) => {
      const { wrapper, lists } = await mountPage(blocked(state));
      const box = wrapper.get(`[data-test="bookorbit-discover-${state}"]`);
      expect(box.text()).toContain(text(`state.${state}.title`));
      expect(box.text()).toContain(text(`state.${state}.text`));
      const forKey = state === 'no_key' || state === 'key_refused';
      expect(box.find('[data-test="bookorbit-discover-profile"]').exists()).toBe(forKey);
      expect(box.find('[data-test="bookorbit-discover-retry"]').exists()).toBe(!forKey);
      expect(lists()).toEqual([]);
      wrapper.unmount();
    },
  );

  it('suggestions du compte désactivées dans BookOrbit : même explication', async () => {
    const { wrapper } = await mountPage({ ...READY, forYou: false });
    expect(wrapper.find('[data-test="bookorbit-discover-disabled"]').exists()).toBe(true);
    wrapper.unmount();
  });

  it('rien de gardé : recherche au clic seulement, puis détail d’une suggestion', async () => {
    const answers = [
      page([], { nextCursor: CURSOR }),
      page([
        suggestion('a', {
          title: 'Carmilla',
          description: 'A mysterious guest.',
          durationSeconds: 11_520,
          ratings: [{ source: 'audible', rating: 4.4, count: 1280 }],
          reasons: [DRACULA],
          links: [{ source: 'audible', id: 'B1', url: 'https://www.audible.com/pd/1' }],
        }),
      ]),
    ];
    const { wrapper, lists } = await mountPage(READY, () => answers.shift() ?? page([]));
    expect(lists()).toHaveLength(1);
    expect(lists()[0]).not.toContain('cursor');
    expect(wrapper.get('[data-test="bookorbit-discover-empty"]').text()).toContain(
      text('start_text', { sites: 'Audible and Goodreads' }),
    );

    await wrapper.get('[data-test="bookorbit-discover-search"]').trigger('click');
    await settle();
    expect(lists().at(-1)).toContain(`cursor=${CURSOR}`);
    const row = wrapper.get('[data-test="bookorbit-suggestion"]');
    expect(row.text()).toContain('Carmilla');
    expect(row.text()).toContain('3 h 12');
    expect(row.get('[data-test="bookorbit-suggestion-reason"]').text()).toBe(
      text('reason.favorite', { title: 'Dracula' }),
    );
    expect(wrapper.find('[data-test="bookorbit-discover-more"]').exists()).toBe(false);

    await row.get('button').trigger('click');
    await settle();
    const dialog = document.querySelector('[data-test="bookorbit-suggestion-detail"]');
    expect(dialog?.textContent).toContain('A mysterious guest.');
    expect(dialog?.textContent).toContain(
      text('site_rating_count', { site: 'Audible', rating: '4.4', count: '1,280' }),
    );
    const link = dialog?.querySelector('[data-test="bookorbit-suggestion-audible"]');
    expect(link?.getAttribute('href')).toBe('https://www.audible.com/pd/1');
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer');
    wrapper.unmount();
  });

  it('site indisponible : résultat annoncé, attente respectée', async () => {
    const { wrapper } = await mountPage(READY, () =>
      page([suggestion('a')], { partial: true, nextCursor: CURSOR, retryAfterSeconds: 60 }),
    );
    expect(wrapper.find('[data-test="bookorbit-discover-partial"]').exists()).toBe(true);
    expect(
      wrapper.get('[data-test="bookorbit-discover-more"]').attributes('disabled'),
    ).toBeDefined();
    wrapper.unmount();
  });

  it('sorties : liste demandée et sections ; absentes sans Audible', async () => {
    const { wrapper, lists } = await mountPage(READY, () =>
      page([
        suggestion('a', { releaseDate: '2999-01-01' }),
        suggestion('b', { releaseDate: '2020-01-01' }),
      ]),
    );
    await wrapper.get('[data-test="bookorbit-discover-releases"]').trigger('click');
    await settle();
    expect(lists().at(-1)).toContain('list=releases');
    expect(wrapper.get('[data-test="discover-upcoming"]').text()).toContain('Title a');
    expect(wrapper.get('[data-test="discover-recent"]').text()).toContain('Title b');
    wrapper.unmount();

    const goodreads = await mountPage({ ...READY, sources: ['goodreads'] });
    expect(goodreads.wrapper.find('[data-test="bookorbit-discover-releases"]').exists()).toBe(
      false,
    );
    goodreads.wrapper.unmount();
  });
});

const AUDIBLE = { source: 'audible' as const, id: 'B1', url: 'https://www.audible.com/pd/1' };
const GOODREADS = {
  source: 'goodreads' as const,
  id: '1',
  url: 'https://www.goodreads.com/book/1',
};
const rated = (rating: number) => ({
  ratings: [{ source: 'audible' as const, rating, count: null }],
});

describe('critères de Découvrir', () => {
  const ITEMS = [
    suggestion('a', {
      title: 'Émile',
      links: [AUDIBLE],
      releaseDate: '2027-01-05',
      ...rated(4.6),
      durationSeconds: 100,
    }),
    suggestion('b', {
      title: 'Zola 10',
      authors: ['Ada'],
      links: [GOODREADS],
      ...rated(3.9),
    }),
    suggestion('c', {
      title: 'Zola 2',
      links: [AUDIBLE, GOODREADS],
      narrators: ['Tony Jay'],
      releaseDate: '2026-11-01',
      durationSeconds: 900,
    }),
    suggestion('d', { links: [AUDIBLE], releaseDate: '2026-02-01', ...rated(4) }),
    suggestion('e', { links: [AUDIBLE], releaseDate: '2020-02-01' }),
  ];
  const keys = (change: object) =>
    filterSuggestions(
      ITEMS,
      { q: '', kind: 'all', date: 'all', rating: 0, ...change },
      '2026-12-28',
    )
      .map((item) => item.key)
      .join('');
  const sorted = (sort: Parameters<typeof sortSuggestions>[1]) =>
    sortSuggestions(ITEMS, sort, 'fr')
      .map((item) => item.key)
      .join('');

  it('recherche sans accent, dans le titre, les auteurs et les narrateurs', () => {
    expect(keys({ q: 'emile' })).toBe('a');
    expect(keys({ q: 'zola tony' })).toBe('c');
    expect(keys({ q: 'ada' })).toBe('b');
  });

  it('type d’après le site, période et note minimale', () => {
    expect(keys({ kind: 'ebook' })).toBe('bc');
    expect(keys({ kind: 'audiobook' })).toBe('acde');
    expect(suggestionKinds(suggestion('x', { square: true }))).toEqual(['audiobook']);
    expect(keys({ date: 'upcoming' })).toBe('a');
    expect(keys({ date: 'quarter' })).toBe('c');
    expect(keys({ date: 'year' })).toBe('cd');
    expect(keys({ date: 'older' })).toBe('e');
    expect(keys({ rating: 4 })).toBe('ad');
  });

  it('tris : valeur absente à la fin, pertinence dans l’ordre de BookOrbit', () => {
    expect(sorted('relevance')).toBe('abcde');
    expect(sorted('release')).toBe('acdeb');
    expect(sorted('rating')).toBe('adbce');
    expect(sorted('duration')).toBe('cabde');
    expect(sorted('title')).toBe('adecb');
    expect(sorted('author')[0]).toBe('b');
  });

  it('URL : valeurs par défaut omises, valeurs inconnues ignorées', () => {
    const query = { list: 'releases', q: 'x', date: 'year', rating: '4', sort: 'title' };
    expect(discoverRouteQuery(discoverCriteriaOf(query))).toEqual(query);
    expect(discoverRouteQuery(discoverCriteriaOf({ date: 'z', rating: '9', sort: 'z' }))).toEqual(
      {},
    );
    expect(discoverCriteriaOf({ list: 'releases', sort: 'relevance' }).sort).toBe('release');
  });
});

describe('affichage et filtres de la page Découvrir', () => {
  const list = () =>
    page([
      suggestion('a', { links: [AUDIBLE], square: true, releaseDate: '2999-01-01' }),
      suggestion('b', { links: [GOODREADS], reasons: [DRACULA] }),
    ]);

  it.each([
    ['auto', '.hb-library-grid:not(.hb-library-grid--wall)'],
    ['wall', '.hb-library-grid--wall'],
    ['extended', '.suggestions--single'],
    ['table', 'table'],
  ] as const)('mode %s : deux suggestions, détail au clic', async (view, selector) => {
    const { wrapper } = await mountPage(READY, list, { view });
    const box = wrapper.get(selector);
    const rows = box.findAll('[data-test="bookorbit-suggestion"]');
    expect(rows).toHaveLength(2);
    await rows[1]?.get('button').trigger('click');
    await settle();
    expect(
      document.querySelector('[data-test="bookorbit-suggestion-detail"]')?.textContent,
    ).toContain(text('reason.favorite', { title: 'Dracula' }));
    wrapper.unmount();
  });

  it('type gardé dans l’URL sans nouvelle lecture ; masqué avec un seul site', async () => {
    const { wrapper, router, lists } = await mountPage(READY, list);
    await wrapper.get('[data-test="bookorbit-discover-kind-ebook"]').trigger('click');
    await settle();
    expect(router.currentRoute.value.query).toEqual({ kind: 'ebook' });
    const rows = wrapper.findAll('[data-test="bookorbit-suggestion"]');
    expect(rows.map((row) => row.text()).join()).toContain('Title b');
    expect(rows).toHaveLength(1);
    expect(lists()).toHaveLength(1);
    wrapper.unmount();

    // Un type resté dans l'URL ne vide pas la liste.
    const single = await mountPage({ ...READY, sources: ['audible'] }, list, {
      query: '?kind=ebook',
    });
    expect(single.wrapper.find('[data-test="bookorbit-discover-kind"]').exists()).toBe(false);
    expect(single.wrapper.findAll('[data-test="bookorbit-suggestion"]')).toHaveLength(2);
    single.wrapper.unmount();
  });

  it('aucun résultat : filtres réinitialisés', async () => {
    const { wrapper, router } = await mountPage(READY, list, { query: '?rating=4.5&date=older' });
    expect(wrapper.find('[data-test="bookorbit-suggestion"]').exists()).toBe(false);
    await wrapper.get('[data-test="bookorbit-discover-reset"]').trigger('click');
    await settle();
    expect(router.currentRoute.value.query).toEqual({});
    expect(wrapper.findAll('[data-test="bookorbit-suggestion"]')).toHaveLength(2);
    wrapper.unmount();
  });
});

describe('suggestions sur la fiche d’un livre', () => {
  async function mountCard(status: object) {
    const { calls } = fakeFetch({
      'GET /api/livres/bookorbit/decouvrir/etat': () => ({ body: status }),
      'GET /api/livres/bookorbit/11/decouvrir': () => ({
        body: page([suggestion('a', { reasons: [DRACULA] })]),
      }),
    });
    const wrapper = mountWith(BookorbitBookSuggestions, ADMIN, { bookId: 11 });
    await settle();
    return { wrapper, calls };
  }

  it('cherchées au clic, sans rappeler le livre ; oubliées en changeant de livre', async () => {
    const { wrapper, calls } = await mountCard(READY);
    expect(calls).toHaveLength(1);
    await wrapper.get('[data-test="bookorbit-book-suggestions-search"]').trigger('click');
    await settle();
    expect(wrapper.get('[data-test="bookorbit-suggestion"]').text()).toContain('Title a');
    expect(wrapper.find('[data-test="bookorbit-suggestion-reason"]').exists()).toBe(false);
    await wrapper.setProps({ bookId: 12 });
    await settle();
    expect(calls).toHaveLength(2);
    expect(wrapper.find('[data-test="bookorbit-suggestion"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it('absentes quand Découvrir n’est pas utilisable ou pas sur les fiches', async () => {
    for (const status of [
      { ...READY, state: 'no_key' },
      { ...READY, book: false },
    ]) {
      const { wrapper } = await mountCard(status);
      expect(wrapper.find('[data-test="bookorbit-book-suggestions"]').exists()).toBe(false);
      wrapper.unmount();
    }
  });
});
