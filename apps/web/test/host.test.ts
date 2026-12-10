// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Hôte (ticket #397) : teintes ; écran monté (en-tête, réseau du
// conteneur, processeur et charge, mémoire et swap, Hubarr, volumes,
// températures, interface réseau, courbe), réglages enregistrés ; entrée du
// menu réservée aux admins.

import {
  DEFAULT_HOST_SETTINGS,
  type BootstrapServices,
  type HostHistory,
  type HostOverview,
} from '@hubarr/shared';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildDrawerSections } from '../src/app/drawer';
import { setLocale } from '../src/app/plugins/i18n';
import {
  containerMemoryPercent,
  filesystemPercent,
  filesystemTone,
  temperatureTone,
} from '../src/features/host/host-api';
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

const GIB = 1024 ** 3;
const MIB = 1024 ** 2;
const services: BootstrapServices = {
  states: {},
  instances: { radarr: [], sonarr: [] },
  sidebar: {},
};

const OVERVIEW: HostOverview = {
  system: {
    hostname: 'nas',
    kernel: '6.6.44',
    uptimeSeconds: 90_060,
    model: 'Intel(R) Core(TM) i5-8500T',
    cores: 2,
    physicalCores: 2,
  },
  cpu: {
    usage: 37.5,
    temperature: 55,
    threads: [60, 15],
    temperatures: [54, 55],
    load: { one: 1.5, five: 1.25, fifteen: 0.5 },
  },
  memory: {
    total: 16 * GIB,
    used: 8 * GIB,
    cache: 6 * GIB,
    free: 2 * GIB,
    swapTotal: 4 * GIB,
    swapUsed: 1 * GIB,
  },
  sensors: [
    { label: 'coretemp · Package id 0', value: 55, high: 80, critical: 100 },
    { label: 'nvme · Composite', value: 41.9, high: null, critical: null },
  ],
  filesystems: [
    { mount: '/data', type: 'ext4', total: 100 * GIB, used: 95 * GIB, free: 5 * GIB },
    { mount: '/media', type: 'zfs', total: 1000 * GIB, used: 200 * GIB, free: 800 * GIB },
  ],
  network: 'container',
  interfaces: [
    {
      name: 'eth0',
      hidden: false,
      address: '172.18.0.5',
      linkUp: true,
      inRate: 2000,
      outRate: 1000,
      history: [],
    },
  ],
  hubarr: {
    cpu: 3.2,
    memory: 300 * MIB,
    memoryLimit: 1024 * MIB,
    rss: 250 * MIB,
    heapUsed: 80 * MIB,
    eventLoopMs: 10.4,
    eventLoopP99Ms: 21,
    databaseBytes: 12 * MIB,
    uptimeSeconds: 3600,
  },
  settings: DEFAULT_HOST_SETTINGS,
};

const empty = () => Array.from({ length: 96 }, (): number | null => null);
const HISTORY: HostHistory = {
  range: '24h',
  start: '2026-12-08T12:15:00.000Z',
  bucketMinutes: 15,
  cpu: [...empty().slice(1), 37.5],
  load: empty(),
  memoryUsed: empty(),
  swapUsed: empty(),
  temperature: empty(),
  netIn: empty(),
  netOut: empty(),
  hubarrCpu: [...empty().slice(1), 3.2],
  hubarrMemory: empty(),
};

describe('teintes et parts', () => {
  it('volumes : orange 10 points sous le seuil, rouge au seuil', () => {
    expect(filesystemPercent({ used: 95, total: 100 })).toBe(95);
    expect(filesystemPercent({ used: 0, total: 0 })).toBe(0);
    expect(filesystemTone(95, 90)).toBe('error');
    expect(filesystemTone(85, 90)).toBe('warning');
    expect(filesystemTone(50, 90)).toBe('primary');
  });

  it('températures : seuils du capteur, à défaut celui des notifications', () => {
    expect(temperatureTone(55, { high: 80, critical: 100 }, 85)).toBe('success');
    expect(temperatureTone(82, { high: 80, critical: 100 }, 85)).toBe('warning');
    expect(temperatureTone(90, { high: null, critical: null }, 85)).toBe('error');
    expect(temperatureTone(76, { high: null, critical: null }, 85)).toBe('warning');
  });

  it('mémoire du conteneur rapportée à sa limite', () => {
    expect(containerMemoryPercent(OVERVIEW.hubarr)).toBeCloseTo(29.3, 1);
    expect(containerMemoryPercent({ ...OVERVIEW.hubarr, memoryLimit: null })).toBeNull();
  });

  it('menu : entrée Hôte réservée aux admins, sans configuration', () => {
    const keys = (admin: boolean) =>
      buildDrawerSections(services, { admin }).flatMap((section) =>
        section.items.map((item) => item.key),
      );
    expect(keys(true)).toContain('host');
    expect(keys(false)).not.toContain('host');
  });
});

