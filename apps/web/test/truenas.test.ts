// SPDX-License-Identifier: AGPL-3.0-or-later
// Page TrueNAS (lot 5) : teintes et durées ; écran monté (jauges `meter`,
// pools et disques, scrub, alertes, courbe de la période, avertissement
// d'URL en clair, erreur de connexion, seuils) ; entrée « Infrastructure »
// du menu ; erreurs ZFS d'un disque effacées et réglages de l'API (#456).

import type { BootstrapServices, TrueNasOverview } from '@hubarr/shared';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildDrawerSections } from '../src/app/drawer';
import { setLocale } from '../src/app/plugins/i18n';
import { useNotifyStore } from '../src/app/stores/notify';
import {
  alertTone,
  diskTemperatureTone,
  diskTone,
  fullestPool,
  meterTone,
  poolTone,
  uptimeParts,
} from '../src/features/truenas/truenas-api';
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
const services: BootstrapServices = {
  states: { truenas: { configured: true, disabled: false } },
  instances: { radarr: [], sonarr: [] },
  sidebar: {},
};

const OVERVIEW: TrueNasOverview = {
  transport: 'legacy',
  insecure: true,
  error: null,
  system: {
    hostname: 'nas',
    version: '24.10.2',
    uptimeSeconds: 90_060,
    model: 'AMD Ryzen 5 3600',
    cores: 4,
    physicalCores: 2,
  },
  cpu: { usage: 92.4, temperature: 51, threads: [51, 20, 51, 3], temperatures: [40, 51] },
  memory: {
    total: 16 * GIB,
    used: 8 * GIB,
    free: 4 * GIB,
    zfsCache: 8 * GIB,
    services: 4 * GIB,
  },
  interfaces: [
    {
      name: 'enp5s0',
      hidden: false,
      address: '192.168.1.22',
      linkUp: true,
      inRate: 41_000,
      outRate: 58_500,
      history: [
        { at: '2026-11-30T12:00:00.000Z', in: 1000, out: 2000 },
        { at: '2026-11-30T12:00:30.000Z', in: 3000, out: 1000 },
      ],
    },
    {
      name: 'enp6s0',
      hidden: true,
      address: null,
      linkUp: false,
      inRate: 0,
      outRate: 0,
      history: [],
    },
  ],
  pools: [
    {
      name: 'tank',
      status: 'DEGRADED',
      healthy: false,
      size: 1000,
      allocated: 600,
      free: 400,
      scan: { function: 'RESILVER', percentage: 40 },
      lastScrub: { at: '2026-11-29T10:29:19.000Z', durationSeconds: 37_758 },
      topology: { dataVdevs: 2, vdevType: 'RAIDZ1', width: 3, caches: 1, logs: 0, spares: 0 },
      disks: [
        { name: 'sda', status: 'ONLINE', errors: 0 },
        { name: 'sdb', status: 'FAULTED', errors: 3 },
      ],
    },
  ],
  disks: [
    {
      name: 'sda',
      model: 'WDC WD80EFZZ',
      serial: 'WD-1',
      size: 8e12,
      type: 'HDD',
      rotationRate: 5400,
      pool: 'tank',
      temperature: 52,
      status: 'ONLINE',
      errors: 0,
    },
    {
      name: 'sdb',
      model: null,
      serial: null,
      size: null,
      type: 'SSD',
      rotationRate: null,
      pool: 'tank',
      temperature: null,
      status: 'FAULTED',
      errors: 3,
    },
  ],
  alerts: [
    { id: 'a', level: 'CRITICAL', message: 'Pool tank dégradé', at: null, dismissable: true },
    { id: 'k', level: 'WARNING', message: 'Sans uuid', at: null, dismissable: false },
  ],
  settings: { cpuPercent: 90, memoryPercent: 90, minutes: 10, hiddenInterfaces: ['enp6s0'] },
  clearErrors: 'off',
};

