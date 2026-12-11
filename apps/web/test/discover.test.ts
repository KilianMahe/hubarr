// SPDX-License-Identifier: AGPL-3.0-or-later
// Découverte (P4.4) et recherche globale (P4.5) : logique pure et écrans
// montés (recherche avec correction, fiche par l'URL, watchlist, ajout
// rapide, résultats de la barre du haut). Le calendrier : `calendar.test.ts`.

import type { BootstrapServices, OnlineSearchHit, TmdbCard } from '@hubarr/shared';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { setLocale } from '../src/app/plugins/i18n';
import { overlays } from '../src/app/overlays';
import {
  cardStatus,
  countdownDays,
  effectiveDiscoverTab,
  explorerYearBounds,
  parseDetail,
  parseDiscoverTab,
  popularYears,
} from '../src/features/discover/discover-api';
import { limitRow, posterColumns, rowLimit } from '../src/features/discover/poster-columns';
import { posterPathOf } from '../src/features/discover/useWatchlist';
import {
  addRecentSearch,
  isBestHit,
  resolvedFromHit,
  withoutYear,
} from '../src/features/search/search';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, settle, type FakeHandler } from './helpers';

beforeAll(async () => {
  await setLocale('en');
});
const mounted: VueWrapper[] = [];
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  localStorage.clear();
  document.body.innerHTML = '';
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

function card(id: number, overrides: Partial<TmdbCard> = {}): TmdbCard {
  return {
    id,
    type: 'movie',
    title: `Movie ${id}`,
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
    ...overrides,
  };
}

