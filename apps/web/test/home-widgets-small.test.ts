// SPDX-License-Identifier: AGPL-3.0-or-later
// Taille S sur mobile des widgets de lecture en cours (Activité média, Emby,
// Jellyfin) et de la prévision du stockage (ticket #587) : nombre de lectures
// et de transcodages, volume le plus proche de la saturation. Case compacte du
// réseau TrueNAS (ticket #588) : débits entrant et sortant seuls.

import type {
  Activity,
  StorageForecastResponse,
  StorageVolume,
  TrueNasOverview,
} from '@hubarr/shared';
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query';
import { mount, type VueWrapper } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { h, type Component } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { createHubarrVuetify } from '../src/app/plugins/vuetify';
import ActivityPanel from '../src/features/activity/ActivityPanel.vue';
import StorageForecastCard from '../src/features/dashboard/cards/StorageForecastCard.vue';
import TrueNasDiskIoCard from '../src/features/dashboard/cards/TrueNasDiskIoCard.vue';
import TrueNasNetworkCard from '../src/features/dashboard/cards/TrueNasNetworkCard.vue';
import WidgetSizeProvider from '../src/features/dashboard/WidgetSizeProvider.vue';
import type { WidgetSize } from '../src/features/dashboard/widget-size';
import { ACTIVITY } from './activity-fixtures';
import { fakeFetch, settle } from './helpers';

const vuetify = createHubarrVuetify();
const mounted: VueWrapper[] = [];

beforeAll(async () => {
  await setLocale('en');
});
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
});

function mountPanel(activity: Activity): VueWrapper {
  const wrapper = mount(ActivityPanel, {
    global: { plugins: [i18n, vuetify.plugin] },
    props: {
      activity,
      emptyKey: 'dashboard.plex.empty',
      compact: true,
      tile: true,
    },
  });
  mounted.push(wrapper);
  return wrapper;
}

describe('lectures en cours, taille S', () => {
  it('nombre de lectures, sans transcodage', () => {
    const tile = mountPanel(ACTIVITY).get('[data-test="activity-tile"]');
    expect(tile.get('[data-test="activity-tile-count"]').text()).toBe('1');
    expect(tile.text()).toContain('stream');
    expect(tile.find('[data-test="activity-tile-transcodes"]').exists()).toBe(false);
  });

  it('nombre de transcodages quand il y en a, sans liste de lectures', () => {
    const second = ACTIVITY.sessions.map((session) => ({ ...session, sessionKey: '2' }));
    const wrapper = mountPanel({
      ...ACTIVITY,
      streamCount: 2,
      transcodeCount: 1,
      sessions: [...ACTIVITY.sessions, ...second],
    });
    expect(wrapper.get('[data-test="activity-tile-count"]').text()).toBe('2');
    expect(wrapper.get('[data-test="activity-tile"]').text()).toContain('streams');
    expect(wrapper.get('[data-test="activity-tile-transcodes"]').text()).toBe('1 transcode');
    expect(wrapper.find('[data-test="activity-row"]').exists()).toBe(false);
  });

  it('aucune lecture : le message vide', () => {
    const wrapper = mountPanel({ ...ACTIVITY, streamCount: 0, directPlayCount: 0, sessions: [] });
    expect(wrapper.find('[data-test="activity-tile"]').exists()).toBe(false);
    expect(wrapper.text()).toContain('Nothing playing');
  });
});

const GB = 1_000_000_000;
function volume(overrides: Partial<StorageVolume>): StorageVolume {
  return {
    key: 'arr:/data',
    name: '/data',
    source: 'arr',
    used: 600 * GB,
    total: 1000 * GB,
    usedPercent: 60,
    measuredAt: '2026-11-29T12:00:00.000Z',
    forecast: { status: 'stable', growthPerDay: 0, fullAt: null, daysLeft: null },
    history: [],
    trend: [],
    ...overrides,
  };
}

/** Carte de l'accueil dans une case de taille `size`, avec les réponses `body` de l'API. */
async function mountCard(
  card: Component,
  size: WidgetSize,
  responses: Record<string, () => { body: unknown }>,
): Promise<VueWrapper> {
  fakeFetch(responses);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { render: () => null } },
      { path: '/monitoring', name: 'monitoring', component: { render: () => null } },
      { path: '/truenas', name: 'truenas', component: { render: () => null } },
    ],
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = mount(
    { render: () => h(WidgetSizeProvider, { size }, () => h(card)) },
    {
      global: {
        plugins: [
          i18n,
          vuetify.plugin,
          router,
          createPinia(),
          [VueQueryPlugin, { queryClient: client }],
        ],
      },
    },
  );
  mounted.push(wrapper);
  await settle();
  return wrapper;
}

