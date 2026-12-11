// SPDX-License-Identifier: AGPL-3.0-or-later
// Prowlarr, recherche et grab (P3c.2) : tri et carte montée, sur l'onglet
// « Recherche » (plan des écarts D3).

import type { ProwlarrRelease } from '@hubarr/shared';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { visibleBottomNav } from '../src/app/home-tabs';
import { setLocale } from '../src/app/plugins/i18n';
import { PROWLARR_BOTTOM_NAV } from '../src/features/prowlarr/prowlarr-pages';
import { sortReleases } from '../src/features/prowlarr/search';
import { click, type } from './arr-admin-fixtures';
import { settle, setViewportWidth } from './helpers';
import {
  PROWLARR_READER,
  PROWLARR_SERVICES,
  cleanupProwlarr,
  indexer,
  mountProwlarr,
  overview,
} from './prowlarr-fixtures';

beforeAll(async () => {
  await setLocale('en');
});
afterEach(cleanupProwlarr);

function release(guid: string, overrides: Partial<ProwlarrRelease> = {}): ProwlarrRelease {
  return {
    guid,
    title: `Release ${guid}`,
    size: 1_000_000_000,
    age: 2,
    ageHours: 48,
    indexerId: 1,
    indexer: 'YTS',
    seeders: 10,
    leechers: 1,
    protocol: 'torrent',
    imdbId: null,
    tmdbId: null,
    tvdbId: null,
    categories: [],
    infoUrl: null,
    publishDate: null,
    indexerFlags: [],
    fileName: null,
    ...overrides,
  };
}

describe('tri des résultats', () => {
  it('ordre de Prowlarr sans clé ; seeds absentes en dernier', () => {
    const list = [
      release('a', { seeders: 5 }),
      release('b', { seeders: null }),
      release('c', { seeders: 50 }),
    ];
    expect(sortReleases(list, { key: null, ascending: true }).map((r) => r.guid)).toEqual([
      'a',
      'b',
      'c',
    ]);
    expect(sortReleases(list, { key: 'seeders', ascending: false }).map((r) => r.guid)).toEqual([
      'c',
      'a',
      'b',
    ]);
    expect(sortReleases(list, { key: 'title', ascending: true }).map((r) => r.guid)).toEqual([
      'a',
      'b',
      'c',
    ]);
  });
});

describe('carte de recherche', () => {
  it('recherche, compte, lien http(s) seulement, grab', async () => {
    const { fetch } = await mountProwlarr('/prowlarr/recherche', {
      'GET /api/prowlarr': () => ({ body: overview([indexer(1)]) }),
      'GET /api/prowlarr/search': () => ({
        body: [
          release('g1', { infoUrl: 'https://tracker.example/1' }),
          release('g2', { indexerId: 1 }),
        ],
      }),
      'POST /api/prowlarr/grab': () => ({ body: { ok: true } }),
    });
    expect(document.querySelector('[data-test="prowlarr-search-page"]')).not.toBeNull();
    expect(document.querySelector('[data-test="prowlarr-indexers"]')).toBeNull();
    type('[data-test="prowlarr-search-input"]', 'dune');
    await settle();
    click('[data-test="prowlarr-search-submit"]');
    await settle();
    expect(fetch.calls.find((call) => call.url.startsWith('/api/prowlarr/search'))?.url).toBe(
      '/api/prowlarr/search?q=dune',
    );
    expect(document.querySelector('[data-test="prowlarr-search-count"]')?.textContent).toContain(
      '2',
    );
    expect(document.querySelectorAll('[data-test="prowlarr-release"]')).toHaveLength(2);
    expect(
      document.querySelector('[data-test="prowlarr-search"] a[href="https://tracker.example/1"]'),
    ).not.toBeNull();
    click('[data-test="prowlarr-grab"]', 1);
    await settle();
    expect(fetch.calls.find((call) => call.url === '/api/prowlarr/grab')?.body).toEqual({
      guid: 'g2',
      indexerId: 1,
    });
  });
});

describe('lecture seule (#417)', () => {
  it('ni onglet, ni bouton, ni page de recherche ; aucun appel de recherche', async () => {
    const width = window.innerWidth;
    setViewportWidth(1440);
    try {
      const { fetch, router } = await mountProwlarr(
        '/prowlarr/recherche',
        { 'GET /api/prowlarr': () => ({ body: overview([indexer(1)]) }) },
        PROWLARR_READER,
      );
      expect(router.currentRoute.value.name).toBe('prowlarr');
      expect(document.querySelector('[data-test="prowlarr-search-page"]')).toBeNull();
      const tabs = [...document.querySelectorAll('[data-test="prowlarr-nav"] .v-tab')].map((tab) =>
        tab.textContent.trim(),
      );
      expect(tabs).toEqual(['Indexers', 'History', 'Applications']);
      const link = document.querySelector<HTMLElement>('[data-test="prowlarr-search-link"]');
      expect(link === null || link.style.display === 'none').toBe(true);
      expect(fetch.calls.some((call) => call.url.startsWith('/api/prowlarr/search'))).toBe(false);
    } finally {
      setViewportWidth(width);
      await settle();
    }
  });

  it('onglets mobiles : « Recherche » seulement avec le droit d’écriture', () => {
    const labels = (level: 'read' | 'write') =>
      visibleBottomNav(PROWLARR_BOTTOM_NAV, {
        services: PROWLARR_SERVICES,
        isAdmin: false,
        can: (_service, _slug, wanted) => wanted === 'read' || level === 'write',
      }).map((item) => item.labelKey);
    expect(labels('read')).not.toContain('prowlarr.nav.search');
    expect(labels('write')).toContain('prowlarr.nav.search');
  });
});
