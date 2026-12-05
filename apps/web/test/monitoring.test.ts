// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Monitoring (lot 3) : libellés et teintes des statuts, disponibilité,
// frise ; écran monté (indicateurs, cartes, période, réglages, actualiser),
// lien depuis la carte Services et accès réservé aux admins. Prévision du
// stockage (lot 38) : teinte et estimation d'un volume, section Stockage.

import type {
  MonitoredService,
  MonitoringResponse,
  StorageForecastResponse,
  StorageVolume,
} from '@hubarr/shared';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { setLocale } from '../src/app/plugins/i18n';
import {
  bucketTone,
  forecastText,
  formatUptime,
  statusColor,
  statusKey,
  volumeTone,
} from '../src/features/monitoring/monitoring-api';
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

function service(overrides: Partial<MonitoredService>): MonitoredService {
  return {
    key: 'radarr:films',
    service: 'radarr',
    instance: 'films',
    name: 'Films',
    status: 'up',
    latencyMs: 42,
    checkedAt: '2026-11-29T12:00:00.000Z',
    downSince: null,
    version: '5.14.0.9383',
    update: null,
    uptime: { day: 1, week: 0.9993, month: 0.95 },
    ...overrides,
  };
}

const RESPONSE: MonitoringResponse = {
  settings: { intervalSeconds: 60, downAfterMinutes: 5, githubUpdates: true, storageAlertDays: 30 },
  updatesCheckedAt: '2026-11-29T12:00:00.000Z',
  services: [
    service({ update: { version: '5.15.0.9412', source: 'service', url: null } }),
    service({
      key: 'sabnzbd',
      service: 'sabnzbd',
      instance: null,
      name: 'SABnzbd',
      status: 'down',
      latencyMs: null,
      downSince: '2026-11-29T11:50:00.000Z',
      version: '4.3.2',
      update: {
        version: '4.3.3',
        source: 'github',
        url: 'https://github.com/sabnzbd/sabnzbd/releases/tag/4.3.3',
      },
      uptime: { day: 0.5, week: null, month: null },
    }),
  ],
};

const history = (range: string) => ({
  range,
  start: '2026-11-28T12:30:00.000Z',
  bucketMinutes: 30,
  series: {
    'radarr:films': Array.from({ length: 48 }, (_, i) =>
      i === 47 ? { uptime: null, latencyMs: null } : { uptime: 1, latencyMs: 40 + i },
    ),
    sabnzbd: Array.from({ length: 48 }, (_, i) => ({
      uptime: i < 46 ? 1 : i === 46 ? 0.5 : 0,
      latencyMs: i < 46 ? 30 : null,
    })),
  },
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
    forecast: {
      status: 'filling',
      growthPerDay: 10 * GB,
      fullAt: '2027-01-08T12:00:00.000Z',
      daysLeft: 40,
    },
    history: Array.from({ length: 30 }, (_, i) => (i < 20 ? null : 50 + i / 2)),
    trend: Array.from({ length: 30 }, (_, i) => (i < 20 ? null : 50 + i / 2)),
    ...overrides,
  };
}

const STORAGE: StorageForecastResponse = {
  start: '2026-10-31T00:00:00.000Z',
  days: 30,
  alertDays: 30,
  volumes: [
    volume({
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
    }),
    volume({}),
    volume({
      key: 'arr:/media',
      name: '/media',
      forecast: { status: 'insufficient', growthPerDay: null, fullAt: null, daysLeft: null },
      history: Array<number | null>(30).fill(null),
      trend: Array<number | null>(30).fill(null),
    }),
  ],
};