function mountForecast(volumes: StorageVolume[], size: WidgetSize): Promise<VueWrapper> {
  const storage: StorageForecastResponse = {
    start: '2026-10-31T00:00:00.000Z',
    days: 30,
    alertDays: 30,
    volumes,
  };
  return mountCard(StorageForecastCard, size, {
    'GET /api/monitoring/storage': () => ({ body: storage }),
  });
}

const SMALL: WidgetSize = { w: 6, h: 2, m: 's', mobile: true };
const LARGE: WidgetSize = { w: 6, h: 2, m: 'l', mobile: true };
const ONE_ROW: WidgetSize = { w: 6, h: 1, m: 'l', mobile: false };

describe('prévision du stockage, taille S', () => {
  const tank = volume({
    key: 'truenas:tank',
    name: 'tank',
    source: 'truenas',
    usedPercent: 95,
    forecast: {
      status: 'filling',
      growthPerDay: GB,
      fullAt: '2026-12-09T12:00:00.000Z',
      daysLeft: 10,
    },
  });

  it('le volume le plus proche de la saturation seul, avec « Bientôt plein »', async () => {
    const wrapper = await mountForecast([tank, volume({})], SMALL);
    const tile = wrapper.get('[data-test="storage-forecast-tile"]');
    expect(tile.get('[data-test="storage-forecast-tile-percent"]').text()).toBe('95%');
    expect(tile.text()).toContain('tank');
    expect(tile.text()).toContain('Filling soon');
    expect(tile.text()).not.toContain('/data');
    expect(wrapper.find('[data-test="storage-forecast-row"]').exists()).toBe(false);
  });

  it('hors du seuil d’alerte : l’estimation en clair', async () => {
    const wrapper = await mountForecast([volume({})], SMALL);
    const tile = wrapper.get('[data-test="storage-forecast-tile"]');
    expect(tile.text()).toContain('Not filling up');
    expect(tile.text()).not.toContain('Filling soon');
  });

  it('taille L : la liste de tous les volumes', async () => {
    const wrapper = await mountForecast([tank, volume({})], LARGE);
    expect(wrapper.find('[data-test="storage-forecast-tile"]').exists()).toBe(false);
    expect(wrapper.findAll('[data-test="storage-forecast-row"]')).toHaveLength(2);
  });
});

type Interface = TrueNasOverview['interfaces'][number];
function iface(overrides: Partial<Interface>): Interface {
  return {
    name: 'enp5s0',
    hidden: false,
    address: '192.168.1.22',
    linkUp: true,
    inRate: 13 * 1024 ** 2,
    outRate: 1.5 * 1024 ** 2,
    history: [{ at: '2026-11-30T12:00:00.000Z', in: 1000, out: 2000 }],
    ...overrides,
  };
}
/** Aperçu TrueNAS minimal, complété par `overrides`. */
function trueNasOverview(overrides: Partial<TrueNasOverview>): TrueNasOverview {
  return {
    transport: 'legacy',
    insecure: false,
    error: null,
    system: null,
    cpu: { usage: 12, temperature: null, threads: [], temperatures: [] },
    memory: { total: 100, used: 50, free: 50, zfsCache: null, services: null },
    interfaces: [],
    pools: [],
    disks: [],
    alerts: [],
    settings: { cpuPercent: 90, memoryPercent: 90, minutes: 10, hiddenInterfaces: [] },
    clearErrors: 'off',
    ...overrides,
  };
}
function mountNetwork(
  size: WidgetSize,
  interfaces: Interface[],
  error: TrueNasOverview['error'] = null,
): Promise<VueWrapper> {
  const overview = trueNasOverview({ interfaces, error });
  return mountCard(TrueNasNetworkCard, size, { 'GET /api/truenas': () => ({ body: overview }) });
}