describe('logique', () => {
  it('grille d’affiches (lot 8) : 8 colonnes à 1920 px, 6 à 1440, rangée d’une ligne sur PC', () => {
    expect(posterColumns(1920)).toBe(8);
    expect(posterColumns(1440)).toBe(6);
    expect(posterColumns(1024)).toBe(5);
    expect(posterColumns(390)).toBe(3);
    expect(rowLimit(1920)).toBe(8);
    expect(rowLimit(1440)).toBe(6);
    expect(rowLimit(390)).toBeNull();
    // Écrans 4K (#410) : deux colonnes de plus tous les 480 px.
    expect(posterColumns(2239)).toBe(8);
    expect(posterColumns(2240)).toBe(10);
    expect(posterColumns(2576)).toBe(10);
    expect(posterColumns(2720)).toBe(12);
    expect(posterColumns(3200)).toBe(14);
    expect(posterColumns(3840)).toBe(16);
    expect(rowLimit(3840)).toBe(16);
    const cards = Array.from({ length: 20 }, (_, i) => i);
    expect(limitRow(cards, 8)).toHaveLength(8);
    expect(limitRow(cards, null)).toHaveLength(20);
  });

  it('fiche dans l’URL, compte à rebours, chemin d’affiche', () => {
    expect(parseDetail('movie/603')).toEqual({ type: 'movie', id: 603 });
    expect(parseDetail('tv/1')).toEqual({ type: 'tv', id: 1 });
    expect(parseDetail('person/1')).toBeNull();
    const now = new Date('2026-11-22T00:00:00Z');
    expect(countdownDays('2026-11-25', now)).toBe(3);
    expect(countdownDays('2020-01-01', now)).toBeNull();
    expect(countdownDays('2028-01-01', now)).toBeNull();
    // État des affiches : « Absent » hors bibliothèque, sinon l'état de l'instance.
    expect(cardStatus({ inLibrary: false, libStatus: null })).toEqual({
      kind: 'unmonitored',
      key: 'decouverte.card.status_short.absent',
    });
    expect(cardStatus({ inLibrary: true, libStatus: 'missing' }).kind).toBe('missing');
    expect(cardStatus({ inLibrary: true, libStatus: 'inCinemas' }).kind).toBe('upcoming');
    expect(cardStatus({ inLibrary: true, libStatus: null }).kind).toBe('downloaded');
    // Demandé à Seerr (plan des écarts D1) ; un titre possédé garde son état.
    expect(cardStatus({ inLibrary: false, libStatus: null, requested: true })).toEqual({
      kind: 'queued',
      key: 'decouverte.card.status_short.requested',
    });
    expect(cardStatus({ inLibrary: true, libStatus: 'missing', requested: true }).kind).toBe(
      'missing',
    );
    expect(posterPathOf('https://image.tmdb.org/t/p/w342/abc.jpg')).toBe('/abc.jpg');
    expect(posterPathOf(null)).toBeNull();
  });

  it('années de « Populaires en » : de l’an prochain à la plus ancienne', () => {
    const years = popularYears(new Date('2026-11-24T12:00:00Z'), 2020);
    expect(years).toEqual([2027, 2026, 2025, 2024, 2023, 2022, 2021, 2020]);
  });

  it('sous-onglets : URL, « Pour vous » par défaut, « Tendances » s’il est vide', () => {
    expect(parseDiscoverTab('par-annee')).toBe('par-annee');
    expect(parseDiscoverTab('inconnu')).toBeNull();
    expect(parseDiscoverTab(undefined)).toBeNull();
    expect(parseDiscoverTab(['tendances'])).toBeNull();
    const empty = { settled: true, empty: true };
    expect(effectiveDiscoverTab(null, { settled: false, empty: true })).toBe('pour-vous');
    expect(effectiveDiscoverTab(null, { settled: true, empty: false })).toBe('pour-vous');
    expect(effectiveDiscoverTab(null, empty)).toBe('tendances');
    expect(effectiveDiscoverTab('pour-vous', empty)).toBe('pour-vous');
    expect(effectiveDiscoverTab('mieux-notes', empty)).toBe('mieux-notes');
  });

  it('explorateur : l’année précise l’emporte sur la décennie', () => {
    expect(explorerYearBounds(null, null)).toEqual({});
    expect(explorerYearBounds(1990, null)).toEqual({ year_min: 1990, year_max: 1999 });
    expect(explorerYearBounds(null, 2024)).toEqual({ year_min: 2024, year_max: 2024 });
    expect(explorerYearBounds(1990, 2024)).toEqual({ year_min: 2024, year_max: 2024 });
  });

  it('recherche globale : année retirée, meilleur résultat seulement sur une correspondance sûre', () => {
    expect(withoutYear('dune 2021', 2021)).toBe('dune');
    expect(withoutYear('dune (2021) ', 2021)).toBe('dune');
    expect(withoutYear('blade runner 2049', 2021)).toBe('blade runner 2049');
    expect(isBestHit(undefined)).toBe(false);
    const hit = { match: 'prefix' } as Parameters<typeof isBestHit>[0];
    expect(isBestHit(hit)).toBe(true);
    expect(isBestHit({ ...hit, match: 'fuzzy' } as typeof hit)).toBe(false);
    expect(isBestHit({ ...hit, match: 'contains' } as typeof hit)).toBe(false);
  });

  it('recherches récentes et ajout rapide sans TMDB', () => {
    expect(addRecentSearch(['du', 'matrix'], 'dune')).toEqual(['dune', 'matrix']);
    expect(addRecentSearch(['a', 'b', 'c', 'd', 'e'], 'zz')).toHaveLength(5);
    expect(addRecentSearch(['dune'], 'd')).toEqual(['dune']);
    const hit: OnlineSearchHit = {
      type: 'serie',
      id: 81189,
      tmdbId: null,
      tvdbId: 81189,
      title: 'BB',
      year: 2008,
      poster: null,
      hasFile: false,
      inLibrary: false,
    };
    expect(resolvedFromHit(hit, services)).toMatchObject({
      type: 'serie',
      tvdbId: 81189,
      candidates: [{ slug: 'tv', isDefault: true }],
    });
  });
});

function discoverRoutes(extra: Record<string, FakeHandler> = {}): Record<string, FakeHandler> {
  return {
    'GET /api/health/services': () => ({
      body: { services: {}, instances: { radarr: [], sonarr: [] } },
    }),
    'GET /api/decouverte': () => ({
      body: {
        error: false,
        heroMovie: card(1, { backdrop: 'b', title: 'Hero Movie' }),
        heroTv: null,
        trending: [
          card(2, {
            title: 'Trending One',
            inLibrary: true,
            libStatus: 'downloaded',
            libId: 5,
            libSlug: 'films',
          }),
        ],
        popTv: [],
        upcoming: [],
        onAir: [],
        topMovies: [card(71, { title: 'Top Movie' })],
        popMovies: [card(72, { title: 'Asked Movie', requested: true })],
        topTv: [],
      },
    }),
    'GET /api/decouverte/mes-recommandations': () => ({
      body: { results: [], movies: [], tv: [], seeds: 0 },
    }),
    'GET /api/decouverte/watchlist/status': () => ({ body: { keys: [] } }),
    'GET /api/decouverte/genres/movie': () => ({ body: { genres: [{ id: 28, name: 'Action' }] } }),
    'GET /api/decouverte/genres/tv': () => ({ body: { genres: [] } }),
    ...extra,
  };
}

