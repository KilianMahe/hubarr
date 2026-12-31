// SPDX-License-Identifier: AGPL-3.0-or-later
// Page et widget Carte graphique (Vikunja #308) : calculs, entrée du menu
// (admins, service configuré), écran monté (widgets, mesures absentes sans
// ligne, courbes proposées, choix de la carte, motif d'échec, réglages) et
// carte de l'accueil (tuiles, rails d'une case compacte).

import type { BootstrapServices, GpuCard, GpuHistory, GpuOverview } from '@hubarr/shared';
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query';
import { mount, type VueWrapper } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { h } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildDrawerSections } from '../src/app/drawer';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { createHubarrVuetify } from '../src/app/plugins/vuetify';
import GpuCardWidget from '../src/features/dashboard/cards/GpuCard.vue';
import WidgetSizeProvider from '../src/features/dashboard/WidgetSizeProvider.vue';
import type { WidgetSize } from '../src/features/dashboard/widget-size';
import {
  gpuMemoryPercent,
  gpuMetrics,
  gpuTemperatureTone,
  gpuVideoMeasures,
} from '../src/features/gpu/gpu-api';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, settle, type FakeCall } from './helpers';

const vuetify = createHubarrVuetify();
const mounted: VueWrapper[] = [];
beforeAll(async () => {
  await setLocale('en');
});
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

const GIB = 1024 ** 3;
const NVIDIA: GpuCard = {
  id: '0000:09:00.0',
  vendor: 'nvidia',
  name: 'GTX 1050 Ti',
  driver: '550.127.05',
  utilization: 38,
  encoder: 24,
  decoder: 11,
  video: null,
  memoryUsed: 1 * GIB,
  memoryTotal: 4 * GIB,
  temperature: 57,
  power: null,
  powerLimit: 75,
  fanPercent: 45,
  fanRpm: null,
  clockCore: 1721,
  clockMemory: 3504,
};
const INTEL: GpuCard = {
  ...NVIDIA,
  id: '0000:00:02.0',
  vendor: 'intel',
  name: 'UHD 630',
  driver: null,
  utilization: 60,
  encoder: null,
  decoder: null,
  video: 30,
  memoryUsed: null,
  memoryTotal: null,
  temperature: null,
  power: 6,
  powerLimit: null,
  fanPercent: null,
  clockCore: null,
  clockMemory: null,
};
const overviewOf = (gpus: GpuCard[], error: GpuOverview['error'] = null): GpuOverview => ({
  error,
  gpus,
  settings: { temperature: 85, minutes: 10 },
});
const curve = (value: number | null) => Array.from({ length: 96 }, () => value);
const HISTORY: GpuHistory = {
  range: '24h',
  start: '2026-12-30T12:15:00.000Z',
  bucketMinutes: 15,
  utilization: curve(38),
  encoder: curve(24),
  decoder: curve(11),
  video: curve(null),
  memoryUsed: curve(GIB),
  temperature: curve(57),
  power: curve(null),
};

describe('calculs', () => {
  it('mémoire, vidéo, température', () => {
    expect(gpuMemoryPercent(NVIDIA)).toBe(25);
    expect(gpuMemoryPercent(INTEL)).toBeNull();
    expect(gpuMemoryPercent({ memoryUsed: 1, memoryTotal: 0 })).toBeNull();
    expect(gpuVideoMeasures(NVIDIA).map(({ key }) => key)).toEqual(['encoder', 'decoder']);
    expect(gpuVideoMeasures(INTEL)).toEqual([{ key: 'video', value: 30 }]);
    expect(gpuTemperatureTone(null, 85)).toBe('neutral');
    expect(gpuTemperatureTone(57, 85)).toBe('success');
    expect(gpuTemperatureTone(90, 85)).toBe('error');
  });

  it('courbes proposées : mesures du moment ou de la période', () => {
    expect(gpuMetrics(NVIDIA, undefined)).toEqual([
      'utilization',
      'video',
      'memory',
      'temperature',
    ]);
    expect(gpuMetrics(INTEL, undefined)).toEqual(['utilization', 'video', 'power']);
    expect(gpuMetrics(NVIDIA, { ...HISTORY, power: curve(40) })).toContain('power');
  });
});

const services: BootstrapServices = {
  states: { gpu: { configured: true, disabled: false } },
  instances: { radarr: [], sonarr: [] },
  sidebar: {},
};

describe('menu', () => {
  it('entrée réservée aux admins, service configuré', () => {
    const keys = (value: BootstrapServices, admin: boolean) =>
      buildDrawerSections(value, { admin }).flatMap((section) =>
        section.items.map((item) => item.key),
      );
    expect(keys(services, true)).toContain('gpu');
    expect(keys(services, false)).not.toContain('gpu');
    expect(keys({ ...services, states: {} }, true)).not.toContain('gpu');
  });
});