describe('réseau TrueNAS, case compacte', () => {
  it('taille S : débits entrant et sortant de l’interface principale, état du lien', async () => {
    const wrapper = await mountNetwork(SMALL, [
      iface({ name: 'enp6s0', linkUp: false, inRate: 1, outRate: 1 }),
      iface({}),
    ]);
    const tile = wrapper.get('[data-test="truenas-network-tile"]');
    expect(tile.attributes('data-interface')).toBe('enp5s0');
    expect(tile.get('[data-test="truenas-network-tile-in"]').text()).toMatch(
      /^↓\s*In\s*13(\.0)?\s*MB\/s$/,
    );
    expect(tile.get('[data-test="truenas-network-tile-out"]').text()).toMatch(
      /^↑\s*Out\s*1\.5\s*MB\/s$/,
    );
    expect(tile.get('[data-test="status-dot"]').text()).toBe('Link up');
    expect(wrapper.find('[data-test="interface-address"]').exists()).toBe(false);
    expect(wrapper.find('.dash-card__head [data-test="status-dot"]').exists()).toBe(false);
  });

  it('PC, une rangée : même rendu ; débit inconnu : tiret', async () => {
    const wrapper = await mountNetwork(ONE_ROW, [iface({ inRate: null, linkUp: null })]);
    const tile = wrapper.get('[data-test="truenas-network-tile"]');
    expect(tile.get('[data-test="truenas-network-tile-in"]').text()).toMatch(/—$/);
    expect(tile.find('[data-test="status-dot"]').exists()).toBe(false);
  });

  it('taille L : adresse, débits et courbe', async () => {
    const wrapper = await mountNetwork(LARGE, [iface({})]);
    expect(wrapper.find('[data-test="truenas-network-tile"]').exists()).toBe(false);
    expect(wrapper.get('[data-test="interface-address"]').text()).toBe('192.168.1.22');
    expect(wrapper.get('.dash-card__head [data-test="status-dot"]').text()).toBe('Link up');
  });

  it('TrueNAS injoignable ou aucune interface : le message, sans débits', async () => {
    let wrapper = await mountNetwork(SMALL, [iface({})], 'network');
    expect(wrapper.text()).toContain('TrueNAS is unreachable.');
    expect(wrapper.find('[data-test="truenas-network-tile"]').exists()).toBe(false);
    for (const item of mounted.splice(0)) item.unmount();
    wrapper = await mountNetwork(SMALL, [iface({ hidden: true })]);
    expect(wrapper.text()).toContain('No network interface shown.');
    expect(wrapper.find('[data-test="truenas-network-tile"]').exists()).toBe(false);
  });
});

const DISK_IO: NonNullable<TrueNasOverview['diskIo']> = {
  readRate: 84 * 1024 ** 2,
  writeRate: 2.5 * 1024 ** 2,
  history: [{ at: '2026-11-30T12:00:00.000Z', read: 1000, write: 2000 }],
};
function mountDiskIo(size: WidgetSize, overrides: Partial<TrueNasOverview>): Promise<VueWrapper> {
  const overview = trueNasOverview(overrides);
  return mountCard(TrueNasDiskIoCard, size, { 'GET /api/truenas': () => ({ body: overview }) });
}

describe('disques TrueNAS (#605)', () => {
  it('taille S : débits de lecture et d’écriture seuls', async () => {
    const wrapper = await mountDiskIo(SMALL, { diskIo: DISK_IO });
    const tile = wrapper.get('[data-test="truenas-disk-io-tile"]');
    expect(tile.get('[data-test="truenas-disk-io-tile-read"]').text()).toMatch(
      /^↓\s*Read\s*84(\.0)?\s*MB\/s$/,
    );
    expect(tile.get('[data-test="truenas-disk-io-tile-write"]').text()).toMatch(
      /^↑\s*Write\s*2\.5\s*MB\/s$/,
    );
    expect(wrapper.find('[data-test="truenas-disk-io"]').exists()).toBe(false);
  });

  it('taille L : débits et courbe ; débit inconnu : tiret', async () => {
    const wrapper = await mountDiskIo(LARGE, { diskIo: { ...DISK_IO, writeRate: null } });
    const details = wrapper.get('[data-test="truenas-disk-io"]');
    expect(details.get('[data-test="disk-io-read"]').text()).toMatch(/^84(\.0)? MB\/s$/);
    expect(details.get('[data-test="disk-io-write"]').text()).toBe('—');
    expect(details.find('svg').exists()).toBe(true);
  });

  it('sans historique : courbe en cours de collecte', async () => {
    const wrapper = await mountDiskIo(LARGE, { diskIo: { ...DISK_IO, history: [] } });
    expect(wrapper.get('[data-test="truenas-disk-io"]').text()).toContain('Chart being collected');
  });

  it('TrueNAS injoignable : le message, sans débits', async () => {
    const wrapper = await mountDiskIo(SMALL, { diskIo: DISK_IO, error: 'network' });
    expect(wrapper.text()).toContain('TrueNAS is unreachable.');
    expect(wrapper.find('[data-test="truenas-disk-io-tile"]').exists()).toBe(false);
  });
});
