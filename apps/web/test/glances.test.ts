// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Glances (ticket #398) : tri, filtre, teintes et comptes des
// conteneurs, durée de fonctionnement, part de la mémoire ; entrée du menu
// (admins, service configuré) ; teintes des processus et des alertes ; écran
// monté (en-tête, onglets gardés dans l'URL, widgets, conteneurs triés et
// filtrés, processus triés par le serveur, alertes, motif d'échec),
// réglages enregistrés.

import {
  DEFAULT_GLANCES_SETTINGS,
  type BootstrapServices,
  type GlancesAlerts,
  type GlancesContainer,
  type GlancesHistory,
  type GlancesOverview,
  type GlancesProcesses,
} from '@hubarr/shared';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildDrawerSections } from '../src/app/drawer';
import { setLocale } from '../src/app/plugins/i18n';
import {
  alertTone,
  alertUnit,
  containerCounts,
  containerMemoryShare,
  containerTone,
  containerUptime,
  defaultDir,
  filterContainers,
  processTone,
  sortContainers,
} from '../src/features/glances/glances-api';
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

const NOW = Date.parse('2026-12-09T12:00:00.000Z');

const container = (name: string, values: Partial<GlancesContainer> = {}): GlancesContainer => ({
  id: name,
  name,
  image: `lscr.io/linuxserver/${name}:latest`,
  status: 'running',
  engine: 'docker',
  cpu: null,
  memory: null,
  memoryLimit: null,
  networkIn: null,
  networkOut: null,
  diskRead: null,
  diskWrite: null,
  startedAt: null,
  ...values,
});

const list = [
  container('sonarr', {
    cpu: 1,
    memory: 300,
    networkIn: 10,
    networkOut: 5,
    startedAt: '2026-12-09T11:00:00.000Z',
  }),
  container('Plex', {
    cpu: 150,
    memory: 2000,
    networkIn: 100,
    diskRead: 50,
    startedAt: '2026-12-01T12:00:00.000Z',
  }),
  container('backup', { status: 'exited', image: 'restic/restic:latest' }),
  container('radarr', {
    cpu: 1,
    memory: 400,
    status: 'healthy',
    startedAt: '2026-12-09T11:59:00.000Z',
  }),
];
const names = (items: GlancesContainer[]) => items.map((item) => item.name);

describe('conteneurs', () => {
  it('tri : gourmands d’abord, inconnus à la fin, nom pour départager', () => {
    expect(defaultDir('cpu')).toBe('desc');
    expect(defaultDir('name')).toBe('asc');
    expect(names(sortContainers(list, 'cpu', 'desc', NOW))).toEqual([
      'Plex',
      'radarr',
      'sonarr',
      'backup',
    ]);
    expect(names(sortContainers(list, 'cpu', 'asc', NOW))).toEqual([
      'radarr',
      'sonarr',
      'Plex',
      'backup',
    ]);
    expect(names(sortContainers(list, 'name', 'asc', NOW))).toEqual([
      'backup',
      'Plex',
      'radarr',
      'sonarr',
    ]);
    expect(names(sortContainers(list, 'memory', 'desc', NOW))).toEqual([
      'Plex',
      'radarr',
      'sonarr',
      'backup',
    ]);
    expect(names(sortContainers(list, 'network', 'desc', NOW))).toEqual([
      'Plex',
      'sonarr',
      'backup',
      'radarr',
    ]);
    expect(names(sortContainers(list, 'disk', 'desc', NOW))[0]).toBe('Plex');
    expect(names(sortContainers(list, 'uptime', 'desc', NOW))).toEqual([
      'Plex',
      'sonarr',
      'radarr',
      'backup',
    ]);
    expect(names(sortContainers(list, 'status', 'asc', NOW))).toEqual([
      'backup',
      'radarr',
      'Plex',
      'sonarr',
    ]);
  });

  it('filtre par nom ou image, casse ignorée', () => {
    expect(names(filterContainers(list, ' RESTIC '))).toEqual(['backup']);
    expect(names(filterContainers(list, 'plex'))).toEqual(['Plex']);
    expect(filterContainers(list, '')).toHaveLength(4);
  });

  it('teintes, comptes, durée et part de la mémoire', () => {
    expect(containerTone('healthy')).toBe('success');
    expect(containerTone('Running')).toBe('success');
    expect(containerTone('unhealthy')).toBe('error');
    expect(containerTone('paused')).toBe('warning');
    expect(containerTone('exited')).toBe('neutral');
    expect(containerCounts(list)).toEqual({ total: 4, running: 3, stopped: 1 });
    expect(containerUptime({ startedAt: '2026-12-09T11:00:00.000Z' }, NOW)).toBe(3600);
    expect(containerUptime({ startedAt: null }, NOW)).toBeNull();
    expect(containerMemoryShare({ memory: 25, memoryLimit: 100 })).toBe(25);
    expect(containerMemoryShare({ memory: 25, memoryLimit: null })).toBeNull();
  });
});