const detail = {
  id: 2,
  type: 'movie',
  title: 'Trending One',
  original: 'Trending One',
  tagline: null,
  year: 2020,
  release: '2020-01-01',
  status: 'Released',
  runtime: 120,
  genres: ['Action'],
  overview: 'Long synopsis',
  vote: 7,
  voteCount: 100,
  popularity: 10,
  poster: null,
  posterPath: null,
  backdrop: null,
  homepage: null,
  imdbId: 'tt1',
  tvdbId: null,
  networks: [],
  seasons: null,
  episodes: null,
  episodeRuntime: null,
  inProduction: null,
  lastAirDate: null,
  nextEpisode: null,
  lastEpisode: null,
  creators: [],
  originalLanguage: 'en',
  spokenLanguages: [],
  countries: [],
  companies: [],
  collection: null,
  budget: 0,
  revenue: 0,
  keywords: [],
  certification: null,
  providers: null,
  cast: [],
  crew: { directors: ['Jane'], writers: [], composers: [], cinematographers: [] },
  trailer: null,
  videoGallery: [],
  seasonsList: [],
  altTitles: [],
  reviews: [],
  backdrops: [],
  similar: [],
  inLibrary: true,
  libStatus: 'downloaded',
  libId: 5,
  libSlug: 'films',
};

