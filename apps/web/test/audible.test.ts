// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Audible (ticket #459) : fonctions pures (couverture proxifiée, site
// d'un marché, prochain tome, recherche Chaptarr) ; entrée du menu (service
// activé, rangée dans la famille Livres, #532) ; écran monté : grille des suivis (comme les Séries), prochain tome,
// motif d'échec, rappel vers le
// Profil sans appareil, historique ; recherche puis suivi (formulaire de
// l'ajout en deux étapes, #544 : `audible-add-bulk.test.ts`) ; suivis liés à un
// livre de Chaptarr (#461). Bibliothèque et fiche d'un suivi (#532) :
// `audible-library.test.ts`.

import type { AudibleFollowsResponse, BootstrapServices } from '@hubarr/shared';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildDrawerSections } from '../src/app/drawer';
import { dockCandidates } from '../src/app/mobile-nav';
import { shownBookServices } from '../src/app/services';
import { setLocale } from '../src/app/plugins/i18n';
import {
  audibleImageUrl,
  chaptarrTerm,
  latestReleases,
  linkedFollows,
  marketLabel,
  nextBook,
  releaseCountdown,
  upcomingReleases,
} from '../src/features/audible/audible-api';
import { AUDIBLE_SERVICES as services, BOOK, RESPONSE, SERIES } from './audible-fixtures';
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