const HISTORY = {
  range: '24h',
  start: '2026-11-29T12:15:00.000Z',
  bucketMinutes: 15,
  cpu: Array.from({ length: 96 }, (_, i) => (i > 90 ? 20 + i - 90 : null)),
  // Mesure ancienne (sans ventilation) : services seuls, cache ZFS vide.
  memoryZfsCache: Array.from({ length: 96 }, (_, i) => (i > 92 ? 8 * 1024 ** 3 : null)),
  memoryServices: Array.from({ length: 96 }, (_, i) => (i > 91 ? 12 * 1024 ** 3 : null)),
  memoryUsed: Array.from({ length: 96 }, (_, i) =>
    i > 92 ? 20 * 1024 ** 3 : i > 91 ? 12 * 1024 ** 3 : null,
  ),
  temperature: Array.from({ length: 96 }, () => null),
  netIn: Array.from({ length: 96 }, (_, i) => (i > 93 ? 1000 * i : null)),
  netOut: Array.from({ length: 96 }, (_, i) => (i > 93 ? 500 * i : null)),
  diskRead: Array.from({ length: 96 }, (_, i) => (i > 93 ? 2_000_000 : null)),
  diskWrite: Array.from({ length: 96 }, (_, i) => (i > 93 ? 1_000_000 : null)),
};

describe('présentation', () => {
  it('teintes des pools, disques, alertes et jauges ; durée de fonctionnement', () => {
    expect(diskTemperatureTone({ temperature: 50, type: 'HDD' })).toBe('warning');
    expect(diskTemperatureTone({ temperature: 50, type: 'SSD' })).toBe('success');
    expect(diskTemperatureTone({ temperature: null, type: null })).toBe('neutral');
    expect(poolTone({ healthy: true, status: 'ONLINE' })).toBe('success');
    expect(poolTone({ healthy: false, status: 'DEGRADED' })).toBe('warning');
    expect(poolTone({ healthy: false, status: 'FAULTED' })).toBe('error');
    expect(diskTone('ONLINE', 2)).toBe('warning');
    expect(diskTone('FAULTED', 0)).toBe('error');
    expect(alertTone('NOTICE')).toBe('info');
    expect(alertTone('EMERGENCY')).toBe('error');
    expect(meterTone(85)).toBe('warning');
    expect(meterTone(null)).toBe('neutral');
    expect(uptimeParts(90_060)).toEqual({ days: 1, hours: 1, minutes: 1 });
  });

  it('pool le plus rempli : part la plus haute, pools sans taille ignorés', () => {
    const pools = [
      { name: 'tank', size: 100, allocated: 60 },
      { name: 'fast', size: 10, allocated: 9 },
      { name: 'new', size: null, allocated: null },
    ];
    expect(fullestPool(pools)).toEqual({ pool: pools[1], percent: 90 });
    expect(fullestPool([{ size: 0, allocated: 0 }])).toBeNull();
    expect(fullestPool([])).toBeNull();
  });

  it('menu : section Infrastructure quand TrueNAS est configuré', () => {
    const sections = buildDrawerSections(services);
    expect(sections.at(-1)).toMatchObject({
      titleKey: 'sidebar.section.infrastructure',
      items: [{ key: 'truenas', labelKey: 'sidebar.nav.truenas' }],
    });
  });
});

