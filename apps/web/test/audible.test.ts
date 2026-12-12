// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Audible (ticket #459) : fonctions pures (couverture proxifiée, site
// d'un marché, prochain tome, recherche Chaptarr) ; entrée du menu (service
// activé) ; écran monté : grille des suivis (comme les Séries), prochain tome,
// motif d'échec, rappel vers le
// Profil sans appareil, historique ; recherche puis suivi ; détail d'une série
// (état des tomes, badge « Dans Chaptarr » ou bouton d'ajout) ; suivis liés à
// un livre de Chaptarr (#461).

import type { AudibleFollow, AudibleFollowsResponse, BootstrapServices } from '@hubarr/shared';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildDrawerSections } from '../src/app/drawer';
import { setLocale } from '../src/app/plugins/i18n';
import {
  audibleImageUrl,
  chaptarrTerm,
  latestReleases,
  linkedFollows,
  marketLabel,
  nextBook,
  upcomingReleases,
} from '../src/features/audible/audible-api';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, settle, type FakeCall } from './helpers';

beforeAll(async () => {
  await setLocale('en');
});
const mounted: VueWrapper[] = [];
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

const SERIES: AudibleFollow = {
  id: 1,
  kind: 'series',
  asin: 'B0PHARE001',
  market: 'fr',
  title: 'Les Chroniques du Phare',
  authors: 'Maëlle Kerbrat',
  image: 'B0PHARE102._SL500_.jpg',
  url: 'https://www.audible.fr/pd/B0PHARE001',
  books: [
    {
      asin: 'B0PHARE101',
      title: 'La Lanterne',
      subtitle: null,
      sequence: '1',
      releaseDate: '2024-03-01',
      state: 'released',
      image: 'B0PHARE101._SL500_.jpg',
      url: 'https://www.audible.fr/pd/B0PHARE101',
      chaptarrId: 7,
    },
    {
      asin: 'B0PHARE103',
      title: 'Le Dernier Gardien',
      subtitle: null,
      sequence: '3',
      releaseDate: '2027-02-01',
      state: 'announced',
      image: null,
      url: 'https://www.audible.fr/pd/B0PHARE103',
      chaptarrId: null,
    },
  ],
  nextAsin: 'B0PHARE103',
  lastCheckedAt: '2026-12-11T08:00:00.000Z',
  lastError: null,
  createdAt: '2026-12-01T08:00:00.000Z',
};

const BOOK: AudibleFollow = {
  ...SERIES,
  id: 2,
  kind: 'book',
  asin: 'B0GLACE001',
  title: 'Le Silence des Glaciers',
  image: null,
  books: [],
  nextAsin: null,
  lastCheckedAt: null,
  lastError: 'unreachable',
};

const RESPONSE: AudibleFollowsResponse = {
  follows: [SERIES, BOOK],
  market: 'fr',
  chaptarr: true,
  devices: 0,
  checking: false,
};