describe('écran', () => {
  async function open(overview: GpuOverview, calls: FakeCall[] = []) {
    fakeFetch({
      'GET /api/health/services': () => ({
        body: { services: {}, instances: { radarr: [], sonarr: [] }, ok: 0, total: 0 },
      }),
      'GET /api/gpu': () => ({ body: overview }),
      'GET /api/gpu/history': (call) => {
        calls.push(call);
        return { body: HISTORY };
      },
      'POST /api/gpu/settings': (call) => {
        calls.push(call);
        return { body: call.body };
      },
    });
    const { wrapper } = await mountApp('/gpu', bootstrapOf({ user: ADMIN, services }));
    mounted.push(wrapper);
    await settle();
    return wrapper;
  }

  it('mesures de la carte, sans ligne pour une mesure absente', async () => {
    const wrapper = await open(overviewOf([NVIDIA]));
    const section = wrapper.get(`[data-gpu="${NVIDIA.id}"]`);
    expect(section.text()).toContain('550.127.05');
    expect(section.get('[data-test="gpu-usage"] [role="meter"]').attributes('aria-valuenow')).toBe(
      '38',
    );
    expect(section.get('[data-fact="encoder"]').text()).toContain('24 %');
    expect(section.get('[data-fact="free"]').text()).toContain('3.0 GB');
    expect(section.get('[data-fact="temperature"]').text()).toContain('57 °C');
    expect(section.get('[data-fact="clock-core"]').text()).toContain('1,721 MHz');
    expect(section.find('[data-fact="power"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="gpu-history-card"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="gpu-metric-power"]').exists()).toBe(false);
    await wrapper.get('[data-test="gpu-metric-memory"]').trigger('click');
    await settle();
    expect(wrapper.find('[data-test="gpu-chart"]').exists()).toBe(true);
  });

  it('plusieurs cartes : une section chacune, courbe de la première, liste de choix', async () => {
    const calls: FakeCall[] = [];
    const wrapper = await open(overviewOf([NVIDIA, INTEL]), calls);
    expect(wrapper.findAll('[data-gpu]')).toHaveLength(2);
    const intel = wrapper.get(`[data-gpu="${INTEL.id}"]`);
    expect(intel.find('[data-test="gpu-memory"]').exists()).toBe(false);
    expect(intel.get('[data-fact="power"]').text()).toContain('6 W');
    expect(calls.at(-1)?.url).toContain(encodeURIComponent(NVIDIA.id));
    const select = wrapper.getComponent('[data-test="gpu-history-card"]') as VueWrapper;
    select.vm.$emit('update:modelValue', INTEL.id);
    await settle();
    expect(calls.at(-1)?.url).toContain(encodeURIComponent(INTEL.id));
  });

  it('motif d’échec et aucune carte', async () => {
    const failed = await open(overviewOf([], 'auth'));
    expect(failed.get('[data-test="gpu-error"]').attributes('data-reason')).toBe('auth');
    const empty = await open(overviewOf([]));
    expect(empty.find('[data-test="gpu-empty"]').exists()).toBe(true);
  });

  it('réglages de l’alerte enregistrés', async () => {
    const calls: FakeCall[] = [];
    const wrapper = await open(overviewOf([NVIDIA]), calls);
    await wrapper.get('[data-test="gpu-settings"]').trigger('click');
    await settle();
    const input = document.querySelector<HTMLInputElement>(
      '[data-test="gpu-setting-temperature"] input',
    );
    if (!input) throw new Error('champ absent');
    input.value = '75';
    input.dispatchEvent(new Event('input'));
    await settle();
    document.querySelector<HTMLFormElement>('#gpu-settings')?.requestSubmit();
    await settle();
    expect(calls.at(-1)?.url).toContain('/api/gpu');
    expect(calls.find((call) => call.url.endsWith('/settings'))?.body).toEqual({
      temperature: 75,
      minutes: 10,
    });
  });
});

describe('widget de l’accueil', () => {
  async function mountWidget(size: WidgetSize, overview: GpuOverview): Promise<VueWrapper> {
    fakeFetch({ 'GET /api/gpu': () => ({ body: overview }) });
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: { render: () => null } },
        { path: '/gpu', name: 'gpu', component: { render: () => null } },
      ],
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = mount(
      { render: () => h(WidgetSizeProvider, { size }, () => h(GpuCardWidget)) },
      {
        global: {
          plugins: [i18n, vuetify.plugin, router, createPinia(), [VueQueryPlugin, { queryClient }]],
        },
      },
    );
    mounted.push(wrapper);
    await settle();
    return wrapper;
  }
  const TALL: WidgetSize = { w: 6, h: 2, m: 'l', mobile: false };
  const ONE_ROW: WidgetSize = { w: 6, h: 1, m: 'l', mobile: false };

  it('une tuile par carte, température au-delà du seuil en rouge', async () => {
    const wrapper = await mountWidget(TALL, overviewOf([{ ...NVIDIA, temperature: 90 }, INTEL]));
    const tiles = wrapper.findAll('[data-test="gpu-tile"]');
    expect(tiles).toHaveLength(2);
    expect(tiles[0]?.get('[data-fact="temperature"] dd').classes()).toContain('text-error');
    expect(tiles[1]?.find('[data-fact="temperature"]').exists()).toBe(false);
    expect(tiles[1]?.get('[data-fact="video"]').text()).toContain('30 %');
  });

  it('case compacte : rails de la carte la plus occupée', async () => {
    const one = await mountWidget(ONE_ROW, overviewOf([NVIDIA]));
    expect(one.find('[data-test="gpu-tile"]').exists()).toBe(false);
    expect(one.get('[data-test="gpu-rail-usage"]').text()).toContain('38');
    expect(one.get('[data-test="gpu-rail-memory"]').text()).toContain('25');
    expect(one.get('[data-test="gpu-rail-temperature"]').text()).toContain('57 °C');
    const two = await mountWidget(ONE_ROW, overviewOf([NVIDIA, INTEL]));
    expect(two.get('[data-test="gpu-rail-usage"]').text()).toContain('60');
    expect(two.find('[data-test="gpu-rail-temperature"]').exists()).toBe(false);
  });

  it('messages : injoignable, aucune carte', async () => {
    expect((await mountWidget(TALL, overviewOf([], 'network'))).text()).toContain(
      'Graphics card measures unavailable.',
    );
    expect((await mountWidget(TALL, overviewOf([]))).find('.dash-card__empty').exists()).toBe(true);
  });
});
