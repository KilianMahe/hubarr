// SPDX-License-Identifier: AGPL-3.0-or-later
// File d'attente des livres audio (#539) : fonctions pures (relecture, ordre
// mêlé aux files Radarr/Sonarr, progression d'un transfert), onglet « File
// d'attente » de la page Audible (lignes, motifs, client injoignable, onglet
// masqué sans droit), retrait (fichiers, autre version cherchée, droits),
// progression sur la puce d'un tome et widget « Files d'attente » de
// l'accueil avec la seule chaîne Livres audio.

import {
  defaultHomeLayout,
  type AudiobookDownload,
  type AudiobookQueueItem,
  type AudiobookQueueResponse,
  type DashboardPage,
} from '@hubarr/shared';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { setLocale } from '../src/app/plugins/i18n';
import {
  queueActive,
  queueSignature,
  transferProgress,
} from '../src/features/audible/audiobook-queue';
import { audiobookDashboardRow, queueCardEntries } from '../src/features/dashboard/dashboard-queue';
import { AUDIBLE_SERVICES, RESPONSE, SERIES } from './audible-fixtures';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, settle, type FakeHandler } from './helpers';
import { must } from './settings-fixtures';

beforeAll(async () => {
  await setLocale('en');
});
const mounted: VueWrapper[] = [];
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

function item(id: number, overrides: Partial<AudiobookQueueItem> = {}): AudiobookQueueItem {
  return {
    id,
    market: 'fr',
    asin: 'B0PHARE101',
    title: 'La Lanterne',
    series: { name: 'Les Chroniques du Phare', sequence: '1' },
    followId: 1,
    image: null,
    release: 'Maelle Kerbrat - La Lanterne T01 m4b',
    indexer: 'Audio',
    client: 'qbittorrent',
    size: 400_000_000,
    state: 'downloading',
    progress: 42.4,
    speed: 2_000_000,
    eta: 125,
    importError: null,
    createdAt: '2026-12-15T08:00:00.000Z',
    updatedAt: '2026-12-15T08:00:00.000Z',
    ...overrides,
  };
}

function queue(
  items: AudiobookQueueItem[],
  overrides: Partial<AudiobookQueueResponse> = {},
): AudiobookQueueResponse {
  return { items, unreachable: [], canSearch: true, ...overrides };
}

describe('logique', () => {
  it('relecture rapprochée tant qu’un transfert ou un import est en cours', () => {
    expect(queueActive(undefined)).toBe(false);
    expect(
      queueActive(queue([item(1, { state: 'paused' }), item(2, { state: 'import_failed' })])),
    ).toBe(false);
    expect(queueActive(queue([item(1, { state: 'importing' })]))).toBe(true);
    expect(queueSignature(queue([item(2), item(1, { state: 'import_failed' })]))).toBe(
      '1:import_failed,2:downloading',
    );
  });

  it('progression d’un transfert seulement, arrondie', () => {
    expect(transferProgress(item(1))).toBe(42);
    expect(transferProgress(item(1, { state: 'completed', progress: 100 }))).toBeNull();
    expect(transferProgress(item(1, { progress: null }))).toBeNull();
    expect(transferProgress(undefined)).toBeNull();
  });

  it('widget : états rendus comme Radarr, liens, import raté d’abord', () => {
    expect(audiobookDashboardRow(item(1))).toMatchObject({
      state: 'downloading',
      progress: 42,
      detail: 'Les Chroniques du Phare #1',
      to: { name: 'audible', query: { onglet: 'queue' } },
    });
    expect(
      audiobookDashboardRow(item(2, { state: 'import_failed', importError: 'archive' })),
    ).toMatchObject({
      state: 'blocked',
      to: { name: 'audible-book', params: { id: '1', asin: 'B0PHARE101' } },
      reasonKey: 'audiobooks.import_error.archive',
    });
    expect(audiobookDashboardRow(item(3, { followId: null, series: null })).detail).toBe(
      'Maelle Kerbrat - La Lanterne T01 m4b',
    );
    const entries = queueCardEntries(
      [],
      [item(1), item(2, { state: 'import_failed', importError: 'already_exists', title: 'Z' })],
    );
    expect(entries.map((entry) => entry.key)).toEqual(['audiobook-2', 'audiobook-1']);
  });
});

// ── Onglet « File d'attente » de la page Audible ─────────────────────────────

async function openTab(
  body: () => AudiobookQueueResponse,
  options: { extra?: Record<string, FakeHandler>; user?: typeof ADMIN; access?: boolean } = {},
) {
  const fake = fakeFetch({
    'GET /api/health/services': () => ({ body: { services: { audible: true } } }),
    'GET /api/audible': () => ({
      body: { ...RESPONSE, audiobooks: true, audiobooksQueue: options.access ?? true },
    }),
    'GET /api/audible/file-d-attente': () => ({ body: body() }),
    ...options.extra,
  });
  const app = await mountApp(
    '/audible?onglet=queue',
    bootstrapOf({ user: options.user ?? ADMIN, services: AUDIBLE_SERVICES }),
  );
  mounted.push(app.wrapper);
  await settle();
  return { ...app, fake };
}