describe('fonctions pures', () => {
  it('couverture proxifiée, site du marché, prochain tome, recherche Chaptarr', () => {
    expect(audibleImageUrl('51ab+c._SL500_.jpg')).toBe('api/audible/images/51ab%2Bc._SL500_.jpg');
    expect(audibleImageUrl(null)).toBeNull();
    expect(marketLabel('uk')).toBe('audible.co.uk');
    expect(nextBook(SERIES)?.asin).toBe('B0PHARE103');
    expect(nextBook(BOOK)).toBeNull();
    expect(chaptarrTerm({ title: 'La Lanterne' }, 'Maëlle Kerbrat, Autre')).toBe(
      'La Lanterne Maëlle Kerbrat',
    );
    expect(chaptarrTerm({ title: 'La Lanterne' }, '')).toBe('La Lanterne');
  });

  it('sorties : tomes sortis seulement, plus récents d’abord, sans doublon, limitées', () => {
    const [first] = SERIES.books;
    if (first === undefined) throw new Error('fixture sans tome');
    const released = (asin: string, releaseDate: string) => ({
      ...first,
      asin,
      releaseDate,
    });
    const series = {
      ...SERIES,
      books: [
        released('B0A0000001', '2024-01-01'),
        released('B0A0000002', '2025-05-01'),
        ...SERIES.books,
      ],
    };
    // Le même tome suivi seul n'apparaît qu'une fois.
    const single = { ...BOOK, books: [released('B0A0000002', '2025-05-01')] };
    expect(latestReleases([series, single]).map((r) => r.book.asin)).toEqual([
      'B0A0000002',
      'B0PHARE101',
      'B0A0000001',
    ]);
    expect(latestReleases([series], 2)).toHaveLength(2);
  });

  it('à venir : annoncés du plus proche au plus lointain, date inconnue à la fin, sans doublon', () => {
    const [, announced] = SERIES.books;
    if (announced === undefined) throw new Error('fixture sans tome annoncé');
    const book = (asin: string, releaseDate: string | null, state: 'announced' | 'unknown') => ({
      ...announced,
      asin,
      releaseDate,
      state,
    });
    const series = {
      ...SERIES,
      books: [
        ...SERIES.books,
        book('B0A0000010', null, 'unknown'),
        book('B0A0000011', '2026-12-20', 'announced'),
      ],
    };
    // Le même tome suivi seul n'apparaît qu'une fois ; les tomes sortis sont écartés.
    const single = { ...BOOK, books: [book('B0A0000011', '2026-12-20', 'announced')] };
    expect(upcomingReleases([series, single]).map((r) => r.book.asin)).toEqual([
      'B0A0000011',
      'B0PHARE103',
      'B0A0000010',
    ]);
    expect(upcomingReleases([series], 2).map((r) => r.book.asin)).toEqual([
      'B0A0000011',
      'B0PHARE103',
    ]);
    expect(upcomingReleases([BOOK])).toEqual([]);
  });

  it('suivis liés à un livre de Chaptarr : livre suivi, ou série qui le contient', () => {
    const ids = (book: { id: number; asin: string | null }) =>
      linkedFollows([SERIES, BOOK], book).map((follow) => follow.id);
    // Rapproché par Chaptarr (tome 1 de la série).
    expect(ids({ id: 7, asin: null })).toEqual([1]);
    // Par l'ASIN d'un tome, ou du livre suivi seul (casse ignorée).
    expect(ids({ id: 99, asin: 'b0phare103' })).toEqual([1]);
    expect(ids({ id: 99, asin: 'B0GLACE001' })).toEqual([2]);
    expect(ids({ id: 99, asin: null })).toEqual([]);
  });
});

const services: BootstrapServices = {
  states: { audible: { configured: true, disabled: false } },
  instances: { radarr: [], sonarr: [] },
  sidebar: {},
};

describe('menu', () => {
  it('entrée Audible pour tout compte, service activé seulement', () => {
    const keys = (value: BootstrapServices, admin: boolean) =>
      buildDrawerSections(value, { admin }).flatMap((section) =>
        section.items.map((item) => item.key),
      );
    expect(keys(services, true)).toContain('audible');
    expect(keys(services, false)).toContain('audible');
    expect(keys({ ...services, states: {} }, true)).not.toContain('audible');
  });
});