describe('écran', () => {
  function routes(calls: FakeCall[] = []) {
    return fakeFetch({
      'GET /api/health/services': () => ({
        body: { services: {}, instances: { radarr: [], sonarr: [] }, ok: 0, total: 0 },
      }),
      'GET /api/hote': () => ({ body: OVERVIEW }),
      'GET /api/hote/history': () => ({ body: HISTORY }),
      'POST /api/hote/settings': (call) => {
        calls.push(call);
        return { body: { ...OVERVIEW.settings, ...(call.body as object) } };
      },
    });
  }

  it('widgets, avertissement réseau et courbe', async () => {
    routes();
    const { wrapper } = await mountApp('/hote', bootstrapOf({ user: ADMIN, services }));
    mounted.push(wrapper);
    await settle();
    expect(wrapper.get('[data-test="page-header"]').text()).toContain(
      'nas · Kernel 6.6.44 · up for 1 d 1 h 1 min',
    );
    expect(wrapper.find('[data-test="host-network-container"]').exists()).toBe(true);

    // Processeur (widget de TrueNAS) et charge moyenne.
    const cpu = wrapper.get('[data-test="truenas-cpu"]');
    expect(cpu.get('[role="meter"]').attributes('aria-valuenow')).toBe('38');
    expect(cpu.get('[data-test="host-load"]').text()).toBe('1.5/1.25/0.5');

    // Mémoire : répartition et swap.
    const memory = wrapper.get('[data-test="host-memory"]');
    expect(memory.findAll('[data-segment]').map((row) => row.attributes('data-segment'))).toEqual([
      'used',
      'cache',
      'free',
    ]);
    expect(memory.get('[data-test="host-swap"]').text()).toContain('1.0 GB of 4.0 GB');

    // Hubarr : processeur du conteneur, boucle d'événements.
    const hubarr = wrapper.get('[data-test="host-hubarr"]');
    expect(hubarr.get('[data-test="host-hubarr-cpu"]').text()).toBe('3.2 %');
    expect(hubarr.get('[data-test="host-event-loop"]').text()).toContain('10.4 ms');

    // Volumes : `/data` d'abord, rempli au-delà du seuil.
    const volumes = wrapper.findAll('[data-volume]');
    expect(volumes.map((row) => row.attributes('data-volume'))).toEqual(['/data', '/media']);
    expect(volumes[0]?.find('.bg-error, .text-error').exists()).toBe(true);

    expect(wrapper.findAll('[data-sensor]')).toHaveLength(2);
    expect(wrapper.get('[data-interface="eth0"]').text()).toContain('172.18.0.5');
    expect(wrapper.find('[data-test="host-chart"]').exists()).toBe(true);
  });

  it('réglages enregistrés', async () => {
    const calls: FakeCall[] = [];
    routes(calls);
    const { wrapper } = await mountApp('/hote', bootstrapOf({ user: ADMIN, services }));
    mounted.push(wrapper);
    await settle();
    await wrapper.get('[data-test="host-settings"]').trigger('click');
    await settle();
    const input = document.querySelector<HTMLInputElement>(
      '[data-test="host-setting-diskPercent"] input',
    );
    if (input === null) throw new Error('champ absent');
    input.value = '80';
    input.dispatchEvent(new Event('input'));
    await settle();
    document.querySelector<HTMLButtonElement>('[data-test="host-settings-save"]')?.click();
    await settle();
    expect(calls[0]?.body).toEqual({ ...DEFAULT_HOST_SETTINGS, diskPercent: 80 });
  });
});
