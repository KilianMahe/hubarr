<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Page Hôte (ticket #397, admins) : machine qui héberge Hubarr, lue depuis le
// conteneur sans configuration. En-tête (nom, noyau, durée de
// fonctionnement), avertissement si seul le réseau du conteneur est visible,
// widgets (processeur et charge, mémoire et swap, Hubarr lui-même, volumes,
// températures, une interface réseau chacun, composants de la page TrueNAS),
// courbe de la période (mesures du monitoring) ; réglages des seuils.
import { HOST_RANGES, type HostHistory, type HostRange } from '@hubarr/shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { apiErrorText } from '../../app/api/error-text';
import { useFormat } from '../../app/format';
import { useNotifyStore } from '../../app/stores/notify';
import AreaChart from '../../components/AreaChart.vue';
import EmptyState from '../../components/EmptyState.vue';
import PageHeader from '../../components/ds/PageHeader.vue';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import { msTune } from '../../components/symbols';
import CpuWidget from '../truenas/CpuWidget.vue';
import NetworkWidget from '../truenas/NetworkWidget.vue';
import { uptimeParts } from '../truenas/truenas-api';
import '../truenas/widgets.css';
import HostHubarrWidget from './HostHubarrWidget.vue';
import HostMemoryWidget from './HostMemoryWidget.vue';
import HostSensorsWidget from './HostSensorsWidget.vue';
import HostSettingsDialog from './HostSettingsDialog.vue';
import HostVolumesWidget from './HostVolumesWidget.vue';
import { useHostHistory, useHostOverview, useHostSettingsSave } from './host-api';

// La charge n'a pas de courbe (quatre mesures, comme TrueNAS : le sélecteur tient sur mobile).
const METRICS = ['cpu', 'memory', 'temperature', 'network'] as const;
type Metric = (typeof METRICS)[number];

const GIB = 1024 ** 3;

const { t, n } = useI18n();
const { smAndDown } = useDisplay();
const format = useFormat();
const notify = useNotifyStore();

const overview = useHostOverview();
const range = ref<HostRange>('24h');
const metric = ref<Metric>('cpu');
const history = useHostHistory(range);
const settingsOpen = ref(false);
const saveSettings = useHostSettingsSave();

const data = computed(() => overview.data.value);
const shownInterfaces = computed(() => data.value?.interfaces.filter((item) => !item.hidden) ?? []);
/** Masque une interface (réglage global) ; les réglages la réaffichent. */
async function hideInterface(name: string): Promise<void> {
  const current = data.value?.settings.hiddenInterfaces ?? [];
  try {
    await saveSettings.mutateAsync({ hiddenInterfaces: [...new Set([...current, name])] });
    notify.success('truenas.network.hidden', { name }, { history: false });
  } catch (error) {
    notify.error('common.labels.text', { text: apiErrorText(error, t, 'error.generic.message') });
  }
}
const subtitle = computed(() => {
  const system = data.value?.system;
  if (!system) return null;
  const uptime = uptimeParts(system.uptimeSeconds);
  return [
    system.hostname,
    system.kernel === null ? null : t('host.kernel', { version: system.kernel }),
    uptime === null ? null : t('truenas.uptime', uptime),
  ]
    .filter(Boolean)
    .join(' · ');
});
const load = computed(() => data.value?.cpu.load ?? null);
const loadText = (value: number) => n(value, { maximumFractionDigits: 2 });

const rangeOptions = computed(() =>
  HOST_RANGES.map((value) => ({
    value,
    label: t(`host.range.${value}`),
    dataTest: `host-range-${value}`,
  })),
);
const metricOptions = computed(() =>
  METRICS.map((value) => ({
    value,
    label: t(`host.metric.${value}`),
    dataTest: `host-metric-${value}`,
  })),
);
function labelsOf(value: HostHistory): string[] {
  return value.cpu.map((_, i) => {
    const at = Date.parse(value.start) + i * value.bucketMinutes * 60_000;
    return (value.bucketMinutes >= 60 ? format.dayTime(at) : format.time(at)) ?? '';
  });
}
/** Mémoire tracée en Gio pour une échelle ronde, remise en octets à l'affichage. */
const toGib = (values: (number | null)[]) =>
  values.map((item) => (item === null ? null : item / GIB));
/**
 * Série affichée et les suivantes : Hubarr face à l'hôte pour le processeur ;
 * swap et conteneur de Hubarr pour la mémoire ; débit sortant pour le réseau.
 */
function seriesOf(value: HostHistory): {
  values: (number | null)[];
  secondary: (number | null)[] | undefined;
  tertiary: (number | null)[] | undefined;
} {
  switch (metric.value) {
    case 'cpu':
      return { values: value.cpu, secondary: value.hubarrCpu, tertiary: undefined };
    case 'memory':
      return {
        values: toGib(value.memoryUsed),
        secondary: toGib(value.swapUsed),
        tertiary: toGib(value.hubarrMemory),
      };
    case 'network':
      return { values: value.netIn, secondary: value.netOut, tertiary: undefined };
    default:
      return { values: value.temperature, secondary: undefined, tertiary: undefined };
  }
}
const seriesNames = computed((): [string, string] | [string, string, string] | undefined => {
  switch (metric.value) {
    case 'cpu':
      return [t('host.series.host'), t('host.series.hubarr')];
    case 'memory':
      return [t('host.memory.used'), t('host.memory.swap'), t('host.series.hubarr')];
    case 'network':
      return [t('truenas.network.in'), t('truenas.network.out')];
    default:
      return undefined;
  }
});
const chartFormat = (value: number) => {
  switch (metric.value) {
    case 'network':
      return format.speed(value);
    case 'memory':
      return format.bytes(value * GIB);
    case 'temperature':
      return `${String(value)} °C`;
    default:
      return `${String(value)} %`;
  }
};
const chartName = computed(
  () => `${t(`host.metric.${metric.value}`)} · ${t(`host.range.${range.value}`)}`,
);
const chartEmpty = computed(() => {
  const value = history.data.value;
  if (value === undefined) return true;
  const { values, secondary, tertiary } = seriesOf(value);
  return [...values, ...(secondary ?? []), ...(tertiary ?? [])].every((item) => item === null);
});
</script>

<template>
  <v-container fluid class="host widget-page hb-page" data-test="host-view">
    <PageHeader :title="t('host.title')" :subtitle="smAndDown ? null : subtitle">
      <v-btn
        v-if="data"
        :icon="msTune"
        variant="outlined"
        :aria-label="t('host.settings.title')"
        :title="t('host.settings.title')"
        data-test="host-settings"
        @click="settingsOpen = true"
      />
    </PageHeader>

    <v-progress-linear v-if="overview.isPending.value" indeterminate color="primary" />
    <template v-else-if="data">
      <v-alert
        v-if="data.network === 'container'"
        type="info"
        variant="tonal"
        class="mb-4"
        data-test="host-network-container"
        >{{ t('host.network_container') }}</v-alert
      >

      <section class="host__widgets" :aria-label="t('truenas.now')" data-test="host-widgets">
        <CpuWidget :cpu="data.cpu" :system="data.system" :threshold="data.settings.cpuPercent">
          <template v-if="load" #facts>
            <dt class="text-muted">{{ t('host.load') }}</dt>
            <dd class="num text-no-wrap" data-test="host-load" :title="t('host.load_title')">
              {{ [load.one, load.five, load.fifteen].map(loadText).join('/') }}
            </dd>
          </template>
        </CpuWidget>
        <HostMemoryWidget :memory="data.memory" />
        <HostHubarrWidget :hubarr="data.hubarr" />
        <HostVolumesWidget :filesystems="data.filesystems" :threshold="data.settings.diskPercent" />
        <HostSensorsWidget
          v-if="data.sensors.length > 0"
          :sensors="data.sensors"
          :threshold="data.settings.temperature"
        />
        <NetworkWidget
          v-for="iface in shownInterfaces"
          :key="iface.name"
          :iface="iface"
          can-hide
          @hide="hideInterface(iface.name)"
        />
      </section>

      <v-card class="host__chart mb-6">
        <div class="hb-toolbar">
          <h2 class="hb-section-title">{{ t('truenas.history') }}</h2>
          <div class="hb-toolbar__controls">
            <SegmentedControl
              v-model="metric"
              :options="metricOptions"
              :aria-label="t('truenas.metric.label')"
              :block="smAndDown"
            />
            <SegmentedControl
              v-model="range"
              :options="rangeOptions"
              :aria-label="t('truenas.range.label')"
              :block="smAndDown"
            />
          </div>
        </div>
        <p v-if="chartEmpty" class="text-center text-muted py-6" data-test="host-chart-empty">
          {{ t('truenas.history_empty') }}
        </p>
        <AreaChart
          v-else-if="history.data.value"
          :values="seriesOf(history.data.value).values"
          :secondary="seriesOf(history.data.value).secondary"
          :tertiary="seriesOf(history.data.value).tertiary"
          :series-names="seriesNames"
          :labels="labelsOf(history.data.value)"
          :name="chartName"
          :format="chartFormat"
          :empty-text="t('truenas.history_none')"
          data-test="host-chart"
        />
      </v-card>
    </template>
    <EmptyState v-else :title="t('error.generic.title')" :text="t('error.generic.message')" />

    <HostSettingsDialog
      v-if="data"
      v-model="settingsOpen"
      :settings="data.settings"
      :interfaces="data.interfaces.map((item) => item.name)"
    />
  </v-container>
</template>

<style scoped>
.host__widgets {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  margin-bottom: 24px;
}
.host__chart {
  padding: 16px;
}
@media (min-width: 960px) {
  .host__widgets {
    grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
    gap: 16px;
  }
  .host__chart {
    padding: 18px 22px;
  }
}
</style>
