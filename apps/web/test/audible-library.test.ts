// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Audible, bibliothèque des suivis et fiche en page (#532) : critères ↔
// URL, recherche, filtre et tri, compteurs, puce et barre d'un suivi ; écran
// monté : recherche et filtre gardés dans l'URL, vues liste et tableau, mode
// d'ouverture selon la préférence du compte (#558), fiche
// `/audible/:id` (état, tomes, Chaptarr, ne plus suivre), redirection de
// l'ancien `?suivi=<id>`.

import {
  DEFAULT_USER_PREFERENCES,
  type AudibleFollow,
  type AudibleFollowsResponse,
} from '@hubarr/shared';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { setLocale } from '../src/app/plugins/i18n';
import {
  audibleFilterCounts,
  audibleLibrary,
  audibleQueryFromRoute,
  audibleRouteQueryOf,
  followNext,
  followProgress,
  followStatus,
} from '../src/features/audible/library';
import { AUDIBLE_SERVICES as services, BOOK, RESPONSE, SERIES } from './audible-fixtures';
import {
  ADMIN,
  WIDE_DESKTOP_WIDTH,
  bootstrapOf,
  fakeFetch,
  mountApp,
  setViewportWidth,
  settle,
  type FakeCall,
} from './helpers';

beforeAll(async () => {
  await setLocale('en');
});
const mounted: VueWrapper[] = [];
afterEach(() => {
  setViewportWidth(WIDE_DESKTOP_WIDTH);
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

/** Troisième suivi : série complète, ajoutée en dernier, d'un autre auteur. */
const DONE: AudibleFollow = {
  ...SERIES,
  id: 3,
  asin: 'B0ABYSSE01',
  title: 'Échos de l’Abysse',
  authors: 'Aurélien Bois',
  books: SERIES.books.slice(0, 1),
  nextAsin: null,
  createdAt: '2026-12-10T08:00:00.000Z',
};
const FOLLOWS = [SERIES, BOOK, DONE];

const t = (key: string, values?: Record<string, unknown>) =>
  values === undefined ? key : `${key} ${JSON.stringify(values)}`;

describe('fonctions pures', () => {
  it('critères ↔ URL : valeurs inconnues ignorées, valeurs par défaut retirées', () => {
    expect(audibleQueryFromRoute({ q: ' phare ', filtre: 'book', tri: 'next' })).toEqual({
      q: 'phare',
      filter: 'book',
      sort: 'next',
    });
    expect(audibleQueryFromRoute({ filtre: 'nope', tri: ['added', 'title'] })).toEqual({
      q: '',
      filter: 'all',
      sort: 'added',
    });
    // L'onglet est gardé, les critères par défaut disparaissent de l'URL.
    expect(
      audibleRouteQueryOf(
        { onglet: 'follows', q: 'old', tri: 'author' },
        { q: '', filter: 'upcoming', sort: 'title' },
      ),
    ).toEqual({ onglet: 'follows', filtre: 'upcoming' });
  });

  it('recherche sans accents (titre, auteurs, tomes), filtre et compteurs', () => {
    const titles = (q: string, filter: 'all' | 'series' | 'book' | 'upcoming' = 'all') =>
      audibleLibrary(FOLLOWS, { q, filter, sort: 'title' }).map((follow) => follow.id);
    expect(titles('echos')).toEqual([3]);
    expect(titles('maelle')).toEqual([2, 1]);
    // Titre d'un tome.
    expect(titles('gardien')).toEqual([1]);
    expect(titles('', 'book')).toEqual([2]);
    expect(titles('', 'series')).toEqual([3, 1]);
    // Avec un tome annoncé ou à date inconnue.
    expect(titles('', 'upcoming')).toEqual([1]);
    // Sans statut dans la réponse : tome sorti manquant, tome annoncé à venir.
    expect(audibleFilterCounts(FOLLOWS, '')).toEqual({
      all: 3,
      series: 2,
      book: 1,
      upcoming: 1,
      monitored: 3,
      unmonitored: 0,
      complete: 0,
      missing: 2,
      not_found: 0,
    });
    expect(audibleFilterCounts(FOLLOWS, 'kerbrat')).toMatchObject({
      all: 2,
      series: 1,
      book: 1,
      upcoming: 1,
    });
  });

  it('tri : titre, auteur, prochaine sortie (sans tome annoncé à la fin), ajout récent', () => {
    const order = (sort: 'title' | 'author' | 'next' | 'added') =>
      audibleLibrary(FOLLOWS, { q: '', filter: 'all', sort }).map((follow) => follow.id);
    expect(order('title')).toEqual([3, 2, 1]);
    expect(order('author')).toEqual([3, 2, 1]);
    expect(order('next')).toEqual([1, 3, 2]);
    // Même date d'ajout : par titre.
    expect(order('added')).toEqual([3, 2, 1]);
  });

  it('puce, barre et prochain tome d’un suivi', () => {
    expect(followStatus(t, SERIES)).toMatchObject({ label: '1/2', color: 'info' });
    expect(followStatus(t, DONE)).toMatchObject({ label: '1/1', color: 'success' });
    expect(followStatus(t, BOOK)).toEqual({
      label: 'audible.follow.error_short',
      color: 'error',
      title: 'audible.error.unreachable',
    });
    expect(followProgress(SERIES)).toBe(50);
    expect(followProgress({ ...BOOK, books: SERIES.books.slice(0, 1) })).toBeNull();
    expect(followNext(t, (date) => date, SERIES)).toBe(
      'audible.follow.next_short {"sequence":"3","date":"2027-02-01"}',
    );
    expect(followNext(t, (date) => date, DONE)).toBeNull();
  });
});

describe('écran', () => {
  const BODY: AudibleFollowsResponse = { ...RESPONSE, follows: FOLLOWS };

  function routes(calls: FakeCall[] = []) {
    fakeFetch({
      'GET /api/health/services': () => ({ body: { services: { audible: true } } }),
      'GET /api/audible': () => ({ body: BODY }),
      'POST /api/audible/1/delete': (call) => {
        calls.push(call);
        return { body: { ...BODY, follows: [BOOK, DONE] } };
      },
      'POST /api/audible/1/check': (call) => {
        calls.push(call);
        return { body: BODY };
      },
    });
  }

  async function mount(path: string) {
    const app = await mountApp(path, bootstrapOf({ user: ADMIN, services }));
    mounted.push(app.wrapper);
    await settle();
    return app;
  }

  const titles = (wrapper: VueWrapper) =>
    wrapper.findAll('[data-test="audible-follow"]').map((card) => card.text());

  it('bibliothèque : recherche et filtre de l’URL, compteurs, aucun résultat', async () => {
    routes();
    const { wrapper, router } = await mount('/audible?q=kerbrat&tri=added');
    // Recherche de l'URL : les deux suivis de l'auteure (même date d'ajout : par titre).
    expect(titles(wrapper)).toHaveLength(2);
    expect(titles(wrapper)[0]).toContain('Le Silence des Glaciers');
    expect(wrapper.get('[data-test="audible-filter-series"]').text()).toContain('1');
    // Filtre en puce, écrit dans l'URL avec la recherche et le tri.
    await wrapper.get('[data-test="audible-filter-book"]').trigger('click');
    await settle();
    expect(router.currentRoute.value.query).toEqual({ q: 'kerbrat', filtre: 'book', tri: 'added' });
    expect(titles(wrapper)).toHaveLength(1);
    expect(titles(wrapper)[0]).toContain('Le Silence des Glaciers');
    // Rien ne correspond : état vide et remise à zéro (le tri reste).
    await router.replace({ query: { q: 'introuvable' } });
    await settle();
    expect(wrapper.find('[data-test="audible-no-match"]').exists()).toBe(true);
    await wrapper.get('[data-test="audible-reset-filters"]').trigger('click');
    await settle();
    expect(router.currentRoute.value.query).toEqual({});
    expect(titles(wrapper)).toHaveLength(3);
  });

  it('vues liste et tableau ; un suivi ouvre sa fiche', async () => {
    routes();
    const { wrapper, router } = await mount('/audible');
    await wrapper.get('[data-test="view-extended"]').trigger('click');
    await settle();
    expect(wrapper.findAll('[data-test="audible-follow"]')).toHaveLength(3);
    expect(wrapper.find('[data-test="audible-list"]').exists()).toBe(true);
    await wrapper.get('[data-test="view-table"]').trigger('click');
    await settle();
    const rows = wrapper.findAll('tr[data-test="audible-follow"]');
    expect(rows).toHaveLength(3);
    await rows[0]?.trigger('click');
    await settle();
    expect(router.currentRoute.value.name).toBe('audible-follow');
    expect(router.currentRoute.value.params.id).toBe('3');
  });

  it('préférence du compte (#558) : mur à l’ouverture ; auto : liste sur mobile', async () => {
    routes();
    const app = await mountApp(
      '/audible',
      bootstrapOf({
        user: ADMIN,
        services,
        userPreferences: { ...DEFAULT_USER_PREFERENCES, audibleView: 'wall' },
      }),
    );
    mounted.push(app.wrapper);
    await settle();
    expect(app.wrapper.find('[data-test="audible-grid"].hb-library-grid--wall').exists()).toBe(
      true,
    );
    app.wrapper.unmount();
    setViewportWidth(390);
    const mobile = await mount('/audible');
    expect(mobile.wrapper.find('[data-test="audible-list"]').exists()).toBe(true);
  });

  it('fiche : état, prochain tome, tomes, badge Chaptarr ou bouton d’ajout, vérifier', async () => {
    const calls: FakeCall[] = [];
    routes(calls);
    const { wrapper } = await mount('/audible/1');
    expect(wrapper.get('[data-test="audible-follow-title"]').text()).toBe(
      'Les Chroniques du Phare',
    );
    expect(wrapper.get('[data-test="audible-follow-state"]').text()).toContain(
      '1 of 2 books available',
    );
    expect(wrapper.get('[data-test="audible-follow-next"]').text()).toContain('Le Dernier Gardien');
    const books = wrapper.findAll('[data-test="audible-book"]');
    expect(books).toHaveLength(2);
    expect(books[0]?.get('[data-test="audible-book-badge"]').text()).toBe('B1');
    expect(books[0]?.find('[data-test="audible-in-chaptarr"]').exists()).toBe(true);
    expect(books[1]?.find('[data-test="audible-add-chaptarr"]').exists()).toBe(true);
    expect(books[1]?.get('[data-test="audible-book-status"]').text()).toBe('Upcoming');
    // Série : pas de bouton Chaptarr dans la rangée d'actions.
    expect(wrapper.find('[data-test="audible-follow-chaptarr"]').exists()).toBe(false);
    await wrapper.get('[data-test="audible-check"]').trigger('click');
    await settle();
    expect(calls.some((call) => call.url.endsWith('/api/audible/1/check'))).toBe(true);
  });

  it('fiche d’un livre seul : motif d’échec, bouton Chaptarr dans la rangée d’actions', async () => {
    routes();
    const [first] = SERIES.books;
    if (first === undefined) throw new Error('fixture sans tome');
    fakeFetch({
      'GET /api/health/services': () => ({ body: { services: { audible: true } } }),
      'GET /api/audible': () => ({
        body: { ...BODY, follows: [{ ...BOOK, books: [{ ...first, chaptarrId: null }] }] },
      }),
    });
    const { wrapper } = await mount('/audible/2');
    expect(wrapper.get('[data-test="audible-follow-error"]').text()).toContain(
      'Audible is not responding.',
    );
    expect(wrapper.get('[data-test="audible-follow-chaptarr"]').text()).toContain(
      'Add to Chaptarr',
    );
  });

  it('ne plus suivre : confirmation, retour à la bibliothèque', async () => {
    const calls: FakeCall[] = [];
    routes(calls);
    const { wrapper, router } = await mount('/audible/1');
    await wrapper.get('[data-test="audible-unfollow"]').trigger('click');
    await settle();
    document.querySelector<HTMLButtonElement>('[data-test="confirm"]')?.click();
    await settle();
    const removed = calls.find((call) => call.url.endsWith('/api/audible/1/delete'));
    expect(removed?.headers['x-csrf-token']).toBe('csrf-1');
    expect(router.currentRoute.value.name).toBe('audible');
  });

  it('suivi inconnu : état « introuvable » ; ancien ?suivi= redirigé vers la fiche', async () => {
    routes();
    const missing = await mount('/audible/99');
    expect(missing.wrapper.find('[data-test="audible-follow-not-found"]').exists()).toBe(true);
    const { router } = await mount('/audible?suivi=2');
    expect(router.currentRoute.value.name).toBe('audible-follow');
    expect(router.currentRoute.value.params.id).toBe('2');
  });

  it('mobile, Audible en lecture : « Suivre » flottant, barre d’actions de la fiche', async () => {
    setViewportWidth(390);
    routes();
    const reader = { ...ADMIN, role: 'user' as const, permissions: { audible: 'read' as const } };
    const app = await mountApp('/audible', bootstrapOf({ user: reader, services }));
    mounted.push(app.wrapper);
    await settle();
    const $ = (selector: string) => document.querySelector(selector);
    // Le bouton de l'en-tête laisse la place au bouton flottant, comme Chaptarr.
    expect($('.page-header [data-test="audible-follow-open"]')).toBeNull();
    const fab = $('.service-fab [data-test="audible-follow-open"]');
    expect(fab).not.toBeNull();
    (fab as HTMLButtonElement).click();
    await settle();
    expect($('[data-test="audible-search-dialog"]')).not.toBeNull();
    expect(app.router.currentRoute.value.query.action).toBeUndefined();
    // La lecture suffit pour agir : barre d'actions de la fiche d'un suivi.
    await app.router.push('/audible/1');
    await settle();
    expect($('[data-test="action-bar"] [data-test="audible-check"]')).not.toBeNull();
  });
});
