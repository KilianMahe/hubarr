// SPDX-License-Identifier: AGPL-3.0-or-later
// Téléchargements unifiés (refonte, étape 7) : torrents et Usenet en une
// liste, indicateurs, filtres client / état / catégorie, pause par ligne.
import { DEFAULT_USER_PREFERENCES } from '@hubarr/shared';
import type { Torrent, TorrentStats, UsenetDownload } from '@hubarr/shared';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { setLocale } from '../src/app/plugins/i18n';
import {
  filterRows,
  stateFilterFromPreference,
  torrentRow,
  usenetRow,
} from '../src/features/downloads/unified';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, setViewportWidth, settle } from './helpers';

const mounted: VueWrapper[] = [];
beforeAll(async () => {
  await setLocale('fr');
});
const desktopWidth = window.innerWidth;
afterEach(() => {
  setViewportWidth(desktopWidth);
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

function torrent(hash: string, overrides: Partial<Torrent> = {}): Torrent {
  return {
    hash,
    name: `Torrent.${hash}`,
    size: 1_000_000,
    totalSize: 1_000_000,
    downloaded: 0,
    uploaded: 0,
    progress: 50,
    dlSpeed: 1024,
    upSpeed: 0,
    eta: 120,
    state: 'downloading',
    rawState: 'downloading',
    category: 'films',
    tags: [],
    ratio: 0.5,
    seeds: 3,
    leechs: 1,
    addedOn: 1_700_000_000,
    completedOn: null,
    savePath: '/dl',
    tracker: '',
    dlLimit: null,
    upLimit: null,
    forceStart: false,
    sequential: false,
    firstLast: false,
    ...overrides,
  };
}

function item(id: string, overrides: Partial<UsenetDownload> = {}): UsenetDownload {
  return {
    id,
    name: `Job.${id}`,
    status: 'downloading',
    rawStatus: 'Downloading',
    size: 100,
    remaining: 50,
    percentage: 50,
    category: 'series',
    eta: null,
    speed: 2048,
    fail: null,
    history: false,
    wait: null,
    completedAt: null,
    ...overrides,
  };
}

const STATS: TorrentStats = {
  total: 2,
  downloading: 1,
  seeding: 1,
  paused: 0,
  completed: 0,
  errored: 0,
  stalled: 0,
  dlSpeed: 1024,
  upSpeed: 512,
  connection: 'connected',
  dlSession: 0,
  upSession: 0,
  dlAllTime: 0,
  upAllTime: 0,
  globalRatio: 1.33,
  freeSpace: 2_000_000_000_000,
  dlLimit: null,
  upLimit: null,
  altSpeed: false,
};

describe('lignes unifiées', () => {
  it('états communs, actifs d’abord, filtres client, état et catégorie', () => {
    const rows = [
      torrentRow('qbittorrent', torrent('a', { state: 'seeding', progress: 100 })),
      torrentRow('qbittorrent', torrent('b', { state: 'stalled' })),
      usenetRow('sabnzbd', item('c', { status: 'failed' })),
      usenetRow('sabnzbd', item('d', { status: 'paused' })),
    ];
    expect(rows.map((row) => row.state)).toEqual(['seeding', 'downloading', 'error', 'paused']);
    expect(rows[3]?.paused).toBe(true);
    const all = { client: 'all', state: 'all', category: '' } as const;
    expect(filterRows(rows, all).map((row) => row.id)).toEqual(['b', 'd', 'c', 'a']);
    expect(filterRows(rows, { ...all, client: 'sabnzbd' }).map((row) => row.id)).toEqual([
      'd',
      'c',
    ]);
    expect(filterRows(rows, { ...all, state: 'seeding' }).map((row) => row.id)).toEqual(['a']);
    expect(filterRows(rows, { ...all, category: 'series' }).map((row) => row.id)).toEqual([
      'd',
      'c',
    ]);
  });

  it('tris, filtre « actifs », date d’ajout ; filtre du profil ramené aux états communs', () => {
    const rows = [
      torrentRow('qbittorrent', torrent('a', { addedOn: 100, size: 10, eta: null, dlSpeed: 0 })),
      torrentRow('qbittorrent', torrent('b', { addedOn: 300, size: 30, eta: 60, name: 'Alpha' })),
      usenetRow('sabnzbd', item('c', { addedAt: 200, size: 20, eta: 30, speed: 0 })),
      usenetRow('nzbget', item('d', { size: 5, speed: 0, status: 'paused' })),
    ];
    const all = { client: 'all', state: 'all', category: '' } as const;
    const ids = (sort: Parameters<typeof filterRows>[2]) =>
      filterRows(rows, all, sort).map((row) => row.id);
    expect(rows[3]?.addedAt).toBeNull();
    expect(ids('added')).toEqual(['b', 'c', 'a', 'd']);
    expect(ids('size')).toEqual(['b', 'c', 'a', 'd']);
    // Fins inconnues en dernier, départagées par le nom.
    expect(ids('eta')).toEqual(['c', 'b', 'd', 'a']);
    expect(ids('name')[0]).toBe('b');
    expect(filterRows(rows, { ...all, state: 'active' }).map((row) => row.id)).toEqual(['b']);
    expect(stateFilterFromPreference('stalled')).toBe('downloading');
    expect(stateFilterFromPreference('active')).toBe('active');
    expect(stateFilterFromPreference('all')).toBe('all');
  });
});

describe('page', () => {
  it('une liste pour tous les clients, indicateurs, client injoignable, filtre client et pause', async () => {
    const { calls } = fakeFetch({
      'GET /api/health/services': () => ({
        body: { services: {}, instances: { radarr: [], sonarr: [] } },
      }),
      'GET /api/qbittorrent/torrents': () => ({
        body: {
          torrents: [torrent('a'), torrent('b', { state: 'seeding', progress: 100, upSpeed: 512 })],
          stats: STATS,
          pagination: { page: 1, perPage: 500, total: 2, totalPages: 1 },
          categories: [],
          tags: [],
          infoUrls: { a: 'https://idx.test/t/a' },
        },
      }),
      'GET /api/usenet/sabnzbd/queue': () => ({
        body: {
          paused: false,
          speed: 2048,
          speedLimit: 0,
          remaining: 50,
          active: 1,
          queued: 0,
          eta: 60,
          freeSpace: 1000,
          items: [item('j1')],
          infoUrls: { j1: 'https://idx.test/n/j1' },
        },
      }),
      'GET /api/usenet/nzbget/queue': () => ({
        status: 503,
        body: { code: 'SERVICE_UNREACHABLE' },
      }),
      'POST /api/qbittorrent/torrent/a/pause': () => ({ body: { ok: true } }),
      'POST /api/qbittorrent/bulk/pause': () => ({ body: { ok: true } }),
      'GET /api/qbittorrent/disk': () => ({
        body: {
          savePath: '/data/downloads',
          mount: { path: '/data', totalSpace: 4_000_000_000_000, freeSpace: 1_000 },
        },
      }),
    });
    const { wrapper } = await mountApp(
      '/telechargements',
      bootstrapOf({
        user: ADMIN,
        services: {
          states: {
            qbittorrent: { configured: true, disabled: false },
            sabnzbd: { configured: true, disabled: false },
            nzbget: { configured: true, disabled: false },
          },
          instances: { radarr: [], sonarr: [] },
          sidebar: {},
        },
      }),
    );
    mounted.push(wrapper);
    await settle();
    expect(wrapper.findAll('[data-test="download-row"]')).toHaveLength(3);
    // Carte de statistiques : débits cumulés, ratio global.
    expect(wrapper.get('[data-test="downloads-ratio"]').text()).toContain('1.33');
    // Jauge du disque (plan des écarts B4) : capacité vue par Radarr/Sonarr, espace libre du client.
    const free = wrapper.get('[data-test="downloads-free"]');
    expect(free.text()).toContain('sur 3.6 To');
    expect(free.get('[role="meter"]').attributes('aria-valuenow')).toBe('50');
    expect(wrapper.get('[data-test="downloads-unreachable"]').text()).toContain('NZBGet');
    expect(wrapper.get('[data-test="downloads-client-qbittorrent"]').text()).toContain('2');
    // Page de la release sur l'indexeur (#428) : torrent et élément SABnzbd venus
    // de Radarr/Sonarr, nouvel onglet ; aucune pour le torrent sans URL.
    const releases = wrapper.findAll('[data-test="download-release-page"]');
    expect(releases.map((link) => link.attributes('href')).sort()).toEqual([
      'https://idx.test/n/j1',
      'https://idx.test/t/a',
    ]);
    expect(releases[0]?.attributes()).toMatchObject({
      target: '_blank',
      rel: 'noopener noreferrer',
    });

    await wrapper.get('[data-test="downloads-client-sabnzbd"]').trigger('click');
    await settle();
    expect(wrapper.findAll('[data-test="download-row"]')).toHaveLength(1);
    expect(wrapper.find('[data-test="downloads-open-client"]').exists()).toBe(false);

    await wrapper.get('[data-test="downloads-client-qbittorrent"]').trigger('click');
    await settle();
    await wrapper.get('[data-test="download-row"] [data-test="download-toggle"]').trigger('click');
    await settle();
    expect(calls.some((call) => call.url === '/api/qbittorrent/torrent/a/pause')).toBe(true);

    // Tout mettre en pause : le client filtré seulement (qBittorrent).
    await wrapper.get('[data-test="downloads-pause-all"]').trigger('click');
    await settle();
    expect(calls.some((call) => call.url === '/api/qbittorrent/bulk/pause')).toBe(true);
    expect(calls.some((call) => call.url === '/api/usenet/sabnzbd/pause')).toBe(false);
  });

  it('un seul client : ni filtre ni colonne client ; état par défaut du profil ; tri et date d’ajout', async () => {
    fakeFetch({
      'GET /api/health/services': () => ({
        body: { services: {}, instances: { radarr: [], sonarr: [] } },
      }),
      'GET /api/qbittorrent/torrents': () => ({
        body: {
          torrents: [
            torrent('a', { state: 'seeding', progress: 100, addedOn: 100, size: 1 }),
            torrent('b', { state: 'seeding', progress: 100, addedOn: 300, size: 9 }),
            torrent('c'),
          ],
          stats: STATS,
          pagination: { page: 1, perPage: 500, total: 3, totalPages: 1 },
          categories: [],
          tags: [],
        },
      }),
      'GET /api/qbittorrent/disk': () => ({ body: { savePath: '/dl', mount: null } }),
    });
    const { wrapper } = await mountApp(
      '/telechargements',
      bootstrapOf({
        user: ADMIN,
        services: {
          states: { qbittorrent: { configured: true, disabled: false } },
          instances: { radarr: [], sonarr: [] },
          sidebar: {},
        },
        userPreferences: { ...DEFAULT_USER_PREFERENCES, torrentsFilter: 'seeding' },
      }),
    );
    mounted.push(wrapper);
    await settle();
    expect(wrapper.find('[data-test="downloads-client-qbittorrent"]').exists()).toBe(false);
    expect(wrapper.get('[data-test="downloads-table"] thead').text()).not.toContain('Client');
    // Filtre « En partage » du profil : le torrent en téléchargement est masqué.
    const names = () =>
      wrapper.findAll('[data-test="download-open"]').map((button) => button.text());
    expect(names()).toEqual(['Torrent.a', 'Torrent.b']);
    expect(wrapper.get('[data-test="download-added"]').text()).not.toBe('—');
    const sortSelect = wrapper
      .findAllComponents({ name: 'VSelect' })
      .find((select) => select.attributes('data-test') === 'downloads-sort');
    (sortSelect?.vm as { $emit(event: string, value: unknown): void } | undefined)?.$emit(
      'update:modelValue',
      'added',
    );
    await settle();
    expect(names()).toEqual(['Torrent.b', 'Torrent.a']);
  });

  it('torrents : fiche au clic, ajout et limites pour le client choisi', async () => {
    fakeFetch({
      'GET /api/health/services': () => ({
        body: { services: {}, instances: { radarr: [], sonarr: [] } },
      }),
      'GET /api/qbittorrent/torrents': () => ({
        body: {
          torrents: [torrent('a')],
          stats: STATS,
          pagination: { page: 1, perPage: 500, total: 1, totalPages: 1 },
          categories: ['films'],
          tags: [],
        },
      }),
      'GET /api/transmission/add-defaults': () => ({
        body: { savePath: '/dl/transmission', categoryPaths: {} },
      }),
      'GET /api/transmission/torrents': () => ({
        body: {
          torrents: [],
          stats: STATS,
          pagination: { page: 1, perPage: 500, total: 0, totalPages: 1 },
          categories: [],
          tags: [],
        },
      }),
    });
    const { wrapper } = await mountApp(
      '/telechargements',
      bootstrapOf({
        user: ADMIN,
        services: {
          states: {
            qbittorrent: { configured: true, disabled: false },
            transmission: { configured: true, disabled: false },
          },
          instances: { radarr: [], sonarr: [] },
          sidebar: {},
        },
      }),
    );
    mounted.push(wrapper);
    await settle();
    // Un clic sur le nom ouvre la fiche du torrent (fenêtre de la page du client).
    await wrapper.get('[data-test="download-open"]').trigger('click');
    await settle();
    expect(document.querySelector('[data-test="torrent-detail"]')).not.toBeNull();

    // Deux clients torrent : « Ajouter » demande lequel.
    await wrapper.get('[data-test="downloads-add"]').trigger('click');
    await settle();
    document.querySelector<HTMLElement>('[data-test="downloads-add-transmission"]')?.click();
    await settle();
    expect(document.querySelector('[data-test="torrent-add"]')).not.toBeNull();
    // Dossier proposé : celui du client, comme dans son interface web.
    expect(
      document.querySelector<HTMLInputElement>('[data-test="torrent-add-savepath"] input')?.value,
    ).toBe('/dl/transmission');

    // Client filtré : action directe, sans menu.
    await wrapper.get('[data-test="downloads-client-qbittorrent"]').trigger('click');
    await settle();
    await wrapper.get('[data-test="downloads-limits"]').trigger('click');
    await settle();
    expect(document.querySelector('[data-test="downloads-limits-qbittorrent"]')).toBeNull();
    expect(document.querySelector('[data-test="torrent-limits"]')).not.toBeNull();
  });

  it('mobile : « + » flottant pour ajouter, pause et reprise dans l’en-tête, limite dans la carte', async () => {
    setViewportWidth(390);
    const { calls } = fakeFetch({
      'GET /api/health/services': () => ({
        body: { services: {}, instances: { radarr: [], sonarr: [] } },
      }),
      'GET /api/qbittorrent/torrents': () => ({
        body: {
          torrents: [torrent('a')],
          stats: STATS,
          pagination: { page: 1, perPage: 500, total: 1, totalPages: 1 },
          categories: [],
          tags: [],
          infoUrls: { a: 'https://idx.test/t/a' },
        },
      }),
      'POST /api/qbittorrent/bulk/resume': () => ({ body: { ok: true } }),
    });
    const { wrapper } = await mountApp(
      '/telechargements',
      bootstrapOf({
        user: ADMIN,
        services: {
          states: { qbittorrent: { configured: true, disabled: false } },
          instances: { radarr: [], sonarr: [] },
          sidebar: {},
        },
      }),
    );
    mounted.push(wrapper);
    await settle();
    // Carte : page de la release (#428) à côté de la pause.
    expect(
      wrapper
        .get('[data-test="downloads-list"] [data-test="download-release-page"]')
        .attributes('href'),
    ).toBe('https://idx.test/t/a');
    // Bouton flottant nommé, sans libellé vide à la place de l'icône.
    const add = wrapper.get('[data-test="downloads-add"]');
    expect(add.attributes('aria-label')).toBe('Ajouter');
    expect(add.find('.v-icon').exists()).toBe(true);
    expect(add.element.closest('.service-fab')).not.toBeNull();
    expect(wrapper.get('[data-test="downloads-limits"]').attributes('aria-label')).toBe(
      'Limite de vitesse',
    );
    await wrapper.get('[data-test="downloads-resume-all"]').trigger('click');
    await settle();
    expect(calls.some((call) => call.url === '/api/qbittorrent/bulk/resume')).toBe(true);
  });

  it('mobile : écran de détail, pause, film lié, fiche complète en plus', async () => {
    setViewportWidth(390);
    const { calls } = fakeFetch({
      'GET /api/health/services': () => ({
        body: { services: {}, instances: { radarr: [], sonarr: [] } },
      }),
      'GET /api/qbittorrent/torrents': () => ({
        body: {
          torrents: [torrent('a', { progress: 42.6, category: 'radarr', seeds: 12, leechs: 4 })],
          stats: STATS,
          pagination: { page: 1, perPage: 500, total: 1, totalPages: 1 },
          categories: [],
          tags: [],
        },
      }),
      'GET /api/qbittorrent/resolve/radarr/a': () => ({
        body: { found: true, id: 7, title: 'Orbite Basse', url: '/medias/films/films/7' },
      }),
      'GET /api/qbittorrent/torrent/a': () => ({
        status: 503,
        body: { code: 'SERVICE_UNREACHABLE' },
      }),
      'POST /api/qbittorrent/torrent/a/pause': () => ({ body: { ok: true } }),
    });
    const { wrapper } = await mountApp(
      '/telechargements',
      bootstrapOf({
        user: ADMIN,
        services: {
          states: { qbittorrent: { configured: true, disabled: false } },
          instances: { radarr: [], sonarr: [] },
          sidebar: {},
        },
      }),
    );
    mounted.push(wrapper);
    await settle();
    await wrapper.get('[data-test="download-open"]').trigger('click');
    await settle();
    const screen = document.querySelector<HTMLElement>('[data-test="torrent-mobile-detail"]');
    expect(screen?.textContent).toContain('Torrent.a');
    expect(screen?.textContent).toContain('42');
    expect(screen?.textContent).toContain('12 · 4');
    expect(document.querySelector('[data-test="torrent-detail"]')).toBeNull();
    expect(document.querySelector('[data-test="torrent-mobile-linked"]')?.textContent).toContain(
      'Orbite Basse',
    );
    document.querySelector<HTMLElement>('[data-test="torrent-mobile-toggle"]')?.click();
    await settle();
    expect(calls.some((call) => call.url === '/api/qbittorrent/torrent/a/pause')).toBe(true);
    document.querySelector<HTMLElement>('[data-test="torrent-mobile-details"]')?.click();
    await settle();
    expect(document.querySelector('[data-test="torrent-detail"]')).not.toBeNull();
  });

  it('Usenet : fiche d’un élément, suppression confirmée, ajout d’un lien NZB', async () => {
    const { calls } = fakeFetch({
      'GET /api/health/services': () => ({
        body: { services: {}, instances: { radarr: [], sonarr: [] } },
      }),
      'GET /api/usenet/sabnzbd/queue': () => ({
        body: {
          paused: false,
          speed: 2048,
          speedLimit: 0,
          remaining: 50,
          active: 1,
          queued: 0,
          eta: 60,
          freeSpace: 1000,
          items: [item('j1', { fail: 'CRC error' })],
        },
      }),
      'GET /api/usenet/sabnzbd': () => ({ body: { categories: ['tv', 'movies'] } }),
      'POST /api/usenet/sabnzbd/item/j1/delete': () => ({ body: { ok: true } }),
      'POST /api/usenet/sabnzbd/add': () => ({ body: { ok: true } }),
    });
    const { wrapper } = await mountApp(
      '/telechargements',
      bootstrapOf({
        user: ADMIN,
        services: {
          states: { sabnzbd: { configured: true, disabled: false } },
          instances: { radarr: [], sonarr: [] },
          sidebar: {},
        },
      }),
    );
    mounted.push(wrapper);
    await settle();
    await wrapper.get('[data-test="download-open"]').trigger('click');
    await settle();
    expect(document.querySelector('[data-test="usenet-detail"]')?.textContent).toContain(
      'CRC error',
    );
    document.querySelector<HTMLElement>('[data-test="usenet-detail-delete"]')?.click();
    await settle();
    document.querySelector<HTMLElement>('[data-test="confirm"]')?.click();
    await settle();
    expect(calls.some((call) => call.url === '/api/usenet/sabnzbd/item/j1/delete')).toBe(true);

    await wrapper.get('[data-test="downloads-add"]').trigger('click');
    await settle();
    const urls = document.querySelector<HTMLTextAreaElement>(
      '[data-test="usenet-add-urls"] textarea',
    );
    if (!urls) throw new Error('champ absent');
    urls.value = 'https://indexer.example/get/1.nzb';
    urls.dispatchEvent(new Event('input'));
    await settle();
    document.querySelector<HTMLElement>('[data-test="usenet-add-submit"]')?.click();
    await settle();
    expect(calls.find((call) => call.url === '/api/usenet/sabnzbd/add')?.body).toEqual({
      url: 'https://indexer.example/get/1.nzb',
      category: null,
    });
  });

  describe('lecture seule (#416)', () => {
    const READER = {
      ...ADMIN,
      id: 2,
      role: 'user' as const,
      permissions: { qbittorrent: 'read' as const, sabnzbd: 'read' as const },
    };
    const hidden = (selector: string) => {
      const element = document.querySelector<HTMLElement>(selector);
      return element === null || element.style.display === 'none';
    };
    async function mountReader() {
      fakeFetch({
        'GET /api/health/services': () => ({
          body: { services: {}, instances: { radarr: [], sonarr: [] } },
        }),
        'GET /api/qbittorrent/torrents': () => ({
          body: {
            torrents: [torrent('a')],
            stats: STATS,
            pagination: { page: 1, perPage: 500, total: 1, totalPages: 1 },
            categories: [],
            tags: [],
          },
        }),
        'GET /api/qbittorrent/torrent/a': () => ({
          body: {
            properties: {
              name: 'Torrent.a',
              savePath: '/dl',
              totalSize: 1,
              pieceSize: 1,
              pieces: 1,
              comment: '',
              downloaded: 0,
              uploaded: 0,
              ratio: 0,
              addedOn: null,
              completedOn: null,
              timeElapsed: 0,
              seedingTime: 0,
              eta: null,
              seeds: 0,
              seedsTotal: 0,
              peers: 0,
              peersTotal: 0,
              dlSpeed: 0,
              upSpeed: 0,
            },
            files: [{ index: 0, name: 'a.mkv', size: 1, progress: 1, priority: 1 }],
            trackers: [],
            peers: [],
          },
        }),
        'GET /api/usenet/sabnzbd/queue': () => ({
          body: {
            paused: false,
            speed: 0,
            speedLimit: 0,
            remaining: 0,
            active: 1,
            queued: 0,
            eta: null,
            freeSpace: 1000,
            items: [item('j1')],
          },
        }),
      });
      const app = await mountApp(
        '/telechargements',
        bootstrapOf({
          user: READER,
          services: {
            states: {
              qbittorrent: { configured: true, disabled: false },
              sabnzbd: { configured: true, disabled: false },
            },
            instances: { radarr: [], sonarr: [] },
            sidebar: {},
          },
        }),
      );
      mounted.push(app.wrapper);
      await settle();
      return app.wrapper;
    }
    const openRow = async (wrapper: VueWrapper, name: string) => {
      const row = wrapper
        .findAll('[data-test="download-open"]')
        .find((button) => button.text().includes(name));
      await row?.trigger('click');
      await settle();
    };

    it('fiche torrent : ni actions, ni priorité modifiable, ni trackers ni pairs', async () => {
      const wrapper = await mountReader();
      expect(document.querySelector('[data-test="download-toggle"]')).toBeNull();
      await openRow(wrapper, 'Torrent.a');
      expect(document.querySelector('[data-test="torrent-detail"]')).not.toBeNull();
      expect(document.querySelector('[data-test="torrent-tab-general"]')).not.toBeNull();
      expect(document.querySelector('[data-test="torrent-tab-files"]')).not.toBeNull();
      expect(document.querySelector('[data-test="torrent-tab-trackers"]')).toBeNull();
      expect(document.querySelector('[data-test="torrent-tab-peers"]')).toBeNull();
      expect(hidden('[data-test="detail-toggle"]')).toBe(true);
      expect(
        document
          .querySelector<HTMLElement>('[data-test="torrent-more"]')
          ?.closest<HTMLElement>('.v-expansion-panels')?.style.display,
      ).toBe('none');
      document.querySelector<HTMLElement>('[data-test="torrent-tab-files"]')?.click();
      await settle();
      const file = document.querySelector('[data-test="torrent-file"]');
      expect(file?.querySelector('.v-select')).toBeNull();
      expect(file?.textContent).toContain('1');
    });

    it('fiche Usenet : pas de suppression', async () => {
      const wrapper = await mountReader();
      await openRow(wrapper, 'Job.j1');
      expect(document.querySelector('[data-test="usenet-detail"]')).not.toBeNull();
      expect(hidden('[data-test="usenet-detail-delete"]')).toBe(true);
    });

    it('mobile : écran de détail sans actions, « Fichiers » pour la fiche complète', async () => {
      setViewportWidth(390);
      const wrapper = await mountReader();
      await openRow(wrapper, 'Torrent.a');
      expect(document.querySelector('[data-test="torrent-mobile-detail"]')).not.toBeNull();
      expect(hidden('[data-test="torrent-mobile-toggle"]')).toBe(true);
      expect(hidden('[data-test="torrent-mobile-force"]')).toBe(true);
      expect(hidden('[data-test="torrent-mobile-delete"]')).toBe(true);
      const details = document.querySelector<HTMLElement>('[data-test="torrent-mobile-details"]');
      expect(details?.getAttribute('aria-label')).toBe('Fichiers');
    });
  });

  it('l’ancienne adresse mène à la page unifiée', async () => {
    fakeFetch({});
    const { router, wrapper } = await mountApp(
      '/medias/films/telechargements',
      bootstrapOf({ user: ADMIN }),
    );
    mounted.push(wrapper);
    await settle();
    expect(router.currentRoute.value.name).toBe('downloads');
    expect(router.currentRoute.value.path).toBe('/telechargements');
  });
});
