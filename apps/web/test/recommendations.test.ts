// SPDX-License-Identifier: AGPL-3.0-or-later
// Page « Recommandé pour vous » (lot 31) : filtres et tri des recommandations
// personnelles (logique pure), puis la page montée.

import type { BootstrapServices, RecommendedCard } from '@hubarr/shared';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { setLocale } from '../src/app/plugins/i18n';
import {
  DEFAULT_RECOMMENDATION_FILTERS,
  activeFilterCount,
  filterRecommendations,
  genresOf,
  yearOptions,
  type RecommendationFilters,
} from '../src/features/discover/recommendations';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, settle } from './helpers';

beforeAll(async () => {
  await setLocale('en');
});
const mounted: VueWrapper[] = [];
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

function rec(id: number, overrides: Partial<RecommendedCard> = {}): RecommendedCard {
  return {
    id,
    type: 'movie',
    title: `Title ${id}`,
    year: 2020,
    release: '2020-01-01',
    overview: null,
    poster: null,
    posterHi: null,
    backdrop: null,
    vote: 7,
    voteCount: 100,
    popularity: 10,
    inLibrary: false,
    libStatus: null,
    libId: null,
    libSlug: null,
    because: ['Matrix'],
    hits: 1,
    genreIds: [28],
    ...overrides,
  };
}

const CARDS = [
  rec(1, { hits: 3, popularity: 5, vote: 6, release: '2010-05-01', genreIds: [28, 12] }),
  rec(2, { type: 'tv', popularity: 50, vote: 8.5, release: '2024-01-01', genreIds: [18] }),
  rec(3, { popularity: 20, vote: 7.5, inLibrary: true, because: ['Dune', 'Matrix'] }),
  rec(4, { popularity: 20, vote: 5, release: null, year: 2019, because: ['Dune'] }),
];
const ids = (filters: Partial<RecommendationFilters>) =>
  filterRecommendations(CARDS, { ...DEFAULT_RECOMMENDATION_FILTERS, ...filters }).map((c) => c.id);

describe('filtres et tri', () => {
  it('pertinence : ordre du serveur ; autres tris départagés par cet ordre', () => {
    expect(ids({})).toEqual([1, 2, 3, 4]);
    expect(ids({ sort: 'popularity' })).toEqual([2, 3, 4, 1]);
    expect(ids({ sort: 'vote' })).toEqual([2, 3, 1, 4]);
    // Sans date de sortie, l'année tient lieu de date.
    expect(ids({ sort: 'newest' })).toEqual([2, 3, 4, 1]);
  });

  it('type, genre, note minimale, « D’après » et « Masquer ce que j’ai »', () => {
    expect(ids({ type: 'tv' })).toEqual([2]);
    expect(ids({ type: 'movie' })).toEqual([1, 3, 4]);
    expect(ids({ genre: 12 })).toEqual([1]);
    expect(ids({ vote: 7 })).toEqual([2, 3]);
    expect(ids({ from: 'Dune' })).toEqual([3, 4]);
    expect(ids({ hideOwned: true })).toEqual([1, 2, 4]);
    expect(ids({ type: 'movie', from: 'Dune', hideOwned: true })).toEqual([4]);
  });

  it('année ou décennie de sortie (l’année de la date, ou le champ `year` à défaut)', () => {
    // Année tirée de la date (1 : 2010, 2 : 2024, 3 : 2020), du champ `year` sans date (4 : 2019).
    const dated = CARDS.map((card) => (card.release ? { ...card, year: null } : card));
    const byYear = (year: string) =>
      filterRecommendations(dated, { ...DEFAULT_RECOMMENDATION_FILTERS, year }).map((c) => c.id);
    expect(byYear('2010')).toEqual([1]);
    expect(byYear('2010s')).toEqual([1, 4]);
    expect(byYear('2020s')).toEqual([2, 3]);
    expect(byYear('2019')).toEqual([4]);
    expect(byYear('1990s')).toEqual([]);
    expect(yearOptions(dated)).toEqual([
      { decade: 2020, years: [2024, 2020] },
      { decade: 2010, years: [2019, 2010] },
    ]);
  });

  it('filtres actifs (tri exclu) et genres présents', () => {
    expect(activeFilterCount(DEFAULT_RECOMMENDATION_FILTERS)).toBe(0);
    expect(
      activeFilterCount({
        ...DEFAULT_RECOMMENDATION_FILTERS,
        type: 'tv',
        from: 'Dune',
        year: '2020s',
        sort: 'vote',
      }),
    ).toBe(3);
    expect([...genresOf(CARDS)].sort((a, b) => a - b)).toEqual([12, 18, 28]);
  });
});