describe('découverte', () => {
  it('suggestions : regardés (Tracearr), dossiers racine, populaires de l’année', async () => {
    const year = new Date().getFullYear();
    const { calls } = fakeFetch(
      discoverRoutes({
        'GET /api/decouverte/regardes': () => ({
          body: {
            linked: true,
            seeds: 2,
            sources: ['Matrix', 'Dune'],
            results: [
              {
                ...card(41, { title: 'Because Watched' }),
                because: ['Matrix', 'Dune'],
                hits: 2,
                genreIds: [],
              },
            ],
          },
        }),
        'GET /api/decouverte/dossiers': () => ({
          body: {
            folders: [
              {
                key: 'radarr:films:/movies/kids',
                service: 'radarr',
                instance: 'Films',
                label: 'kids',
                path: '/movies/kids',
                results: [card(51, { title: 'Kids Pick' })],
              },
            ],
          },
        }),
        [`GET /api/decouverte/annee/${year}`]: () => ({
          body: {
            year,
            movies: [card(61, { title: 'Year Movie' })],
            tv: [card(62, { type: 'tv', title: 'Year Show' })],
          },
        }),
      }),
    );
    const { wrapper, router } = await mountApp(
      '/decouverte',
      bootstrapOf({ user: ADMIN, services }),
    );
    mounted.push(wrapper);
    await settle();
    // « Pour vous » par défaut : seules ses requêtes partent.
    expect(wrapper.get('[data-test="discover-tab-pour-vous"]').attributes('aria-pressed')).toBe(
      'true',
    );
    expect(calls.some((c) => c.url === '/api/decouverte')).toBe(false);
    expect(calls.some((c) => c.url.includes('/api/decouverte/annee/'))).toBe(false);
    expect(wrapper.find('[data-test="discover-by-year"]').exists()).toBe(false);
    // Recommandations personnelles (lot 31) : première rangée, titres d'origine en info-bulle.
    const watched = wrapper.get('[data-test="discover-watched"]');
    expect(watched.text()).toContain('Recommended for you');
    expect(watched.text()).toContain('based on the last 2 titles you watched');
    expect(watched.text()).toContain('Because Watched');
    expect(watched.get('[data-test="media-card-open"]').attributes('aria-description')).toBe(
      'Because you watched Matrix and Dune',
    );
    const rows = wrapper.findAll('[data-test="discover-watched"], [data-test="discover-folder"]');
    expect(rows[0]?.attributes('data-test')).toBe('discover-watched');
    const folder = wrapper.get('[data-test="discover-folder"]');
    expect(folder.text()).toContain('For “kids”');
    expect(folder.text()).toContain('Films folder');
    expect(folder.text()).toContain('Kids Pick');
    await wrapper.get('[data-test="discover-tab-par-annee"]').trigger('click');
    await settle();
    expect(router.currentRoute.value.query.onglet).toBe('par-annee');
    expect(wrapper.find('[data-test="discover-watched"]').exists()).toBe(false);
    const byYear = wrapper.get('[data-test="discover-by-year"]');
    expect(byYear.text()).toContain(`Popular in ${year}`);
    expect(byYear.text()).toContain('Year Movie');
    await byYear.get('[data-test="by-year-tv"]').trigger('click');
    await settle();
    expect(wrapper.get('[data-test="discover-by-year"]').text()).toContain('Year Show');
    expect(calls.filter((c) => c.url.includes('/api/decouverte/annee/'))).toHaveLength(1);
    expect(calls.some((c) => c.url === '/api/decouverte')).toBe(false);

    // Les mieux notés : les sections notées de l'accueil TMDB, sans les tendances.
    await wrapper.get('[data-test="discover-tab-mieux-notes"]').trigger('click');
    await settle();
    expect(router.currentRoute.value.query.onglet).toBe('mieux-notes');
    expect(wrapper.text()).toContain('Top Movie');
    expect(wrapper.text()).not.toContain('Trending One');
    expect(wrapper.text()).not.toContain('Hero Movie');
  });

  it('onglet de l’URL : « Tendances » sans les requêtes de « Pour vous »', async () => {
    const { calls } = fakeFetch(discoverRoutes());
    const { wrapper } = await mountApp(
      '/decouverte?onglet=tendances',
      bootstrapOf({ user: ADMIN, services }),
    );
    mounted.push(wrapper);
    await settle();
    expect(wrapper.text()).toContain('Hero Movie');
    expect(wrapper.text()).toContain('Trending One');
    expect(wrapper.text()).not.toContain('Top Movie');
    // « Demandé » sur l'affiche ; « Tout voir » mène à la section entière (D1).
    expect(document.querySelector('[data-test="media-card-movie-72"]')?.textContent).toContain(
      'Requested',
    );
    expect(
      document.querySelector('[data-test="discover-row-popular-movies"] a')?.getAttribute('href'),
    ).toContain('decouverte/section/popular-movies');
    expect(calls.some((c) => c.url.startsWith('/api/decouverte/mes-recommandations'))).toBe(false);
    expect(calls.some((c) => c.url.startsWith('/api/decouverte/regardes'))).toBe(false);
    expect(calls.some((c) => c.url.startsWith('/api/decouverte/dossiers'))).toBe(false);
  });

  it('onglet Collections : vos collections et celles des tendances ; une collection s’ouvre', async () => {
    const { calls } = fakeFetch(
      discoverRoutes({
        'GET /api/decouverte/collections': () => ({
          body: {
            owned: [{ id: 10, name: 'Saga', poster: null, total: 3, owned: 2 }],
            trending: [{ id: 20, name: 'Autre', poster: null, total: 2, owned: 0 }],
          },
        }),
        'GET /api/decouverte/collection/10': () => ({
          body: { name: 'Saga', poster: null, results: [card(501, { title: 'Saga 1' })] },
        }),
      }),
    );
    const { wrapper } = await mountApp(
      '/decouverte/collections',
      bootstrapOf({ user: ADMIN, services }),
    );
    mounted.push(wrapper);
    await settle();
    expect(document.querySelector('[data-test="collections-owned"]')?.textContent).toContain(
      '2 / 3 movies',
    );
    expect(document.querySelector('[data-test="collections-trending"]')?.textContent).toContain(
      'Autre',
    );
    document.querySelector<HTMLElement>('[data-test="collection-tile"]')?.click();
    await settle();
    expect(calls.some((c) => c.url === '/api/decouverte/collection/10')).toBe(true);
    expect(document.body.textContent).toContain('Saga 1');
  });

  it('« Tout voir » : section entière en grille, page suivante', async () => {
    const { calls } = fakeFetch(
      discoverRoutes({
        'GET /api/decouverte/section/top-movies': (call) => {
          const page = Number(new URL(call.url, 'http://x').searchParams.get('page'));
          return {
            body: {
              page,
              totalPages: 2,
              totalResults: 2,
              results: [card(800 + page, { title: `Top ${page}` })],
            },
          };
        },
      }),
    );
    const { wrapper } = await mountApp(
      '/decouverte/section/top-movies',
      bootstrapOf({ user: ADMIN, services }),
    );
    mounted.push(wrapper);
    await settle();
    expect(document.querySelector('[data-test="page-title"]')?.textContent).toBe(
      'Top-rated movies',
    );
    expect(wrapper.text()).toContain('Top 1');
    document.querySelector<HTMLElement>('[data-test="section-more"]')?.click();
    await settle();
    expect(wrapper.text()).toContain('Top 2');
    expect(calls.some((c) => c.url === '/api/decouverte/section/top-movies?page=2')).toBe(true);
    expect(document.querySelector('[data-test="section-more"]')).toBeNull();
  });

  it('sans compte Tracearr ni dossier : pas de rangée vide', async () => {
    fakeFetch(
      discoverRoutes({
        'GET /api/decouverte/regardes': () => ({ body: { linked: false, seeds: 0, results: [] } }),
        'GET /api/decouverte/dossiers': () => ({ body: { folders: [] } }),
      }),
    );
    const { wrapper } = await mountApp('/decouverte', bootstrapOf({ user: ADMIN, services }));
    mounted.push(wrapper);
    await settle();
    // « Pour vous » n'a rien à montrer : « Tendances » s'affiche.
    expect(wrapper.get('[data-test="discover-tab-tendances"]').attributes('aria-pressed')).toBe(
      'true',
    );
    expect(wrapper.text()).toContain('Hero Movie');
    expect(wrapper.find('[data-test="discover-watched"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="discover-folder"]').exists()).toBe(false);
  });

  it('accueil, puis recherche corrigée avec retour à la requête exacte', async () => {
    const { calls } = fakeFetch(
      discoverRoutes({
        'GET /api/decouverte/recherche': (call) => ({
          body: call.url.includes('exact=1')
            ? {
                mode: 'search',
                best: null,
                bestPerson: null,
                results: [],
                people: [],
                total: 0,
                suggestion: null,
                correctedFrom: null,
                correctedTo: null,
              }
            : {
                mode: 'search',
                best: {
                  ...card(157336, { title: 'Interstellar' }),
                  genres: ['Science-Fiction'],
                  originalTitle: null,
                },
                bestPerson: null,
                results: [card(3)],
                people: [],
                total: 2,
                suggestion: null,
                correctedFrom: 'interstelar',
                correctedTo: 'Interstellar',
              },
        }),
      }),
    );
    const { wrapper } = await mountApp('/decouverte', bootstrapOf({ user: ADMIN, services }));
    mounted.push(wrapper);
    await settle();
    expect(wrapper.text()).toContain('Hero Movie');
    expect(wrapper.find('[data-test="media-card-movie-2"] [data-test="lib-status"]').exists()).toBe(
      true,
    );
    // « À la une » : ajout direct dans l'instance par défaut (une seule : pas de menu).
    const spotlight = wrapper.get('[data-test="discover-spotlight"]');
    expect(spotlight.text()).toContain('Hero Movie');
    expect(spotlight.find('[data-test="spotlight-add-menu"]').exists()).toBe(false);
    await spotlight.get('[data-test="spotlight-add"]').trigger('click');
    expect(overlays.quickAdd).toEqual({ tmdb: { type: 'movie', id: 1 }, slug: 'films' });
    overlays.quickAdd = null;
    await wrapper.get('[data-test="discover-search"] input').setValue('interstelar');
    await new Promise((resolve) => setTimeout(resolve, 350));
    await settle();
    expect(wrapper.get('[data-test="best-match"]').text()).toContain('Interstellar');
    expect(wrapper.get('[data-test="corrected"]').text()).toContain('interstelar');
    await wrapper.get('[data-test="corrected"] a').trigger('click');
    await settle();
    expect(
      calls.some((c) => c.url.includes('/api/decouverte/recherche') && c.url.includes('exact=1')),
    ).toBe(true);
  });

  it('fiche ouverte par l’URL, ajout à la watchlist', async () => {
    const { calls } = fakeFetch(
      discoverRoutes({
        'GET /api/decouverte/detail/movie/2': () => ({ body: detail }),
        'POST /api/decouverte/watchlist/toggle': () => ({
          body: { action: 'added', tmdbId: 2, type: 'movie', id: 1 },
        }),
      }),
    );
    const { wrapper } = await mountApp(
      '/decouverte?detail=movie/2',
      bootstrapOf({ user: ADMIN, services }),
    );
    mounted.push(wrapper);
    await settle();
    const sheet = document.querySelector('[data-test="tmdb-detail"]');
    expect(sheet?.textContent).toContain('Long synopsis');
    expect(sheet?.textContent).toContain('Jane');
    document.querySelector<HTMLElement>('[data-test="detail-watchlist"]')?.click();
    await settle();
    const toggle = calls.find((c) => c.url === '/api/decouverte/watchlist/toggle');
    expect(toggle?.body).toMatchObject({ tmdbId: 2, type: 'movie', title: 'Trending One' });
    expect(toggle?.headers['x-csrf-token']).toBe('csrf-1');
  });

  it('ajout rapide : résolution, instance et profil par défaut, envoi', async () => {
    const { calls } = fakeFetch(
      discoverRoutes({
        'GET /api/decouverte/resolve/movie/1': () => ({
          body: {
            type: 'film',
            id: 1,
            tmdbId: 1,
            title: 'Hero Movie',
            year: 2020,
            poster: null,
            inLibrary: false,
            instances: [],
            candidates: [
              { slug: 'films', name: 'Films', isDefault: true, defaultQualityProfileId: 4 },
            ],
          },
        }),
        'GET /api/medias/films/films/config': () => ({
          body: {
            qualityProfiles: [
              { id: 1, name: 'Any' },
              { id: 4, name: 'HD' },
            ],
            rootFolders: [{ id: 1, path: '/movies', accessible: true, freeSpace: 0 }],
            tags: [],
            defaultQualityProfileId: null,
          },
        }),
        'POST /api/medias/films/films/add': () => ({
          body: { ok: true, movie: {}, movieId: 9 },
          status: 500,
        }),
      }),
    );
    const { wrapper } = await mountApp('/decouverte', bootstrapOf({ user: ADMIN, services }));
    mounted.push(wrapper);
    await settle();
    const { openQuickAdd } = await import('../src/app/overlays');
    openQuickAdd({ tmdb: { type: 'movie', id: 1 } });
    await settle();
    expect(document.querySelector('[data-test="quick-add-dialog"]')?.textContent).toContain(
      'Hero Movie',
    );
    document.querySelector<HTMLElement>('[data-test="qa-submit"]')?.click();
    await settle();
    const add = calls.find((c) => c.url === '/api/medias/films/films/add');
    expect(add?.body).toMatchObject({
      tmdbId: 1,
      qualityProfileId: 4,
      rootFolderPath: '/movies',
      minimumAvailability: 'released',
      searchForMovie: true,
    });
  });
});