describe('processus et alertes', () => {
  it('teintes et unités', () => {
    expect(processTone('R')).toBe('success');
    expect(processTone('z')).toBe('error');
    expect(processTone('D')).toBe('warning');
    expect(processTone('S')).toBe('neutral');
    expect(alertTone('critical')).toBe('error');
    expect(alertTone('warning')).toBe('warning');
    expect(alertTone('careful')).toBe('info');
    expect(alertTone('ok')).toBe('success');
    expect(alertUnit({ plugin: 'cpu', field: 'total' })).toBe('%');
    expect(alertUnit({ plugin: 'load', field: 'min5' })).toBeNull();
    expect(alertUnit({ plugin: 'sensors', field: 'value' })).toBe('°C');
  });
});

const GIB = 1024 ** 3;
const services: BootstrapServices = {
  states: { glances: { configured: true, disabled: false } },
  instances: { radarr: [], sonarr: [] },
  sidebar: {},
};

describe('menu', () => {
  it('entrée Glances réservée aux admins, service configuré', () => {
    const keys = (value: BootstrapServices, admin: boolean) =>
      buildDrawerSections(value, { admin }).flatMap((section) =>
        section.items.map((item) => item.key),
      );
    expect(keys(services, true)).toContain('glances');
    expect(keys(services, false)).not.toContain('glances');
    expect(keys({ ...services, states: {} }, true)).not.toContain('glances');
  });
});

const OVERVIEW: GlancesOverview = {
  error: null,
  version: '5.0.0',
  system: {
    name: 'nas',
    os: 'Alpine Linux 3.24.4',
    kernel: '6.12.8',
    uptimeSeconds: 90_060,
    model: 'Intel(R) Core(TM) i7-7700',
    cores: 2,
    physicalCores: 2,
  },
  cpu: {
    usage: 18.6,
    temperature: 54,
    threads: [12.5, 30.1],
    temperatures: [52, 54],
    load: { one: 1.72, five: 1.35, fifteen: 1.08 },
  },
  memory: {
    total: 32 * GIB,
    used: 16 * GIB,
    cache: 10 * GIB,
    free: 6 * GIB,
    swapTotal: 8 * GIB,
    swapUsed: 1 * GIB,
  },
  sensors: [{ label: 'Package id 0', value: 54, high: 80, critical: 100 }],
  filesystems: [
    { mount: '/rootfs', type: 'ext4', total: 100 * GIB, used: 25 * GIB, free: 75 * GIB },
  ],
  disks: [{ name: 'sda', readRate: 0, writeRate: 1_048_576 }],
  interfaces: [
    {
      name: 'eno1',
      hidden: false,
      address: null,
      linkUp: true,
      inRate: 12_582_912,
      outRate: 1_572_864,
      history: [],
    },
  ],
  gpus: [],
  containers: [
    container('sonarr', { cpu: 1.1, memory: 389_000_000 }),
    container('plex', { cpu: 142.6, memory: 2 * GIB, status: 'healthy' }),
    container('backup', { status: 'exited', image: 'restic/restic:latest' }),
  ],
  settings: DEFAULT_GLANCES_SETTINGS,
};
const HISTORY: GlancesHistory = {
  range: '24h',
  start: '2026-12-08T12:15:00.000Z',
  bucketMinutes: 15,
  ...Object.fromEntries(
    [
      'cpu',
      'load',
      'memoryUsed',
      'swapUsed',
      'temperature',
      'netIn',
      'netOut',
      'containersCpu',
      'containersMemory',
    ].map((key) => [key, Array.from({ length: 96 }, (_, i) => (i % 2 === 0 ? 10 : null))]),
  ),
} as GlancesHistory;