describe('écran', () => {
  function routes(overview: TrueNasOverview, calls: FakeCall[] = []) {
    return fakeFetch({
      'GET /api/health/services': () => ({
        body: { services: {}, instances: { radarr: [], sonarr: [] }, ok: 0, total: 0 },
      }),
      'GET /api/truenas': () => ({ body: overview }),
      'GET /api/truenas/history': () => ({ body: HISTORY }),
      'POST /api/truenas/settings': (call) => {
        calls.push(call);
        return { body: { ...overview.settings, ...(call.body as object) } };
      },
    });
  }

  it('jauges, pools, alertes, courbe et avertissement', async () => {
    routes(OVERVIEW);
    const { wrapper } = await mountApp('/truenas', bootstrapOf({ user: ADMIN, services }));
    mounted.push(wrapper);
    await settle();
    // En-tête : nom, version, durée de fonctionnement, API historique.
    expect(wrapper.get('[data-test="page-header"]').text()).toContain(
      'nas · 24.10.2 · up for 1 d 1 h 1 min · Legacy API (24.10)',
    );
    expect(wrapper.find('[data-test="truenas-insecure"]').exists()).toBe(true);

    // Processeur : moyenne, cœurs et threads, pic d'utilisation, cœur le plus chaud.
    const cpu = wrapper.get('[data-test="truenas-cpu"]');
    expect(cpu.text()).toContain('AMD Ryzen 5 3600');
    expect(cpu.get('[role="meter"]').attributes('aria-valuenow')).toBe('92');
    expect(cpu.get('[data-test="cpu-highest"]').text()).toBe('51% (2 threads)');
    expect(cpu.get('[data-test="cpu-hottest"]').text()).toBe('51 °C (1 core)');
    expect(cpu.get('[data-test="cpu-bars"]').attributes('aria-label')).toContain('2: 20%, 51 °C');

    // Mémoire : total et répartition.
    const memory = wrapper.get('[data-test="truenas-memory"]');
    expect(memory.findAll('[data-segment]').map((row) => row.attributes('data-segment'))).toEqual([
      'free',
      'zfs',
      'services',
    ]);
    expect(memory.get('[role="img"]').attributes('aria-label')).toContain('ZFS cache');

    // Réseau : adresse, lien, débits, courbe entrant / sortant.
    const iface = wrapper.get('[data-interface="enp5s0"]');
    expect(iface.get('[data-test="interface-address"]').text()).toBe('192.168.1.22');
    expect(iface.text()).toContain('Link up');
    expect(iface.findAll('.area-chart__line')).toHaveLength(2);

    // Interface masquée : pas de widget.
    expect(wrapper.find('[data-interface="enp6s0"]').exists()).toBe(false);

    // Pool : topologie, dernier scrub et sa durée, synthèse du stockage.
    const pool = wrapper.get('[data-pool="tank"]');
    expect(pool.get('[data-test="pool-status"]').text()).toBe('Degraded');
    expect(pool.get('[data-test="pool-topology"]').text()).toBe('2 × RAIDZ1 · 3 disks per vdev');
    expect(pool.text()).toContain('10 h 29 min');
    expect(pool.get('[data-test="pool-scan"]').text()).toContain('Resilver in progress: 40%');
    expect(pool.get('[data-test="pool-storage"]').text()).toContain('1 of 2');

    // Détail des disques (tableau sur grand écran).
    const sda = wrapper.get('[data-test="truenas-disks"] [data-disk="sda"]');
    expect(sda.text()).toContain('HDD · 5400 rpm');
    expect(sda.text()).toContain('WD-1');
    expect(sda.get('[data-test="disk-temperature"]').text()).toBe('52 °C');
    expect(wrapper.get('[data-disk="sdb"]').text()).toContain('3 errors');

    expect(wrapper.get('[data-alert="a"]').text()).toContain('Critical');
    expect(wrapper.findAll('[data-test="truenas-chart"] .area-chart__line')).toHaveLength(1);
    // Historique réseau : entrant en aire, sortant en trait.
    await wrapper.get('[data-test="truenas-metric-network"]').trigger('click');
    await settle();
    expect(wrapper.findAll('[data-test="truenas-chart"] .area-chart__line')).toHaveLength(2);
    expect(wrapper.get('[data-test="truenas-chart"]').text()).toContain('Out');
    // Historique des disques : lecture en aire, écriture en trait.
    await wrapper.get('[data-test="truenas-metric-disks"]').trigger('click');
    await settle();
    expect(wrapper.findAll('[data-test="truenas-chart"] .area-chart__line')).toHaveLength(2);
    expect(
      wrapper
        .findAll('[data-test="truenas-chart"] .area-chart__legend > span')
        .map((key) => key.text()),
    ).toEqual(['Read', 'Write']);
    // Historique mémoire : cache ZFS en aire, services en trait, total en pointillé.
    await wrapper.get('[data-test="truenas-metric-memory"]').trigger('click');
    await settle();
    expect(wrapper.findAll('[data-test="truenas-chart"] .area-chart__line')).toHaveLength(3);
    expect(
      wrapper
        .findAll('[data-test="truenas-chart"] .area-chart__legend > span')
        .map((key) => key.text()),
    ).toEqual(['ZFS cache', 'Services', 'Total used']);
    // Échelle en taille mémoire, graduée en Go ronds.
    expect(
      wrapper.findAll('[data-test="truenas-chart"] .area-chart__tick').map((tick) => tick.text()),
    ).toEqual(['0 B', '5.0 GB', '10.0 GB', '15.0 GB', '20.0 GB']);
    // Infobulle de la dernière tranche : nom et valeur séparés par une espace.
    await wrapper
      .get('[data-test="truenas-chart"] [data-test="area-chart-svg"]')
      .trigger('keydown', { key: 'ArrowLeft' });
    await settle();
    expect(
      ['value', 'secondary', 'tertiary'].map((key) =>
        document.querySelector(`[data-test="area-chart-tip-${key}"]`)?.textContent.trim(),
      ),
    ).toEqual(['ZFS cache 8.0 GB', 'Services 12.0 GB', 'Total used 20.0 GB']);
  });

  it('connexion impossible : message selon le motif, sans jauges', async () => {
    routes({
      ...OVERVIEW,
      error: 'auth',
      system: null,
      pools: [],
      disks: [],
      interfaces: [],
      alerts: [],
      insecure: false,
    });
    const { wrapper } = await mountApp('/truenas', bootstrapOf({ user: ADMIN, services }));
    mounted.push(wrapper);
    await settle();
    expect(wrapper.get('[data-test="truenas-error"]').text()).toContain('API key refused');
    expect(wrapper.find('[data-test="truenas-widgets"]').exists()).toBe(false);
  });

  it('seuils enregistrés par un admin', async () => {
    const calls: FakeCall[] = [];
    routes(OVERVIEW, calls);
    const { wrapper } = await mountApp('/truenas', bootstrapOf({ user: ADMIN, services }));
    mounted.push(wrapper);
    await settle();
    await wrapper.get('[data-test="truenas-settings"]').trigger('click');
    await settle();
    const input = document.querySelector<HTMLInputElement>(
      '[data-test="truenas-cpu-threshold"] input',
    );
    if (input === null) throw new Error('champ absent');
    input.value = '80';
    input.dispatchEvent(new Event('input'));
    await settle();
    document.querySelector<HTMLButtonElement>('[data-test="truenas-settings-save"]')?.click();
    await settle();
    expect(calls[0]?.body).toEqual({
      cpuPercent: 80,
      memoryPercent: 90,
      minutes: 10,
      hiddenInterfaces: ['enp6s0'],
    });
  });
});