describe('présentation', () => {
  it('statuts : teinte et libellé', () => {
    expect(statusColor('up')).toBe('success');
    expect(statusColor('very_slow')).toBe('warning');
    expect(statusColor('degraded')).toBe('error');
    expect(statusColor(null)).toBe('neutral');
    expect(statusKey(null)).toBe('monitoring.status.pending');
  });

  it('disponibilité arrondie par défaut, jamais 100 % sans l’être', () => {
    expect(formatUptime(1, 'en')).toBe('100%');
    expect(formatUptime(0.99999, 'en')).toBe('99.99%');
    expect(formatUptime(0.9993, 'en')).toBe('99.93%');
    expect(formatUptime(0.875, 'en')).toBe('87.5%');
    expect(formatUptime(null, 'en')).toBe('—');
  });

  it('stockage : teinte et estimation d’un volume', () => {
    const t = (key: string, values?: Record<string, unknown>) =>
      values === undefined ? key : `${key} ${JSON.stringify(values)}`;
    const date = (value: string) => value.slice(0, 10);
    expect(volumeTone(volume({}), 30)).toBe('primary');
    expect(volumeTone(volume({}), 40)).toBe('error');
    expect(volumeTone(volume({ usedPercent: 91 }), 30)).toBe('warning');
    expect(forecastText(volume({}).forecast, t, date)).toBe(
      'monitoring.storage.filling {"date":"2027-01-08","days":40}',
    );
    expect(
      forecastText({ status: 'stable', growthPerDay: -5, fullAt: null, daysLeft: null }, t, date),
    ).toBe('monitoring.storage.stable');
    expect(
      forecastText(
        { status: 'insufficient', growthPerDay: null, fullAt: null, daysLeft: null },
        t,
        date,
      ),
    ).toBe('monitoring.storage.insufficient');
  });

  it('tranches de la frise', () => {
    expect(bucketTone({ uptime: 1, latencyMs: 10 })).toBe('success');
    expect(bucketTone({ uptime: 0.5, latencyMs: 10 })).toBe('warning');
    expect(bucketTone({ uptime: 0, latencyMs: null })).toBe('error');
    expect(bucketTone({ uptime: null, latencyMs: null })).toBe('neutral');
  });
});

