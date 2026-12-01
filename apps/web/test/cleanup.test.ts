// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Nettoyage (lot 15) : filtres, totaux et options de suppression ;
// écran monté (indicateurs, liste, action d'une ligne avec confirmation,
// actions en lot), premier calcul, section des réglages, entrée du menu et
// accès réservé aux admins.

import type { CleanupResponse, CleanupResult, CleanupSuggestion } from '@hubarr/shared';
import { DEFAULT_CLEANUP_SETTINGS } from '@hubarr/shared';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildDrawerSections } from '../src/app/drawer';
import { setLocale } from '../src/app/plugins/i18n';
import {
  deleteChoices,
  filterByKind,
  filterSuggestions,
  pageCount,
  pageOf,
  totalBytes,
  withoutItems,
} from '../src/features/cleanup/cleanup-api';
import {
  ADMIN,
  bootstrapOf,
  fakeFetch,
  mountApp,
  settingsOf,
  settle,
  type FakeCall,
} from './helpers';

beforeAll(async () => {
  await setLocale('en');
});
const mounted: VueWrapper[] = [];
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

const GB = 1024 ** 3;

function suggestion(overrides: Partial<CleanupSuggestion>): CleanupSuggestion {
  return {
    key: 'movie:films:1',
    kind: 'movie',
    service: 'radarr',
    slug: 'films',
    instance: 'Films',
    id: 1,
    season: null,
    title: 'Orbite Basse',
    year: 2019,
    poster: null,
    sizeBytes: 8 * GB,
    addedAt: '2024-01-01T00:00:00.000Z',
    lastWatchedAt: null,
    reasons: ['unwatched'],
    viewers: [],
    seerrRequestIds: [],
    monitored: true,
    ...overrides,
  };
}

const MOVIE = suggestion({ seerrRequestIds: [7] });
const SEASON = suggestion({
  key: 'season:series:3:1',
  kind: 'season',
  service: 'sonarr',
  slug: 'series',
  instance: 'Séries',
  id: 3,
  season: 1,
  title: 'Les Veilleurs',
  sizeBytes: 4 * GB,
  lastWatchedAt: '2026-11-20T00:00:00.000Z',
  reasons: ['watched_by_all'],
  viewers: ['alice', 'bob'],
});

const RESULT: CleanupResult = {
  computedAt: '2026-12-01T10:00:00.000Z',
  sources: { plex: 'ok', tracearr: 'unconfigured', seerr: 'ok' },
  failed: [],
  unlinkedUsers: [],
  items: [MOVIE, SEASON],
};
const RESPONSE: CleanupResponse = { running: false, error: null, result: RESULT };

describe('logique', () => {
  it('filtre par raison, total des tailles', () => {
    expect(filterSuggestions([MOVIE, SEASON], 'watched_by_all')).toEqual([SEASON]);
    expect(filterSuggestions([MOVIE, SEASON], 'all')).toHaveLength(2);
    expect(totalBytes([MOVIE, SEASON])).toBe(12 * GB);
  });

  it('filtre par type (saisons avec les séries) et pagination', () => {
    expect(filterByKind([MOVIE, SEASON], 'movies')).toEqual([MOVIE]);
    expect(filterByKind([MOVIE, SEASON], 'series')).toEqual([SEASON]);
    expect(filterSuggestions([MOVIE, SEASON], 'unwatched', 'series')).toEqual([]);
    expect(pageCount(0)).toBe(1);
    expect(pageCount(101)).toBe(3);
    const list = Array.from({ length: 120 }, (_, i) => i);
    expect(pageOf(list, 3)).toEqual([
      100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115, 116, 117, 118,
      119,
    ]);
  });

  it('options d’une suppression selon les titres', () => {
    expect(deleteChoices([MOVIE])).toEqual({ filesOption: true, seasons: false, requests: 1 });
    expect(deleteChoices([SEASON])).toEqual({ filesOption: false, seasons: true, requests: 0 });
  });

  it('retire les titres traités du résultat en cache', () => {
    expect(withoutItems(RESPONSE, new Set([MOVIE.key]))?.result?.items).toEqual([SEASON]);
    expect(withoutItems(undefined, new Set())).toBeUndefined();
  });

  it('entrée Maintenance du menu : admins avec une bibliothèque', () => {
    const services = {
      states: { radarr: { configured: true, enabled: true } },
      instances: {
        radarr: [{ slug: 'films', name: 'Films', enabled: true, url: null, color: null }],
        sonarr: [],
      },
      sidebar: {},
    } as unknown as Parameters<typeof buildDrawerSections>[0];
    const keys = (admin: boolean) =>
      buildDrawerSections(services, { admin }).flatMap((section) =>
        section.items.map((item) => item.key),
      );
    expect(keys(true)).toContain('maintenance');
    expect(keys(true)).not.toContain('cleanup');
    expect(keys(false)).not.toContain('maintenance');
    // Entrée Maintenance active sur ses deux onglets.
    const entry = buildDrawerSections(services, { admin: true })
      .flatMap((section) => section.items)
      .find((item) => item.key === 'maintenance');
    expect([...(entry?.activeRoutes ?? [])]).toEqual(['cleanup', 'orphans']);
  });
});