const PROCESSES: GlancesProcesses = {
  error: null,
  summary: { total: 842, running: 1, sleeping: 706, threads: 3247 },
  matched: 150,
  processes: [
    {
      pid: 4211,
      name: 'Plex Transcoder',
      command: '/usr/lib/plexmediaserver/Plex Transcoder -i /data/Dune.mkv',
      user: 'abc',
      status: 'R',
      cpu: 138.4,
      memory: 1_288_490_188,
      memoryPercent: 8.1,
      threads: 24,
      diskRead: 104_857_600,
      diskWrite: 0,
    },
    {
      pid: 87,
      name: 'kworker/u16:2',
      command: null,
      user: 'root',
      status: 'I',
      cpu: 0.2,
      memory: 0,
      memoryPercent: 0,
      threads: 1,
      diskRead: null,
      diskWrite: null,
    },
  ],
};
const ALERTS: GlancesAlerts = {
  error: null,
  active: [
    {
      at: '2026-12-09T11:20:00.000Z',
      plugin: 'load',
      field: 'min5',
      key: null,
      level: 'warning',
      previousLevel: 'ok',
      value: 9.84,
      top: [],
    },
  ],
  events: [
    {
      at: '2026-12-09T11:20:00.000Z',
      plugin: 'load',
      field: 'min5',
      key: null,
      level: 'warning',
      previousLevel: 'ok',
      value: 9.84,
      top: [],
    },
    {
      at: '2026-12-09T09:00:00.000Z',
      plugin: 'cpu',
      field: 'total',
      key: null,
      level: 'critical',
      previousLevel: 'ok',
      value: 97.2,
      top: ['Plex Transcoder', 'dockerd'],
    },
  ],
};