describe('recherche globale', () => {
  const matrix = {
    type: 'film',
    id: 7,
    title: 'The Matrix',
    originalTitle: null,
    detail: null,
    year: 1999,
    hasFile: true,
    poster: null,
    inLibrary: true,
    instance: { slug: 'films', name: 'Films' },
    match: 'exact',
  };
  const typeIn = async (value: string) => {
    const input = document.querySelector<HTMLInputElement>('[data-test="global-search"] input');
    if (!input) throw new Error('champ de recherche absent');
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await new Promise((resolve) => setTimeout(resolve, 350));
    await settle();
  };
  const $ = (selector: string) => document.querySelector<HTMLElement>(selector);
  async function openSearch(routes: Record<string, FakeHandler>) {
    const fake = fakeFetch({
      'GET /api/health/services': () => ({
        body: { services: {}, instances: { radarr: [], sonarr: [] } },
      }),
      'GET /api/decouverte/watchlist/status': () => ({ body: { keys: [] } }),
      ...routes,
    });
    const { wrapper } = await mountApp('/profil', bootstrapOf({ user: ADMIN, services }));
    mounted.push(wrapper);
    await settle();
    // Bouton « Rechercher… » de la barre latérale, puis champ de la fenêtre.
    await wrapper.get('[data-test="global-search-open"]').trigger('click');
    await settle();
    return fake;
  }

  it('meilleur résultat en tête, puis en ligne ; aperçu au clic', async () => {
    await openSearch({
      'GET /api/medias/films/search': () => ({
        body: { items: [matrix], suggestion: null, year: null },
      }),
      'GET /api/medias/films/search/online': () => ({
        body: [
          {
            type: 'serie',
            id: 81189,
            tmdbId: 1396,
            tvdbId: 81189,
            title: 'Matrix Show',
            year: 2008,
            poster: null,
            hasFile: false,
            inLibrary: false,
          },
        ],
      }),
      'GET /api/tableau-de-bord/quicklook/movie/films/7': () => ({
        status: 404,
        body: { code: 'NOT_FOUND' },
      }),
    });
    await typeIn('matrix');
    expect($('[data-test="search-best"]')?.textContent).toContain('The Matrix');
    expect($('[data-test="search-best"]')?.textContent).toContain('Available');
    expect($('[data-test="search-hit-online"]')?.textContent).toContain('Matrix Show');
    expect(localStorage.getItem('hubarr.search-recent')).toBe('["matrix"]');
    $('[data-test="search-best"]')?.click();
    await settle();
    expect($('[data-test="quicklook"]')).not.toBeNull();
  });

  it('filtres de type et d’état envoyés au serveur, puce d’année, « Vouliez-vous dire… »', async () => {
    const fake = await openSearch({
      'GET /api/medias/films/search': (call) => {
        const params = new URL(call.url, 'http://x').searchParams;
        const q = params.get('q');
        if (q === 'matrx 1999') return { body: { items: [matrix], suggestion: null, year: 1999 } };
        if (q === 'The Matrix') return { body: { items: [matrix], suggestion: null, year: null } };
        return { body: { items: [], suggestion: 'The Matrix', year: null } };
      },
      'GET /api/medias/films/search/online': () => ({ body: [] }),
    });
    const searches = () =>
      fake.calls
        .filter((c) => c.url.startsWith('/api/medias/films/search?'))
        .map((c) => Object.fromEntries(new URL(c.url, 'http://x').searchParams));

    await typeIn('matrx 1999');
    expect($('[data-test="search-year"]')?.textContent).toContain('1999');
    // Retirer la puce d'année retire l'année de la requête.
    $('[data-test="search-year"] .v-chip__close')?.click();
    await new Promise((resolve) => setTimeout(resolve, 350));
    await settle();
    expect(
      document.querySelector<HTMLInputElement>('[data-test="global-search"] input')?.value,
    ).toBe('matrx');
    expect($('[data-test="search-empty"]')).not.toBeNull();
    $('[data-test="search-suggestion"]')?.click();
    await new Promise((resolve) => setTimeout(resolve, 350));
    await settle();
    expect($('[data-test="search-best"]')?.textContent).toContain('The Matrix');

    $('[data-test="search-state-missing"]')?.click();
    await settle();
    expect(searches().at(-1)).toEqual({ q: 'The Matrix', type: 'all', state: 'missing' });
    // Aucun appel en ligne avec un filtre d'état : rien n'y est téléchargé.
    const online = fake.calls.filter((c) => c.url.includes('/search/online')).length;
    $('[data-test="search-type-film"]')?.click();
    await settle();
    expect(searches().at(-1)).toEqual({ q: 'The Matrix', type: 'film', state: 'missing' });
    expect(fake.calls.filter((c) => c.url.includes('/search/online'))).toHaveLength(online);
  });
});