describe('interfaces masquées', () => {
  it('« Masquer » sur le widget, réaffichage dans les réglages', async () => {
    const calls: FakeCall[] = [];
    fakeFetch({
      'GET /api/health/services': () => ({
        body: { services: {}, instances: { radarr: [], sonarr: [] }, ok: 0, total: 0 },
      }),
      'GET /api/truenas': () => ({ body: OVERVIEW }),
      'GET /api/truenas/history': () => ({ body: HISTORY }),
      'POST /api/truenas/settings': (call) => {
        calls.push(call);
        return { body: { ...OVERVIEW.settings, ...(call.body as object) } };
      },
    });
    const { wrapper } = await mountApp('/truenas', bootstrapOf({ user: ADMIN, services }));
    mounted.push(wrapper);
    await settle();
    await wrapper.get('[data-interface="enp5s0"] [data-test="interface-hide"]').trigger('click');
    await settle();
    expect(calls[0]?.body).toEqual({ hiddenInterfaces: ['enp6s0', 'enp5s0'] });
    // Toast seulement : rien dans le centre de notifications.
    expect(useNotifyStore().history).toEqual([]);

    await wrapper.get('[data-test="truenas-settings"]').trigger('click');
    await settle();
    const hidden = document.querySelector<HTMLInputElement>(
      '[data-interface-toggle="enp6s0"] input',
    );
    expect(hidden?.checked).toBe(false);
    hidden?.click();
    await settle();
    document.querySelector<HTMLButtonElement>('[data-test="truenas-settings-save"]')?.click();
    await settle();
    expect(calls[1]?.body).toMatchObject({ hiddenInterfaces: [] });
  });
});