describe('écran', () => {
  function routes(calls: FakeCall[], response: CleanupResponse = RESPONSE) {
    return fakeFetch({
      'GET /api/health/services': () => ({
        body: { services: {}, instances: { radarr: [], sonarr: [] }, ok: 0, total: 0 },
      }),
      'GET /api/admin/settings': () => ({ body: settingsOf() }),
      'GET /api/nettoyage': () => ({ body: response }),
      'POST /api/nettoyage/refresh': () => ({ body: RESPONSE }),
      'POST /api/nettoyage/delete': (call) => {
        calls.push(call);
        return { body: { ok: true } };
      },
      'POST /api/nettoyage/exclude': (call) => {
        calls.push(call);
        return { body: { ok: true } };
      },
      'GET /api/admin/settings/cleanup': () => ({
        body: {
          settings: {
            ...DEFAULT_CLEANUP_SETTINGS,
            exclusions: [{ key: 'movie:films:9', title: 'Brumes' }],
          },
          users: [{ id: 2, displayName: 'alice', plex: true, tracearr: false }],
        },
      }),
      'POST /api/admin/settings/cleanup': (call) => {
        calls.push(call);
        return {
          body: {
            settings: { ...DEFAULT_CLEANUP_SETTINGS, ...(call.body as object) },
            users: [],
          },
        };
      },
    });
  }

  it('indicateurs, liste triée, suppression d’un titre confirmée', async () => {
    const calls: FakeCall[] = [];
    routes(calls);
    const { wrapper } = await mountApp('/nettoyage', bootstrapOf({ user: ADMIN }));
    mounted.push(wrapper);
    await settle();

    const stats = wrapper.get('[data-test="cleanup-stats"]').text();
    expect(stats).toContain('12');
    const rows = wrapper.findAll('[data-test="cleanup-item"]');
    expect(rows.map((row) => row.attributes('data-cleanup-key'))).toEqual([
      'movie:films:1',
      'season:series:3:1',
    ]);
    expect(rows[1]?.text()).toContain('Les Veilleurs — Season 1');
    expect(rows[1]?.text()).toContain('By alice, bob');
    expect(rows[0]?.text()).toContain('Never watched');
    expect(rows[1]?.text()).toContain('Watched on');

    await rows[0]?.get('[data-test="cleanup-item-menu"]').trigger('click');
    await settle();
    document.querySelector<HTMLElement>('[data-test="cleanup-item-delete"]')?.click();
    await settle();
    const dialog = document.querySelector('[data-test="cleanup-confirm"]');
    expect(dialog?.textContent).toContain('Orbite Basse');
    expect(dialog?.textContent).toContain('Space freed: 8');
    document
      .querySelector<HTMLInputElement>('[data-test="cleanup-delete-requests"] input')
      ?.click();
    await settle();
    document.querySelector<HTMLButtonElement>('[data-test="cleanup-confirm-run"]')?.click();
    await settle();
    expect(calls.map((call) => [call.url, call.body])).toEqual([
      [
        '/api/nettoyage/delete',
        { key: 'movie:films:1', deleteFiles: true, deleteSeerrRequests: true },
      ],
    ]);
    expect(wrapper.findAll('[data-test="cleanup-item"]')).toHaveLength(1);
  });

  it('sélection : exclure plusieurs titres en lot', async () => {
    const calls: FakeCall[] = [];
    routes(calls);
    const { wrapper } = await mountApp('/nettoyage', bootstrapOf({ user: ADMIN }));
    mounted.push(wrapper);
    await settle();
    for (const row of wrapper.findAll('[data-test="cleanup-item"] .media-item__hit')) {
      await row.trigger('click');
    }
    await settle();
    expect(wrapper.get('[data-test="bulk-count"]').text()).toContain('2');
    await wrapper.get('[data-test="cleanup-bulk-exclude"]').trigger('click');
    await settle();
    document.querySelector<HTMLButtonElement>('[data-test="cleanup-confirm-run"]')?.click();
    await settle();
    expect(calls.map((call) => (call.body as { key: string }).key)).toEqual([
      'movie:films:1',
      'season:series:3:1',
    ]);
    expect(wrapper.findAll('[data-test="cleanup-item"]')).toHaveLength(0);
  });

  it('filtre Films / Séries, indicateurs et pagination', async () => {
    const many = Array.from({ length: 60 }, (_, i) =>
      suggestion({
        key: `movie:films:${i + 10}`,
        id: i + 10,
        title: `Film ${i + 10}`,
        sizeBytes: GB,
      }),
    );
    routes([], { ...RESPONSE, result: { ...RESULT, items: [...many, SEASON] } });
    const { wrapper } = await mountApp('/nettoyage', bootstrapOf({ user: ADMIN }));
    mounted.push(wrapper);
    await settle();
    expect(wrapper.findAll('[data-test="cleanup-item"]')).toHaveLength(50);
    expect(wrapper.get('[data-test="cleanup-pagination"]').text()).toContain('1 – 50 of 61');
    await wrapper.get('[aria-label="Next page"]').trigger('click');
    await settle();
    expect(wrapper.findAll('[data-test="cleanup-item"]')).toHaveLength(11);

    // Séries : retour en page 1, indicateurs limités aux séries.
    await wrapper.get('[data-test="cleanup-kind-series"]').trigger('click');
    await settle();
    const rows = wrapper.findAll('[data-test="cleanup-item"]');
    expect(rows.map((row) => row.attributes('data-cleanup-key'))).toEqual([SEASON.key]);
    expect(wrapper.find('[data-test="cleanup-pagination"]').exists()).toBe(false);
    expect(wrapper.get('[data-test="cleanup-stats"]').text()).toContain('4.0');
  });

  it('premier calcul depuis l’état vide', async () => {
    routes([], { running: false, error: null, result: null });
    const { wrapper } = await mountApp('/nettoyage', bootstrapOf({ user: ADMIN }));
    mounted.push(wrapper);
    await settle();
    await wrapper.get('[data-test="cleanup-first-run"]').trigger('click');
    await settle();
    expect(wrapper.findAll('[data-test="cleanup-item"]')).toHaveLength(2);
  });

  it('réglages : exclusion retirée et enregistrée', async () => {
    const calls: FakeCall[] = [];
    routes(calls);
    const { router, wrapper } = await mountApp('/nettoyage', bootstrapOf({ user: ADMIN }));
    mounted.push(wrapper);
    await settle();
    await wrapper.get('[data-test="cleanup-settings"]').trigger('click');
    await settle();
    expect(router.currentRoute.value.fullPath).toBe('/admin/settings/automation/cleanup');
    const exclusion = document.querySelector('[data-test="cleanup-exclusion"]');
    expect(exclusion?.textContent).toContain('Brumes');
    exclusion?.querySelector<HTMLButtonElement>('button')?.click();
    await settle();
    document.querySelector<HTMLButtonElement>('[data-test="cleanup-settings-save"]')?.click();
    await settle();
    expect(calls.at(-1)?.body).toMatchObject({ exclusions: [], unwatchedMonths: 12 });
  });

  it('réservée aux admins', async () => {
    routes([]);
    const { router, wrapper } = await mountApp(
      '/nettoyage',
      bootstrapOf({ user: { ...ADMIN, role: 'user' } }),
    );
    mounted.push(wrapper);
    await settle();
    expect(router.currentRoute.value.name).not.toBe('cleanup');
  });
});