describe('demande Seerr (lot 7)', () => {
  const SONARR = {
    id: 0,
    name: 'Sonarr',
    isDefault: true,
    profiles: [
      { id: 4, name: 'HD-1080p' },
      { id: 6, name: 'UHD' },
    ],
    rootFolders: ['/series', '/series-enfants'],
    tags: [
      { id: 2, label: 'hubarr' },
      { id: 3, label: 'enfants' },
    ],
    profileId: 4,
    rootFolder: '/series',
    tagIds: [2],
  };
  const OPTIONS = { advanced: true, servers: [SONARR] };
  const withSeerr: BootstrapServices = {
    ...services,
    states: { ...services.states, seerr: { configured: true, disabled: false } },
  };
  const requester = (level: 'read' | 'request') => ({
    ...ADMIN,
    id: 2,
    role: 'user' as const,
    permissions: { tmdb: 'read' as const, seerr: level },
  });
  const show = { ...detail, type: 'tv', title: 'Show', inLibrary: false, libStatus: null };

  async function openDetail(level: 'read' | 'request', extra: Record<string, FakeHandler>) {
    const fake = fakeFetch(
      discoverRoutes({ 'GET /api/decouverte/detail/tv/2': () => ({ body: show }), ...extra }),
    );
    const { wrapper } = await mountApp(
      '/decouverte?detail=tv/2',
      bootstrapOf({ user: requester(level), services: withSeerr }),
    );
    mounted.push(wrapper);
    await settle();
    return fake;
  }
  const $ = (selector: string) => document.querySelector<HTMLElement>(selector);

  it('lecture seule sur Seerr : pas de bouton « Demander »', async () => {
    await openDetail('read', {});
    expect($('[data-test="tmdb-detail"]')).not.toBeNull();
    expect($('[data-test="detail-request"]')).toBeNull();
  });

  it('carte d’un titre absent : « Demander » sans droit d’ajout, rien en lecture seule', async () => {
    for (const level of ['request', 'read'] as const) {
      fakeFetch(
        discoverRoutes({
          'GET /api/decouverte/regardes': () => ({
            body: {
              linked: true,
              seeds: 1,
              sources: ['Matrix'],
              results: [{ ...card(41), because: [], hits: 1, genreIds: [] }],
            },
          }),
        }),
      );
      const { wrapper } = await mountApp(
        '/decouverte',
        bootstrapOf({ user: requester(level), services: withSeerr }),
      );
      mounted.push(wrapper);
      await settle();
      const row = wrapper.get('[data-test="discover-watched"]');
      expect(row.find('[data-test="quick-add"]').exists()).toBe(false);
      expect(row.find('[data-test="quick-request"]').exists()).toBe(level === 'request');
      wrapper.unmount();
      mounted.pop();
    }
  });

  it('saisons à demander, demandeur et quota, envoi puis notification', async () => {
    const { calls } = await openDetail('request', {
      'GET /api/decouverte/demande/tv/2': () => ({
        body: {
          state: 'partial',
          requester: { id: 7, name: 'Bob' },
          quota: { limit: 5, remaining: 3, days: 7, restricted: false },
          seasons: [
            { number: 1, episodeCount: 10, state: 'available' },
            { number: 2, episodeCount: 8, state: 'none' },
            { number: 3, episodeCount: 6, state: 'none' },
          ],
          options: { ...OPTIONS, advanced: false },
        },
      }),
      'POST /api/decouverte/demande': () => ({ body: { status: 'approved' } }),
    });
    // Sans écriture sur Sonarr : « Demander » seul.
    expect($('[data-test="detail-add"]')).toBeNull();
    $('[data-test="detail-request"]')?.click();
    await settle();
    expect($('[data-test="request-requester"]')?.textContent).toContain('Bob');
    expect($('[data-test="request-quota"]')?.textContent).toContain('3 requests left out of 5');
    expect($('[data-test="request-season-state-1"]')?.textContent).toBe('Available');
    expect($('[data-test="request-submit"]')?.textContent).toContain('Request 2 seasons');
    // Bob sans « Demandes avancées » dans Seerr : options non proposées.
    expect($('[data-test="request-profile"]')).toBeNull();
    expect($('[data-test="request-options-default"]')?.textContent).toContain('Bob needs');
    $('[data-test="request-season-3"] input')?.click();
    await settle();
    $('[data-test="request-submit"]')?.click();
    await settle();
    expect(calls.find((c) => c.url === '/api/decouverte/demande')?.body).toEqual({
      type: 'tv',
      id: 2,
      seasons: [2],
    });
    expect(document.body.textContent).toContain('Request sent to Seerr and approved.');
  });

  it('options préremplies (profil, dossier, étiquettes) envoyées ; refus de Seerr traduit', async () => {
    const { calls } = await openDetail('request', {
      'GET /api/decouverte/demande/tv/2': () => ({
        body: {
          state: 'none',
          requester: null,
          quota: null,
          seasons: [{ number: 1, episodeCount: 10, state: 'none' }],
          options: {
            ...OPTIONS,
            servers: [SONARR, { ...SONARR, id: 1, name: 'Sonarr Anime', isDefault: false }],
          },
        },
      }),
      'POST /api/decouverte/demande': () => ({
        status: 403,
        body: { code: 'SEERR_QUOTA_EXCEEDED', message: 'decouverte.request.error.quota' },
      }),
    });
    $('[data-test="detail-request"]')?.click();
    await settle();
    expect($('[data-test="request-requester"]')?.textContent).toContain('Seerr API key');
    // Plusieurs serveurs : choix proposé, celui par défaut présélectionné.
    expect($('[data-test="request-server"]')?.textContent).toContain('Sonarr (default)');
    expect($('[data-test="request-profile"]')?.textContent).toContain('HD-1080p');
    expect($('[data-test="request-folder"]')?.textContent).toContain('/series');
    expect($('[data-test="request-tags"]')?.textContent).toContain('hubarr');
    $('[data-test="request-submit"]')?.click();
    await settle();
    expect(calls.find((c) => c.url === '/api/decouverte/demande')?.body).toEqual({
      type: 'tv',
      id: 2,
      seasons: [1],
      serverId: 0,
      profileId: 4,
      rootFolder: '/series',
      tags: [2],
    });
    expect($('[data-test="request-error"]')?.textContent).toBe('Request quota reached on Seerr.');
  });
});