describe('alertes ignorées (#409)', () => {
  function routes(calls: FakeCall[]) {
    return fakeFetch({
      'GET /api/health/services': () => ({
        body: { services: {}, instances: { radarr: [], sonarr: [] }, ok: 0, total: 0 },
      }),
      'GET /api/truenas': () => ({ body: OVERVIEW }),
      'GET /api/truenas/history': () => ({ body: HISTORY }),
      'POST /api/truenas/alerts/a/dismiss': (call) => {
        calls.push(call);
        return { body: { ok: true } };
      },
      'POST /api/truenas/alerts/a/restore': (call) => {
        calls.push(call);
        return { body: { ok: true } };
      },
    });
  }

  it('admin : « Ignorer » sur une alerte ignorable, « Annuler » la rétablit', async () => {
    const calls: FakeCall[] = [];
    routes(calls);
    const { wrapper } = await mountApp('/truenas', bootstrapOf({ user: ADMIN, services }));
    mounted.push(wrapper);
    await settle();
    // Alerte sans `uuid` : pas de bouton.
    expect(wrapper.find('[data-alert="k"] [data-test="truenas-alert-dismiss"]').exists()).toBe(
      false,
    );
    await wrapper.get('[data-alert="a"] [data-test="truenas-alert-dismiss"]').trigger('click');
    await settle();
    expect(calls.map((call) => call.url)).toEqual(['/api/truenas/alerts/a/dismiss']);
    const notify = useNotifyStore();
    const toast = notify.queue.at(-1);
    expect(toast).toMatchObject({
      key: 'truenas.alert_action.dismissed',
      action: { key: 'truenas.alert_action.undo' },
    });
    notify.act(toast?.id ?? 0);
    await settle();
    expect(calls.map((call) => call.url)).toEqual([
      '/api/truenas/alerts/a/dismiss',
      '/api/truenas/alerts/a/restore',
    ]);
    expect(notify.queue.at(-1)?.key).toBe('truenas.alert_action.restored');
    expect(notify.history).toEqual([]);
  });

  it('compte sans droit d’administration : pas de bouton', async () => {
    routes([]);
    const { wrapper } = await mountApp(
      '/truenas',
      bootstrapOf({
        user: { ...ADMIN, role: 'user', permissions: { truenas: 'write' } },
        services,
      }),
    );
    mounted.push(wrapper);
    await settle();
    expect(wrapper.find('[data-alert="a"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="truenas-alert-dismiss"]').exists()).toBe(false);
  });
});