describe('écran', () => {
  function routes(calls: FakeCall[] = [], body: AudibleFollowsResponse = RESPONSE) {
    fakeFetch({
      'GET /api/health/services': () => ({ body: { services: { audible: true } } }),
      'GET /api/audible': () => ({ body }),
      'GET /api/audible/recherche': (call) => {
        calls.push(call);
        return {
          body: {
            market: 'fr',
            items: [
              {
                asin: 'B0GLACE009',
                kind: 'book',
                title: 'Les Glaces',
                subtitle: null,
                authors: 'Maëlle Kerbrat',
                narrators: '',
                image: null,
                releaseDate: '2027-01-10',
                series: [{ asin: 'B0PHARE001', title: 'Les Chroniques du Phare', sequence: '5' }],
                url: 'https://www.audible.fr/pd/B0GLACE009',
                following: false,
              },
            ],
          },
        };
      },
      'POST /api/audible/add': (call) => {
        calls.push(call);
        return { body };
      },
      'POST /api/audible/check': (call) => {
        calls.push(call);
        return { body };
      },
    });
  }

  it('suivis, prochain tome, motif d’échec, rappel vers le Profil, historique', async () => {
    routes();
    const { wrapper } = await mountApp('/audible', bootstrapOf({ user: ADMIN, services }));
    mounted.push(wrapper);
    await settle();
    // Grille d'affiches comme les Séries : tomes sortis / connus, prochain tome
    // et sa date sous l'affiche ; motif d'échec à la place de la puce.
    const cards = wrapper.findAll('[data-test="audible-follow"]');
    expect(cards).toHaveLength(2);
    expect(cards[0]?.text()).toContain('Les Chroniques du Phare');
    expect(cards[0]?.text()).toContain('1/2');
    expect(cards[0]?.text()).toContain('Book 3 ·');
    expect(cards[0]?.attributes('data-error')).toBeUndefined();
    expect(cards[1]?.attributes('data-error')).toBe('unreachable');
    expect(cards[1]?.text()).toContain('Error');
    expect(wrapper.find('[data-test="audible-push-hint"]').exists()).toBe(true);
    // Onglet « À venir » (#482), gardé dans l'URL : le tome annoncé de la série.
    await wrapper.get('[data-test="detail-tab-upcoming"]').trigger('click');
    await settle();
    expect(wrapper.vm.$route.query.onglet).toBe('upcoming');
    expect(wrapper.find('[data-test="audible-follows"]').exists()).toBe(false);
    const upcoming = wrapper.findAll('[data-test="audible-upcoming"]');
    expect(upcoming).toHaveLength(1);
    expect(upcoming[0]?.text()).toContain('Book 3 · Le Dernier Gardien');
    expect(upcoming[0]?.text()).toContain('Les Chroniques du Phare');
    expect(wrapper.find('[data-test="audible-release"]').exists()).toBe(false);
    // Onglet « Sorties » : tomes sortis, du plus récent au plus ancien.
    await wrapper.get('[data-test="detail-tab-releases"]').trigger('click');
    await settle();
    expect(wrapper.vm.$route.query.onglet).toBe('releases');
    expect(wrapper.find('[data-test="audible-upcoming"]').exists()).toBe(false);
    const releases = wrapper.findAll('[data-test="audible-release"]');
    expect(releases).toHaveLength(1);
    expect(releases[0]?.text()).toContain('Book 1 · La Lanterne');
    expect(releases[0]?.text()).toContain('Les Chroniques du Phare');
  });

  it('« Date inconnue » pour un tome sans date, état vide de chaque onglet', async () => {
    const [, announced] = SERIES.books;
    if (announced === undefined) throw new Error('fixture sans tome annoncé');
    const unknown = { ...announced, releaseDate: null, state: 'unknown' as const };
    routes([], { ...RESPONSE, follows: [{ ...SERIES, books: [unknown] }] });
    const { wrapper } = await mountApp(
      '/audible?onglet=upcoming',
      bootstrapOf({ user: ADMIN, services }),
    );
    mounted.push(wrapper);
    await settle();
    const upcoming = wrapper.findAll('[data-test="audible-upcoming"]');
    expect(upcoming).toHaveLength(1);
    expect(upcoming[0]?.get('[data-test="audible-release-date"]').text()).toBe('Unknown date');
    expect(wrapper.find('[data-test="empty-state"]').exists()).toBe(false);
    // Aucun tome sorti : état vide de l'onglet « Sorties ».
    await wrapper.get('[data-test="detail-tab-releases"]').trigger('click');
    await settle();
    expect(wrapper.get('[data-test="empty-state"]').text()).toContain(
      'No book of your follows has come out yet.',
    );
  });

  it('recherche dans le marché par défaut, suivi du livre ou de sa série', async () => {
    const calls: FakeCall[] = [];
    routes(calls);
    const { wrapper } = await mountApp('/audible', bootstrapOf({ user: ADMIN, services }));
    mounted.push(wrapper);
    await settle();
    await wrapper.get('[data-test="audible-follow-open"]').trigger('click');
    await settle();
    const dialog = () => document.querySelector('[data-test="audible-search-dialog"]');
    const input = dialog()?.querySelector<HTMLInputElement>(
      '[data-test="audible-search-input"] input',
    );
    expect(input).toBeTruthy();
    if (!input) return;
    input.value = 'glaces';
    input.dispatchEvent(new Event('input'));
    dialog()?.querySelector<HTMLButtonElement>('[data-test="audible-search-submit"]')?.click();
    await settle();
    expect(calls[0]?.url).toContain('q=glaces');
    expect(calls[0]?.url).toContain('market=fr');
    expect(dialog()?.querySelectorAll('[data-test="audible-search-result"]')).toHaveLength(1);
    dialog()
      ?.querySelector<HTMLButtonElement>('[data-test="audible-search-follow-series"]')
      ?.click();
    await settle();
    const add = calls.find((call) => call.url.endsWith('/api/audible/add'));
    expect(add?.body).toEqual({ kind: 'series', asin: 'B0PHARE001', market: 'fr' });
    expect(add?.headers['x-csrf-token']).toBe('csrf-1');
  });

  it('détail : état des tomes, badge Chaptarr ou bouton d’ajout', async () => {
    routes();
    const { wrapper } = await mountApp('/audible', bootstrapOf({ user: ADMIN, services }));
    mounted.push(wrapper);
    await settle();
    await wrapper.get('[data-test="audible-follow"] button').trigger('click');
    await settle();
    expect(document.querySelector('[data-test="audible-follow-next"]')?.textContent).toContain(
      'Le Dernier Gardien',
    );
    const books = [...document.querySelectorAll('[data-test="audible-book"]')];
    expect(books).toHaveLength(2);
    expect(books[0]?.querySelector('[data-test="audible-in-chaptarr"]')).toBeTruthy();
    expect(books[0]?.querySelector('[data-test="audible-add-chaptarr"]')).toBeNull();
    expect(books[1]?.querySelector('[data-test="audible-add-chaptarr"]')).toBeTruthy();
    expect(books[1]?.querySelector('[data-test="audible-book-state"]')?.textContent).toContain(
      'Announced',
    );
  });

  it('?suivi= (lien du Calendrier, #460) ouvre le détail, retiré de l’URL à la fermeture', async () => {
    routes();
    const { wrapper, router } = await mountApp(
      '/audible?suivi=2',
      bootstrapOf({ user: ADMIN, services }),
    );
    mounted.push(wrapper);
    await settle();
    const dialog = document.querySelector('[data-test="audible-follow-dialog"]');
    expect(dialog?.textContent).toContain('Le Silence des Glaciers');
    dialog?.querySelector<HTMLButtonElement>('[data-test="dialog-close"]')?.click();
    await settle();
    expect(router.currentRoute.value.query.suivi).toBeUndefined();
  });

  it('« Tout vérifier » relance le relevé', async () => {
    const calls: FakeCall[] = [];
    routes(calls);
    const { wrapper } = await mountApp('/audible', bootstrapOf({ user: ADMIN, services }));
    mounted.push(wrapper);
    await settle();
    await wrapper.get('[data-test="audible-check-all"]').trigger('click');
    await settle();
    expect(calls.some((call) => call.url.endsWith('/api/audible/check'))).toBe(true);
  });
});