describe('décompte des sorties à venir (#598)', () => {
  it('jours restants jusqu’à un mois, sinon null', () => {
    const now = new Date(2026, 11, 18, 23, 30);
    expect(releaseCountdown('2026-12-18', 'fr', now)).toBe('aujourd’hui');
    expect(releaseCountdown('2026-12-19', 'en', now)).toBe('tomorrow');
    expect(releaseCountdown('2027-01-07', 'fr', now)).toBe('dans 20 jours');
    expect(releaseCountdown('2027-01-17', 'en', now)).toBe('in 30 days');
    // Au-delà d'un mois, déjà passée, ou sans date : la date telle quelle.
    expect(releaseCountdown('2027-01-18', 'fr', now)).toBeNull();
    expect(releaseCountdown('2026-12-17', 'fr', now)).toBeNull();
    expect(releaseCountdown(null, 'fr', now)).toBeNull();
  });
});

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

  it('famille Livres (#532) : ligne Audible du groupe, dock « Livres », masquable', () => {
    const both: BootstrapServices = {
      ...services,
      states: { ...services.states, chaptarr: { configured: true, disabled: false } },
    };
    const books = buildDrawerSections(both, { admin: true })
      .flatMap((section) => section.items)
      .find((item) => item.key === 'books');
    expect(books?.children?.map((row) => [row.key, row.label, row.to])).toEqual([
      ['chaptarr', 'Chaptarr', { name: 'chaptarr' }],
      ['audible', 'Audible', { name: 'audible' }],
    ]);
    expect(shownBookServices(both)).toEqual(['chaptarr', 'audible']);
    expect(shownBookServices({ ...both, sidebar: { audible: false } })).toEqual(['chaptarr']);
    const dock = dockCandidates(both, {}, localStorage).get('books');
    expect([...(dock?.services ?? [])]).toEqual(['chaptarr', 'audible']);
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
    // Tri par titre (#532) : le livre seul, puis la série.
    const cards = wrapper.findAll('[data-test="audible-follow"]');
    expect(cards).toHaveLength(2);
    expect(cards[1]?.text()).toContain('Les Chroniques du Phare');
    expect(cards[1]?.text()).toContain('1/2');
    expect(cards[1]?.text()).toContain('Book 3 ·');
    expect(cards[1]?.attributes('data-error')).toBeUndefined();
    expect(cards[0]?.attributes('data-error')).toBe('unreachable');
    expect(cards[0]?.text()).toContain('Error');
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

  it('rappel seulement si rien ne reçoit les sorties ; lien vers les canaux pour un admin (#503)', async () => {
    const hint = async (user: typeof ADMIN, recipients: AudibleFollowsResponse['recipients']) => {
      routes([], { ...RESPONSE, recipients });
      const { wrapper } = await mountApp('/audible', bootstrapOf({ user, services }));
      mounted.push(wrapper);
      await settle();
      return {
        shown: wrapper.find('[data-test="audible-push-hint"]').exists(),
        channels: wrapper.find('[data-test="audible-push-channels-link"]').exists(),
      };
    };
    // Admin sans appareil ni canal : rappel vers le Profil et vers les canaux.
    expect(await hint(ADMIN, { devices: 0, channels: 0 })).toEqual({ shown: true, channels: true });
    // Un canal actif (ntfy…) ou un appareil abonné suffit : pas de rappel.
    expect(await hint(ADMIN, { devices: 0, channels: 1 })).toEqual({
      shown: false,
      channels: false,
    });
    expect(await hint(ADMIN, { devices: 1, channels: 0 })).toEqual({
      shown: false,
      channels: false,
    });
    // Compte non admin : rappel vers le Profil seulement.
    const user = {
      ...ADMIN,
      id: 2,
      role: 'user' as const,
      permissions: { audible: 'read' as const },
    };
    expect(await hint(user, { devices: 0, channels: 0 })).toEqual({ shown: true, channels: false });
  });

  it('rappel admin : espaces autour des liens du Profil et des Paramètres (#536)', async () => {
    const text = async () => {
      routes([], { ...RESPONSE, recipients: { devices: 0, channels: 0 } });
      const { wrapper } = await mountApp('/audible', bootstrapOf({ user: ADMIN, services }));
      mounted.push(wrapper);
      await settle();
      return wrapper.get('[data-test="audible-push-hint"]').text();
    };
    expect(await text()).toContain('Profile › Notifications or enable');
    try {
      await setLocale('fr');
      expect(await text()).toContain('Profil › Notifications ou activez');
    } finally {
      await setLocale('en');
    }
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
    // Deuxième étape (#544) : formulaire, réglages par défaut.
    dialog()?.querySelector<HTMLButtonElement>('[data-test="audible-add-submit"]')?.click();
    await settle();
    const add = calls.find((call) => call.url.endsWith('/api/audible/add'));
    expect(add?.body).toEqual({
      kind: 'series',
      asin: 'B0PHARE001',
      market: 'fr',
      monitor: 'all',
      monitorNew: true,
    });
    expect(add?.headers['x-csrf-token']).toBe('csrf-1');
  });

  it('recherche annulée par « Annuler » ou en fermant la boîte, sans erreur (#624)', async () => {
    routes();
    // Recherche sans réponse : elle ne s'arrête qu'à l'abandon de la requête.
    const signals: AbortSignal[] = [];
    const answer = vi.mocked(fetch);
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL, init: RequestInit = {}) => {
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        if (!url.startsWith('/api/audible/recherche')) return answer(input, init);
        const signal = init.signal;
        if (!signal) throw new Error('recherche sans signal');
        signals.push(signal);
        return new Promise<Response>((_resolve, reject) => {
          signal.addEventListener('abort', () => {
            reject(new DOMException('aborted', 'AbortError'));
          });
        });
      }),
    );
    const { wrapper } = await mountApp('/audible', bootstrapOf({ user: ADMIN, services }));
    mounted.push(wrapper);
    await settle();
    await wrapper.get('[data-test="audible-follow-open"]').trigger('click');
    await settle();
    const dialog = () => document.querySelector('[data-test="audible-search-dialog"]');
    const button = (test: string) =>
      dialog()?.querySelector<HTMLButtonElement>(`[data-test="${test}"]`) ?? null;
    const search = async () => {
      const input = dialog()?.querySelector<HTMLInputElement>(
        '[data-test="audible-search-input"] input',
      );
      if (!input) throw new Error('champ de recherche absent');
      input.value = 'glaces';
      input.dispatchEvent(new Event('input'));
      button('audible-search-submit')?.click();
      await settle();
    };

    // « Annuler » remplace « Rechercher » le temps de la recherche.
    await search();
    expect(signals).toHaveLength(1);
    expect(dialog()?.querySelector('[data-test="audible-search-loading"]')).not.toBeNull();
    expect(button('audible-search-submit')).toBeNull();
    button('audible-search-cancel')?.click();
    await settle();
    expect(signals[0]?.aborted).toBe(true);
    expect(button('audible-search-cancel')).toBeNull();
    expect(button('audible-search-submit')).not.toBeNull();
    expect(dialog()?.querySelector('.v-alert')).toBeNull();
    expect(dialog()?.querySelector('[data-test="audible-search-loading"]')).toBeNull();
    // Saisie conservée ; la même recherche se relance.
    expect(
      dialog()?.querySelector<HTMLInputElement>('[data-test="audible-search-input"] input')?.value,
    ).toBe('glaces');

    // Fermer la boîte pendant une recherche l'annule aussi.
    await search();
    expect(signals).toHaveLength(2);
    expect(signals[1]?.aborted).toBe(false);
    button('dialog-close')?.click();
    await settle();
    expect(signals[1]?.aborted).toBe(true);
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