describe('écran', () => {
  function routes(calls: FakeCall[] = []) {
    return fakeFetch({
      'GET /api/health/services': () => ({
        body: { services: {}, instances: { radarr: [], sonarr: [] }, ok: 0, total: 0 },
      }),
      'GET /api/admin/settings': () => ({ body: settingsOf() }),
      'GET /api/monitoring': () => ({ body: RESPONSE }),
      'GET /api/monitoring/history': (call) => {
        calls.push(call);
        return { body: history(new URL(call.url, 'http://x').searchParams.get('range') ?? '') };
      },
      'GET /api/monitoring/storage': () => ({ body: STORAGE }),
      'POST /api/monitoring/refresh': () => ({ body: RESPONSE }),
      'POST /api/monitoring/settings': (call) => {
        calls.push(call);
        return {
          body: { ...RESPONSE, settings: { ...RESPONSE.settings, ...(call.body as object) } },
        };
      },
    });
  }

  it('indicateurs, cartes, frise et changement de période', async () => {
    const calls: FakeCall[] = [];
    routes(calls);
    const { wrapper } = await mountApp('/monitoring', bootstrapOf({ user: ADMIN }));
    mounted.push(wrapper);
    await settle();

    const stats = wrapper.get('[data-test="monitoring-stats"]').text();
    expect(stats).toContain('1/2');
    expect(stats).toContain('75%');
    expect(stats).toContain('42');

    const films = wrapper.get('[data-monitor="radarr:films"]');
    expect(films.get('[data-test="monitor-status"]').text()).toBe('Online');
    expect(films.get('[data-test="monitor-latency"]').text()).toBe('42 ms');
    expect(films.get('[data-test="monitor-version"]').text()).toBe('5.14.0.9383');
    expect(films.get('[data-test="monitor-update"]').text()).toContain('Version 5.15.0.9412');
    expect(films.find('[data-test="monitor-update"] a').exists()).toBe(false);
    expect(films.get('[data-test="monitor-uptime"]').text()).toContain('99.93%');
    const meter = films.get('[role="meter"][aria-label="Uptime over 7 days"]');
    expect(meter.attributes('aria-valuenow')).toBe('99.93');
    expect(meter.attributes('aria-valuetext')).toBe('99.93%');
    expect(films.get('.strip__cells').attributes('aria-label')).toBe(
      'Films uptime over 24 h: 100% uptime, no slice with an outage',
    );
    expect(
      wrapper.get('[data-monitor="sabnzbd"] .strip__cells').attributes('aria-label'),
    ).toContain('2 slices with an outage');
    const cells = films.findAll('.strip__cell');
    expect(cells).toHaveLength(48);
    expect(cells.at(-1)?.attributes('data-tone')).toBe('neutral');

    const sab = wrapper.get('[data-monitor="sabnzbd"]');
    expect(sab.get('[data-test="monitor-status"]').text()).toBe('Unreachable');
    expect(sab.get('[data-test="monitor-down"]').text()).toContain('Ongoing outage');
    expect(sab.get('[data-test="monitor-update"] a').attributes('href')).toBe(
      'https://github.com/sabnzbd/sabnzbd/releases/tag/4.3.3',
    );
    expect(
      sab
        .findAll('.strip__cell')
        .map((cell) => cell.attributes('data-tone'))
        .slice(-2),
    ).toEqual(['warning', 'error']);

    // Latence en courbe d'aire : la dernière tranche (sans sonde) coupe la courbe.
    await films.get('[data-test="monitor-latency-open"]').trigger('click');
    await settle();
    const chart = document.querySelector('[data-test="latency-chart"]');
    expect(chart?.querySelectorAll('.area-chart__line')).toHaveLength(1);
    const svg = chart?.querySelector<SVGElement>('[data-test="area-chart-svg"]');
    svg?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    await settle();
    expect(document.querySelector('[data-test="area-chart-tip-value"]')?.textContent.trim()).toBe(
      'No check',
    );
    svg?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    await settle();
    expect(document.querySelector('[data-test="area-chart-tip-value"]')?.textContent.trim()).toBe(
      '86 ms',
    );
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

    await wrapper.get('[data-test="monitoring-range-7d"]').trigger('click');
    await settle();
    expect(calls.at(-1)?.url).toContain('range=7d');
  });

  it('réglages : section des paramètres, enregistrement des trois valeurs', async () => {
    const calls: FakeCall[] = [];
    routes(calls);
    const { router, wrapper } = await mountApp('/monitoring', bootstrapOf({ user: ADMIN }));
    mounted.push(wrapper);
    await settle();
    await wrapper.get('[data-test="monitoring-settings"]').trigger('click');
    await settle();
    expect(router.currentRoute.value.fullPath).toBe('/admin/settings/automation/monitoring');
    const interval = document.querySelector<HTMLInputElement>(
      '[data-test="monitoring-interval"] input',
    );
    if (interval === null) throw new Error('champ intervalle absent');
    interval.value = '120';
    interval.dispatchEvent(new Event('input'));
    await settle();
    document.querySelector<HTMLButtonElement>('[data-test="monitoring-settings-save"]')?.click();
    await settle();
    expect(calls.find((call) => call.method === 'POST')?.body).toEqual({
      intervalSeconds: 120,
      downAfterMinutes: 5,
      githubUpdates: true,
      storageAlertDays: 30,
    });
  });

  it('section Stockage : un volume par carte, estimation et courbe', async () => {
    routes();
    const { wrapper } = await mountApp('/monitoring', bootstrapOf({ user: ADMIN }));
    mounted.push(wrapper);
    await settle();
    const section = wrapper.get('[data-test="monitoring-storage"]');
    expect(section.findAll('[data-volume]').map((card) => card.attributes('data-volume'))).toEqual([
      'truenas:tank',
      'arr:/data',
      'arr:/media',
    ]);
    const tank = section.get('[data-volume="truenas:tank"]');
    expect(tank.text()).toContain('TrueNAS pool');
    expect(tank.get('[data-test="storage-percent"]').text()).toBe('95%');
    expect(tank.get('[data-test="storage-growth"]').text()).toContain('per day');
    expect(tank.find('[data-test="storage-soon"]').exists()).toBe(true);
    expect(tank.get('[data-test="storage-forecast"]').text()).toContain('in 10 days');
    expect(tank.find('[data-test="storage-chart"]').exists()).toBe(true);
    const data = section.get('[data-volume="arr:/data"]');
    expect(data.find('[data-test="storage-soon"]').exists()).toBe(false);
    const media = section.get('[data-volume="arr:/media"]');
    expect(media.get('[data-test="storage-forecast"]').text()).toBe(
      'Not enough readings yet (24 h minimum)',
    );
    expect(media.get('[data-test="storage-growth"]').text()).toBe('—');
    expect(media.find('[data-test="storage-chart"]').exists()).toBe(false);
  });

  it('réservée aux admins', async () => {
    routes();
    const { router, wrapper } = await mountApp(
      '/monitoring',
      bootstrapOf({ user: { ...ADMIN, role: 'user' } }),
    );
    mounted.push(wrapper);
    await settle();
    expect(router.currentRoute.value.name).not.toBe('monitoring');
  });
});
