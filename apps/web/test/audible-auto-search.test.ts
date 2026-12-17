// SPDX-License-Identifier: AGPL-3.0-or-later
// Recherche automatique des livres audio (#512) : explication des statuts
// « en recherche » et « aucune version acceptable », filtres de la
// bibliothèque, relecture rapprochée pendant une recherche ; fiche montée :
// statuts et leur explication au survol, bouton « Chercher les manquants »
// (droit d'envoi au client, toast du nombre de tomes mis en recherche).

import type { AudibleBook, AudibleFollow, AudibleFollowsResponse } from '@hubarr/shared';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { autoSearchHint, hasSearchable, importRunning } from '../src/features/audible/audible-api';
import {
  audibleLibrary,
  hasMissing,
  isComplete,
  type AudibleLibraryFilter,
} from '../src/features/audible/library';
import { AUDIBLE_SERVICES as services, RESPONSE, SERIES } from './audible-fixtures';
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

const t = (key: string, values?: Record<string, unknown>) => i18n.global.t(key, values ?? {});

const tome = (asin: string, sequence: string, extra: Partial<AudibleBook>): AudibleBook => ({
  asin,
  title: `Tome ${sequence}`,
  subtitle: null,
  sequence,
  releaseDate: '2024-01-01',
  state: 'released',
  image: null,
  url: `https://www.audible.fr/pd/${asin}`,
  monitored: true,
  ...extra,
});

const RETRY = {
  attempts: 1,
  reason: 'no_acceptable' as const,
  lastAttemptAt: '2026-12-14T10:00:00.000Z',
  nextAttemptAt: '2026-12-14T16:00:00.000Z',
};

/** Série : présent, en recherche, sans version acceptable. */
const SEARCHED: AudibleFollow = {
  ...SERIES,
  monitored: true,
  monitorNew: true,
  books: [
    tome('B0AUTO0101', '1', { status: 'present', autoSearch: null }),
    tome('B0AUTO0102', '2', { status: 'searching', autoSearch: null }),
    tome('B0AUTO0103', '3', { status: 'not_found', autoSearch: RETRY }),
  ],
  nextAsin: null,
};

describe('statuts et filtres', () => {
  it('explication : en recherche, prochain essai, abandon ; rien pour les autres', () => {
    expect(autoSearchHint(t, { state: 'released', status: 'searching' })).toBe(
      'Hubarr will search for this book automatically.',
    );
    const retry = autoSearchHint(t, { state: 'released', status: 'not_found', autoSearch: RETRY });
    expect(retry).toMatch(/^No version good enough to download automatically\. Next try on /);
    const gaveUp = autoSearchHint(t, {
      state: 'released',
      status: 'not_found',
      autoSearch: { ...RETRY, attempts: 30, reason: 'no_result', nextAttemptAt: null },
    });
    expect(gaveUp).toMatch(/^No version found on the indexers\. No more automatic tries since /);
    expect(autoSearchHint(t, { state: 'released', status: 'missing' })).toBeNull();
  });

  it('manquants (en recherche compris), sans version, jamais complets', () => {
    expect(hasMissing(SEARCHED)).toBe(true);
    expect(isComplete(SEARCHED)).toBe(false);
    expect(hasSearchable(SEARCHED)).toBe(true);
    const done: AudibleFollow = {
      ...SEARCHED,
      id: 7,
      books: [tome('B0D', '1', { status: 'present' })],
    };
    expect(hasSearchable(done)).toBe(false);
    const ids = (filter: AudibleLibraryFilter) =>
      audibleLibrary([SEARCHED, done], { q: '', filter, sort: 'title' }).map((f) => f.id);
    expect(ids('missing')).toEqual([1]);
    expect(ids('not_found')).toEqual([1]);
    expect(ids('complete')).toEqual([7]);
  });

  it('recherche en cours : relecture rapprochée', () => {
    expect(importRunning({ ...RESPONSE, autoSearching: true })).toBe(true);
    expect(importRunning({ ...RESPONSE, autoSearching: false })).toBe(false);
  });
});

describe('fiche', () => {
  const BODY: AudibleFollowsResponse = {
    ...RESPONSE,
    follows: [SEARCHED],
    audiobooks: true,
    audiobooksDownload: true,
  };

  function routes(calls: FakeCall[], body: AudibleFollowsResponse = BODY) {
    fakeFetch({
      'GET /api/health/services': () => ({ body: { services: { audible: true } } }),
      'GET /api/audible': () => ({ body }),
      'POST /api/audible/1/chercher-manquants': (call) => {
        calls.push(call);
        return { body: { ...body, queued: 2 } };
      },
    });
  }

  async function mount(path: string) {
    const app = await mountApp(path, bootstrapOf({ user: ADMIN, services }));
    mounted.push(app.wrapper);
    await settle();
    return app;
  }

  it('statuts et explication au survol', async () => {
    routes([]);
    const { wrapper } = await mount('/audible/1');
    const books = wrapper.findAll('[data-test="audible-book"]');
    expect(books.map((book) => book.attributes('data-status'))).toEqual([
      'present',
      'searching',
      'not_found',
    ]);
    const status = books[2]?.get('[data-test="audible-book-status"]');
    expect(status?.text()).toBe('No acceptable version');
    expect(status?.attributes('title')).toMatch(/^No version good enough/);
    expect(books[0]?.get('[data-test="audible-book-status"]').attributes('title')).toBeUndefined();
  });

  it('« Chercher les manquants » : requête protégée, toast du nombre de tomes', async () => {
    const calls: FakeCall[] = [];
    routes(calls);
    const { wrapper } = await mount('/audible/1');
    await wrapper.get('[data-test="audible-search-missing"]').trigger('click');
    await settle();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.headers['x-csrf-token']).toBe('csrf-1');
    expect(document.querySelector('[data-test="toast-region"]')?.textContent).toContain(
      '2 books queued for search',
    );
  });

  it('sans droit d’envoi au client, ou sans tome manquant : pas de bouton', async () => {
    routes([], { ...BODY, audiobooksDownload: false });
    const { wrapper } = await mount('/audible/1');
    expect(wrapper.find('[data-test="audible-search-missing"]').exists()).toBe(false);
    wrapper.unmount();
    mounted.splice(0);
    routes([], {
      ...BODY,
      follows: [{ ...SEARCHED, books: [tome('B0D', '1', { status: 'present' })] }],
    });
    const second = await mount('/audible/1');
    expect(second.wrapper.find('[data-test="audible-search-missing"]').exists()).toBe(false);
  });
});