describe('onglet « File d’attente »', () => {
  it('lignes : lien vers le tome, série et version, progression, vitesse, temps restant', async () => {
    const { wrapper } = await openTab(() =>
      queue([
        item(1),
        item(2, {
          asin: 'B0OTHER',
          title: 'Hors suivi',
          followId: null,
          series: null,
          state: 'import_failed',
          progress: 100,
          importError: 'path_unmapped',
        }),
      ]),
    );
    expect(wrapper.get('[data-test="detail-tab-queue"]').text()).toBe('Queue');
    const rows = wrapper.findAll('[data-test="audiobook-queue-item"]');
    expect(rows).toHaveLength(2);
    const first = must(rows[0]);
    expect(first.get('[data-test="audiobook-queue-open"]').attributes('href')).toBe(
      '/audible/1/livres/B0PHARE101',
    );
    expect(first.text()).toContain('Les Chroniques du Phare #1 · Maelle Kerbrat');
    expect(first.get('[data-test="audiobook-queue-progress"]').text()).toBe('42 %');
    expect(first.text()).toContain('2m05s left');
    expect(first.get('[data-test="audiobook-queue-state"]').text()).toBe('Downloading');
    // Tome que le compte ne suit pas : titre sans lien ; motif du problème.
    const second = must(rows[1]);
    expect(second.find('[data-test="audiobook-queue-open"]').exists()).toBe(false);
    expect(second.attributes('data-state')).toBe('import_failed');
    expect(second.get('[data-test="audiobook-queue-reason"]').text()).toContain(
      'outside the path mappings',
    );
  });

  it('client injoignable signalé ; file vide', async () => {
    const { wrapper } = await openTab(() => queue([], { unreachable: ['qbittorrent'] }));
    expect(wrapper.get('[data-test="audiobook-queue-unreachable"]').text()).toContain(
      'qBittorrent',
    );
    expect(wrapper.find('[data-test="audiobook-queue-empty"]').exists()).toBe(true);
  });

  it('sans accès à la file : onglet absent, retour aux suivis', async () => {
    const { wrapper, fake } = await openTab(() => queue([]), { access: false });
    expect(wrapper.find('[data-test="detail-tab-queue"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="audiobook-queue"]').exists()).toBe(false);
    expect(fake.calls.some((call) => call.url === '/api/audible/file-d-attente')).toBe(false);
  });

  it('retirer avec les fichiers, puis retirer et chercher une autre version', async () => {
    let items = [item(1)];
    const { wrapper, fake } = await openTab(() => queue(items), {
      extra: {
        'POST /api/audible/file-d-attente/1/retirer': (call) => {
          items = [];
          const body = call.body as { search: boolean };
          return { body: { searched: body.search ? 1 : 0 } };
        },
      },
    });
    await wrapper.get('[data-test="audiobook-queue-remove"]').trigger('click');
    await settle();
    await wrapper.get('[data-test="audiobook-queue-delete-files"] input').setValue(true);
    await wrapper.get('[data-test="audiobook-queue-remove-confirm"]').trigger('click');
    await settle();
    expect(
      fake.calls.find((call) => call.url === '/api/audible/file-d-attente/1/retirer')?.body,
    ).toEqual({ deleteFiles: true, search: false });
    expect(document.querySelector('[data-test="toast-region"]')?.textContent).toContain(
      '“La Lanterne” removed from the queue.',
    );
    expect(wrapper.find('[data-test="audiobook-queue-item"]').exists()).toBe(false);

    items = [item(1)];
    wrapper.unmount();
    mounted.length = 0;
    const second = await openTab(() => queue(items), {
      extra: {
        'POST /api/audible/file-d-attente/1/retirer': () => ({ body: { searched: 1 } }),
      },
    });
    await second.wrapper.get('[data-test="audiobook-queue-remove"]').trigger('click');
    await settle();
    await second.wrapper.get('[data-test="audiobook-queue-remove-search"]').trigger('click');
    await settle();
    expect(
      second.fake.calls.find((call) => call.url === '/api/audible/file-d-attente/1/retirer')?.body,
    ).toEqual({ deleteFiles: false, search: true });
    expect(document.querySelector('[data-test="toast-region"]')?.textContent).toContain(
      'searching for another version',
    );
  });

  it('sans écriture sur le client : pas de retrait ; sans envoi : pas d’autre version', async () => {
    let app = await openTab(() => queue([item(1)]), {
      user: { ...ADMIN, role: 'user', permissions: { audible: 'read', qbittorrent: 'read' } },
    });
    expect(app.wrapper.find('[data-test="audiobook-queue-remove"]').exists()).toBe(false);
    app.wrapper.unmount();
    mounted.length = 0;
    app = await openTab(() => queue([item(1)], { canSearch: false }));
    await app.wrapper.get('[data-test="audiobook-queue-remove"]').trigger('click');
    await settle();
    expect(app.wrapper.find('[data-test="audiobook-queue-remove-confirm"]').exists()).toBe(true);
    expect(app.wrapper.find('[data-test="audiobook-queue-remove-search"]').exists()).toBe(false);
  });
});