describe('écran', () => {
  function routes(overview: GlancesOverview = OVERVIEW, calls: FakeCall[] = []) {
    return fakeFetch({
      'GET /api/health/services': () => ({
        body: { services: {}, instances: { radarr: [], sonarr: [] }, ok: 0, total: 0 },
      }),
      'GET /api/glances': () => ({ body: overview }),
      'GET /api/glances/history': () => ({ body: HISTORY }),
      'GET /api/glances/processes': (call) => {
        calls.push(call);
        return { body: PROCESSES };
      },
      'GET /api/glances/alerts': () => ({ body: ALERTS }),
      'POST /api/glances/settings': (call) => {
        calls.push(call);
        return { body: { ...overview.settings, ...(call.body as object) } };
      },
    });
  }

  it('widgets, conteneurs triés et filtrés, courbe', async () => {
    routes();
    const { wrapper } = await mountApp('/glances', bootstrapOf({ user: ADMIN, services }));
    mounted.push(wrapper);
    await settle();
    expect(wrapper.get('[data-test="page-header"]').text()).toContain(
      'nas · Alpine Linux 3.24.4 · Kernel 6.12.8 · up for 1 d 1 h 1 min · Glances 5.0.0',
    );
    expect(wrapper.get('[data-test="truenas-cpu"]').get('[data-test="glances-load"]').text()).toBe(
      '1.72/1.35/1.08',
    );
    expect(wrapper.find('[data-test="host-memory"]').exists()).toBe(true);
    expect(wrapper.findAll('[data-volume]').map((row) => row.attributes('data-volume'))).toEqual([
      '/rootfs',
    ]);
    expect(wrapper.get('[data-disk="sda"]').text()).toContain('W 1.0 MB/s');
    expect(wrapper.find('[data-test="glances-gpus"]').exists()).toBe(false);
    expect(wrapper.find('[data-interface="eno1"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="glances-chart"]').exists()).toBe(true);
    // Conteneurs dans leur onglet, gardé dans l'URL.
    expect(wrapper.find('[data-test="glances-containers"]').exists()).toBe(false);
    await wrapper.get('[data-test="detail-tab-containers"]').trigger('click');
    await settle();
    expect(wrapper.vm.$route.query.onglet).toBe('containers');
    expect(wrapper.find('[data-test="glances-widgets"]').exists()).toBe(false);

    const section = wrapper.get('[data-test="glances-containers"]');
    expect(section.get('[data-test="glances-containers-count"]').text()).toBe(
      '3 containers · 2 running',
    );
    const order = () =>
      section.findAll('tbody [data-container]').map((row) => row.attributes('data-container'));
    // Processeur décroissant par défaut ; un clic sur Nom trie de A à Z.
    expect(order()).toEqual(['plex', 'sonarr', 'backup']);
    await section.get('[data-test="sort-name"]').trigger('click');
    expect(order()).toEqual(['backup', 'plex', 'sonarr']);
    await section.get('[data-test="sort-name"]').trigger('click');
    expect(order()).toEqual(['sonarr', 'plex', 'backup']);
    await section.get('[data-test="glances-containers-search"] input').setValue('restic');
    expect(order()).toEqual(['backup']);
    expect(section.get('[data-container="backup"]').text()).toContain('Stopped');
  });

  it('processus : lus onglet ouvert, compteurs, tri demandé au serveur, limite', async () => {
    const calls: FakeCall[] = [];
    routes(OVERVIEW, calls);
    const { wrapper } = await mountApp('/glances', bootstrapOf({ user: ADMIN, services }));
    mounted.push(wrapper);
    await settle();
    expect(calls.filter((call) => call.url.includes('/processes'))).toHaveLength(0);

    await wrapper.get('[data-test="detail-tab-processes"]').trigger('click');
    await settle();
    const section = wrapper.get('[data-test="glances-processes"]');
    expect(section.get('[data-test="glances-processes-summary"]').text()).toBe(
      '842 processes · 1 running · 706 sleeping · 3,247 threads',
    );
    expect(
      section.findAll('tbody [data-process]').map((row) => row.attributes('data-process')),
    ).toEqual(['4211', '87']);
    expect(section.get('[data-process="4211"]').text()).toContain('Plex Transcoder -i');
    expect(section.get('[data-process="87"]').text()).toContain('Idle');
    expect(section.get('[data-test="glances-processes-limited"]').text()).toContain(
      'First 100 of 150',
    );
    expect(calls.at(-1)?.url).toContain('sort=cpu&dir=desc&q=');
    await section.get('[data-test="sort-memory"]').trigger('click');
    await settle();
    expect(calls.at(-1)?.url).toContain('sort=memory&dir=desc');
  });

  it('alertes : en cours et historique', async () => {
    routes();
    const { wrapper } = await mountApp(
      '/glances?onglet=alerts',
      bootstrapOf({ user: ADMIN, services }),
    );
    mounted.push(wrapper);
    await settle();
    const active = wrapper.get('[data-test="glances-alerts-active"]');
    expect(active.text()).toContain('Load (5 min)');
    expect(active.text()).toContain('9.84');
    expect(active.text()).toContain('Warning');
    const events = wrapper.get('[data-test="glances-alerts-events"]');
    expect(events.findAll('[data-alert]').map((row) => row.attributes('data-alert'))).toEqual([
      'load.min5',
      'cpu.total',
    ]);
    expect(events.text()).toContain('OK → Critical');
    expect(events.text()).toContain('97.2 %');
    expect(events.text()).toContain('Processes: Plex Transcoder, dockerd');
  });

  it('Glances illisible : motif, sans widgets', async () => {
    routes({ ...OVERVIEW, error: 'version', system: null, containers: [] });
    const { wrapper } = await mountApp('/glances', bootstrapOf({ user: ADMIN, services }));
    mounted.push(wrapper);
    await settle();
    const alert = wrapper.get('[data-test="glances-error"]');
    expect(alert.attributes('data-reason')).toBe('version');
    expect(alert.text()).toContain('Glances 5.0 or later');
    expect(wrapper.find('[data-test="glances-widgets"]').exists()).toBe(false);
  });

  it('réglages enregistrés', async () => {
    const calls: FakeCall[] = [];
    routes(OVERVIEW, calls);
    const { wrapper } = await mountApp('/glances', bootstrapOf({ user: ADMIN, services }));
    mounted.push(wrapper);
    await settle();
    await wrapper.get('[data-test="glances-settings"]').trigger('click');
    await settle();
    const input = document.querySelector<HTMLInputElement>(
      '[data-test="glances-setting-name"] input',
    );
    if (input === null) throw new Error('champ absent');
    input.value = ' NAS ';
    input.dispatchEvent(new Event('input'));
    await settle();
    document.querySelector<HTMLButtonElement>('[data-test="glances-settings-save"]')?.click();
    await settle();
    expect(calls[0]?.body).toEqual({ ...DEFAULT_GLANCES_SETTINGS, name: 'NAS' });
  });
});