const services: BootstrapServices = {
  states: {
    radarr: { configured: true, disabled: false },
    sonarr: { configured: true, disabled: false },
    tmdb: { configured: true, disabled: false },
  },
  instances: {
    radarr: [{ slug: 'films', name: 'Films', enabled: true, isDefault: true }],
    sonarr: [{ slug: 'tv', name: 'Séries', enabled: true, isDefault: true }],
  },
  sidebar: {},
};

async function mountPage(body: unknown) {
  fakeFetch({
    'GET /api/health/services': () => ({
      body: { services: {}, instances: { radarr: [], sonarr: [] } },
    }),
    'GET /api/decouverte/watchlist/status': () => ({ body: { keys: [] } }),
    'GET /api/decouverte/genres/movie': () => ({
      body: {
        genres: [
          { id: 28, name: 'Action' },
          { id: 12, name: 'Adventure' },
          { id: 35, name: 'Comedy' },
        ],
      },
    }),
    'GET /api/decouverte/genres/tv': () => ({ body: { genres: [{ id: 18, name: 'Drama' }] } }),
    'GET /api/decouverte/regardes': () => ({ body }),
  });
  const { wrapper } = await mountApp(
    '/decouverte/recommandations',
    bootstrapOf({ user: ADMIN, services }),
  );
  mounted.push(wrapper);
  await settle();
  return wrapper;
}

describe('page « Recommandé pour vous »', () => {
  it('grille, compteur, info-bulle bornée à trois titres, filtre par type', async () => {
    const wrapper = await mountPage({
      linked: true,
      seeds: 4,
      sources: ['Matrix', 'Dune', 'Alien', 'Heat'],
      results: [...CARDS, rec(5, { because: ['Matrix', 'Dune', 'Alien', 'Heat'] })],
    });
    expect(wrapper.text()).toContain('Recommended for you');
    expect(wrapper.text()).toContain('based on the last 4 titles you watched');
    expect(wrapper.get('[data-test="recommendations-count"]').text()).toBe('5 titles');
    expect(wrapper.findAll('[data-test^="media-card-"][data-test$="-5"]')).toHaveLength(1);
    expect(
      wrapper
        .get('[data-test="media-card-movie-5"] [data-test="media-card-open"]')
        .attributes('aria-description'),
    ).toBe('Because you watched Matrix, Dune, and Alien');

    // Type : séries seulement.
    const segment = wrapper
      .findAll('[data-test="recommendations-view"] button')
      .find((b) => b.text() === 'TV shows' || b.text() === 'Series');
    expect(segment).toBeDefined();
    await segment?.trigger('click');
    await settle();
    expect(wrapper.get('[data-test="recommendations-count"]').text()).toBe('1 title');
    expect(wrapper.find('[data-test="media-card-tv-2"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="media-card-movie-1"]').exists()).toBe(false);
  });

  it('filtre « Année » : décennies présentes, suivies de leurs années', async () => {
    const wrapper = await mountPage({
      linked: true,
      seeds: 2,
      sources: ['Matrix', 'Dune'],
      results: CARDS,
    });
    const select = wrapper
      // `v-filter-select` : alias de VSelect, cherché par son nom.
      .findAllComponents({ name: 'VFilterSelect' })
      .find((c) => c.props('label') === 'Year');
    const items = (select?.props('items') as { title: string }[]).map((item) => item.title);
    expect(items).toEqual(['Any', '2020s', '– 2020', '2010s', '– 2019']);
  });

  it('compte relié à aucune source : invitation à relier, sans filtres', async () => {
    const wrapper = await mountPage({ linked: false, seeds: 0, sources: [], results: [] });
    expect(wrapper.find('[data-test="recommendations-unlinked"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="recommendations-grid"]').exists()).toBe(false);
  });
});