// ── Puce d'un tome ───────────────────────────────────────────────────────────

const DOWNLOAD: AudiobookDownload = {
  id: 1,
  state: 'downloading',
  client: 'qbittorrent',
  release: 'Maelle Kerbrat - La Lanterne T01 m4b',
  indexer: 'Audio',
  size: 400_000_000,
  createdAt: '2026-12-15T08:00:00.000Z',
  updatedAt: '2026-12-15T08:00:00.000Z',
  error: null,
  importError: null,
  importedFiles: null,
};

describe('puce d’un tome', () => {
  it('progression lue dans la file pendant le téléchargement', async () => {
    const [first, ...rest] = SERIES.books;
    fakeFetch({
      'GET /api/health/services': () => ({ body: { services: { audible: true } } }),
      'GET /api/audible': () => ({
        body: {
          ...RESPONSE,
          audiobooks: true,
          audiobooksQueue: true,
          follows: [{ ...SERIES, books: [{ ...must(first), download: DOWNLOAD }, ...rest] }],
        },
      }),
      'GET /api/audible/1/livres/B0PHARE101': () => ({
        status: 502,
        body: { code: 'UPSTREAM_ERROR' },
      }),
      'GET /api/audible/file-d-attente': () => ({ body: queue([item(1)]) }),
    });
    const app = await mountApp(
      '/audible/1/livres/B0PHARE101',
      bootstrapOf({ user: ADMIN, services: AUDIBLE_SERVICES }),
    );
    mounted.push(app.wrapper);
    await settle();
    const chip = app.wrapper.get('[data-test="audiobook-download-state"]');
    expect(chip.attributes('data-progress')).toBe('42');
    expect(chip.text()).toBe('Downloading · 42 %');
  });
});

// ── Widget « Files d'attente » ──────────────────────────────────────────────

function dashboardPage(audiobooks: boolean): DashboardPage {
  const home = defaultHomeLayout([{ key: 'queue', visible: true }]);
  return {
    home: { layout: home, default: home, custom: false },
    configured: {
      radarr: false,
      sonarr: false,
      seerr: false,
      tmdb: false,
      tautulli: false,
      transmission: false,
      tracearr: false,
      emby: false,
      jellyfin: false,
      plex: false,
      lidarr: false,
      chaptarr: false,
      bazarr: false,
      prowlarr: true,
      resume: false,
      truenas: false,
      gluetun: false,
      downloads: true,
      audiobooks,
    },
    watchlist: [],
  };
}

describe('widget « Files d’attente »', () => {
  it('chaîne Livres audio seule : widget affiché, lignes en lecture seule et lien vers l’onglet', async () => {
    fakeFetch({
      'GET /api/health/services': () => ({ body: { services: {} } }),
      'GET /api/tableau-de-bord': () => ({ body: dashboardPage(true) }),
      'GET /api/audible/file-d-attente': () => ({
        body: queue([
          item(1),
          item(2, { state: 'import_failed', importError: 'already_exists', title: 'Z' }),
        ]),
      }),
    });
    const app = await mountApp(
      '/tableau-de-bord',
      bootstrapOf({ user: ADMIN, services: AUDIBLE_SERVICES }),
    );
    mounted.push(app.wrapper);
    await settle();
    const card = app.wrapper.get('[data-test="card-queue"]');
    const rows = card.findAll('[data-test="dashboard-queue-row"]');
    expect(rows.map((row) => row.attributes('data-kind'))).toEqual(['audiobook', 'audiobook']);
    expect(rows[0]?.text()).toContain('Z');
    expect(rows[0]?.get('[data-test="dashboard-queue-reason"]').text()).toContain(
      'already in the BookOrbit library',
    );
    expect(rows[1]?.text()).toContain('42 %');
    expect(card.get('[data-test="dashboard-queue-link-audiobooks"]').attributes('href')).toBe(
      '/audible?onglet=queue',
    );
  });

  it('sans la chaîne ni Radarr/Sonarr : pas de widget', async () => {
    const fake = fakeFetch({
      'GET /api/health/services': () => ({ body: { services: {} } }),
      'GET /api/tableau-de-bord': () => ({ body: dashboardPage(false) }),
    });
    const app = await mountApp(
      '/tableau-de-bord',
      bootstrapOf({ user: ADMIN, services: AUDIBLE_SERVICES }),
    );
    mounted.push(app.wrapper);
    await settle();
    expect(app.wrapper.find('[data-test="card-queue"]').exists()).toBe(false);
    expect(fake.calls.some((call) => call.url === '/api/audible/file-d-attente')).toBe(false);
  });
});