describe('effacement des erreurs des disques (#456)', () => {
  function routes(clearErrors: TrueNasOverview['clearErrors'], calls: FakeCall[]) {
    return fakeFetch({
      'GET /api/health/services': () => ({
        body: { services: {}, instances: { radarr: [], sonarr: [] }, ok: 0, total: 0 },
      }),
      'GET /api/truenas': () => ({ body: { ...OVERVIEW, clearErrors } }),
      'GET /api/truenas/history': () => ({ body: HISTORY }),
      'GET /api/truenas/clear-api': () => ({ body: { url: '', hasToken: false } }),
      'POST /api/truenas/settings': (call) => {
        calls.push(call);
        return { body: OVERVIEW.settings };
      },
      'POST /api/truenas/clear-api/test': (call) => {
        calls.push(call);
        return { body: { ok: true, category: 'ok' } };
      },
      'POST /api/truenas/clear-api': (call) => {
        calls.push(call);
        return { body: { url: 'http://nas:8000', hasToken: true } };
      },
      'POST /api/truenas/disks/sdb/clear': (call) => {
        calls.push(call);
        return { body: { ok: true } };
      },
    });
  }
  const type = async (selector: string, value: string) => {
    const input = document.querySelector<HTMLInputElement>(`${selector} input`);
    if (input === null) throw new Error(`champ absent : ${selector}`);
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await settle();
  };

  it('sans la variable d’environnement : ni réglages ni bouton', async () => {
    routes('off', []);
    const { wrapper } = await mountApp('/truenas', bootstrapOf({ user: ADMIN, services }));
    mounted.push(wrapper);
    await settle();
    expect(wrapper.find('[data-test="truenas-disk-clear"]').exists()).toBe(false);
    await wrapper.get('[data-test="truenas-settings"]').trigger('click');
    await settle();
    expect(document.querySelector('[data-test="truenas-cpu-threshold"]')).not.toBeNull();
    expect(document.querySelector('[data-test="truenas-clear-api"]')).toBeNull();
  });

  it('non configurée : adresse et token renseignés, testés puis enregistrés', async () => {
    const calls: FakeCall[] = [];
    routes('unconfigured', calls);
    const { wrapper } = await mountApp('/truenas', bootstrapOf({ user: ADMIN, services }));
    mounted.push(wrapper);
    await settle();
    expect(wrapper.find('[data-test="truenas-disk-clear"]').exists()).toBe(false);
    await wrapper.get('[data-test="truenas-settings"]').trigger('click');
    await settle();
    expect(document.querySelector('[data-test="truenas-clear-api"]')).not.toBeNull();
    await type('[data-test="truenas-clear-url"]', 'http://nas:8000');
    await type('[data-test="truenas-clear-token"]', 'secret');
    document.querySelector<HTMLButtonElement>('[data-test="truenas-clear-test"]')?.click();
    await settle();
    expect(calls.at(-1)).toMatchObject({
      url: '/api/truenas/clear-api/test',
      body: { url: 'http://nas:8000', token: 'secret' },
    });
    expect(
      document.querySelector('[data-test="truenas-clear-test-result"]')?.textContent,
    ).toContain('Connection successful');
    document.querySelector<HTMLButtonElement>('[data-test="truenas-settings-save"]')?.click();
    await settle();
    expect(calls.map((call) => call.url)).toEqual([
      '/api/truenas/clear-api/test',
      '/api/truenas/settings',
      '/api/truenas/clear-api',
    ]);
    expect(calls.at(-1)?.body).toEqual({ url: 'http://nas:8000', token: 'secret' });
  });

  it('prête : bouton sur le disque en erreur, confirmation, puis effacement', async () => {
    const calls: FakeCall[] = [];
    routes('ready', calls);
    const { wrapper } = await mountApp('/truenas', bootstrapOf({ user: ADMIN, services }));
    mounted.push(wrapper);
    await settle();
    expect(wrapper.find('[data-disk="sda"] [data-test="truenas-disk-clear"]').exists()).toBe(false);
    await wrapper.get('[data-disk="sdb"] [data-test="truenas-disk-clear"]').trigger('click');
    await settle();
    // Rien avant la confirmation.
    expect(calls).toEqual([]);
    expect(document.body.textContent).toContain('Reset the error counters of sdb');
    document.querySelector<HTMLButtonElement>('[data-test="confirm"]')?.click();
    await settle();
    expect(calls.map((call) => call.url)).toEqual(['/api/truenas/disks/sdb/clear']);
    expect(useNotifyStore().queue.at(-1)).toMatchObject({ key: 'truenas.clear.done' });
  });

  it('compte sans droit d’administration : pas de bouton', async () => {
    routes('ready', []);
    const { wrapper } = await mountApp(
      '/truenas',
      bootstrapOf({
        user: { ...ADMIN, role: 'user', permissions: { truenas: 'write' } },
        services,
      }),
    );
    mounted.push(wrapper);
    await settle();
    expect(wrapper.find('[data-disk="sdb"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="truenas-disk-clear"]').exists()).toBe(false);
  });
});
