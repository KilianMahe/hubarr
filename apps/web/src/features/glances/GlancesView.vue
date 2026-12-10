<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Page Glances (ticket #398, admins) : machine lue par l'API REST v5 de
// Glances. En-tête (nom, système, noyau, durée de fonctionnement, version de
// Glances), motif si Glances est illisible, puis quatre onglets gardés dans
// l'URL (`?onglet=`) : Ressources (widgets processeur et charge, mémoire et
// swap, volumes, disques, températures, GPU, une interface réseau chacune :
// composants des pages Hôte et TrueNAS ; courbe de la période, mesures du
// monitoring), Conteneurs, Processus et Alertes (ces deux derniers lus
// seulement onglet ouvert) ; réglages (nom affiché, interfaces).
import { GLANCES_RANGES, type GlancesHistory, type GlancesRange } from '@hubarr/shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { apiErrorText } from '../../app/api/error-text';
import { useDetailTab } from '../../app/detail-tab';
import { useFormat } from '../../app/format';
import { useNotifyStore } from '../../app/stores/notify';
import AreaChart from '../../components/AreaChart.vue';
import EmptyState from '../../components/EmptyState.vue';
import DetailTabs from '../../components/ds/DetailTabs.vue';
import PageHeader from '../../components/ds/PageHeader.vue';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import { msTune } from '../../components/symbols';
import HostMemoryWidget from '../host/HostMemoryWidget.vue';
import HostSensorsWidget from '../host/HostSensorsWidget.vue';
import HostVolumesWidget from '../host/HostVolumesWidget.vue';
import CpuWidget from '../truenas/CpuWidget.vue';
import NetworkWidget from '../truenas/NetworkWidget.vue';
import { uptimeParts } from '../truenas/truenas-api';
import '../truenas/widgets.css';
import GlancesAlerts from './GlancesAlerts.vue';
import GlancesContainers from './GlancesContainers.vue';
import GlancesDisksWidget from './GlancesDisksWidget.vue';
import GlancesGpuWidget from './GlancesGpuWidget.vue';
import GlancesProcesses from './GlancesProcesses.vue';
import GlancesSettingsDialog from './GlancesSettingsDialog.vue';
import { useGlancesHistory, useGlancesOverview, useGlancesSettingsSave } from './glances-api';

const TABS = ['resources', 'containers', 'processes', 'alerts'] as const;
const METRICS = ['cpu', 'memory', 'temperature', 'network'] as const;
type Metric = (typeof METRICS)[number];

/** Seuils d'affichage (teintes) : Glances n'envoie pas de notification. */
const CPU_THRESHOLD = 90;
const DISK_THRESHOLD = 90;
const TEMPERATURE_THRESHOLD = 85;
const GIB = 1024 ** 3;

const { t, n } = useI18n();
const { smAndDown } = useDisplay();
const format = useFormat();
const notify = useNotifyStore();

const tab = useDetailTab(TABS);
const tabs = computed(() => TABS.map((value) => ({ value, label: t(`glances.tabs.${value}`) })));
const overview = useGlancesOverview();
const range = ref<GlancesRange>('24h');
const metric = ref<Metric>('cpu');
const history = useGlancesHistory(range);
const settingsOpen = ref(false);
const saveSettings = useGlancesSettingsSave();

const data = computed(() => overview.data.value);
const shownInterfaces = computed(() => data.value?.interfaces.filter((item) => !item.hidden) ?? []);
/** Masque une interface (réglage global) ; les réglages la réaffichent. */
async function hideInterface(name: string): Promise<void> {
  const current = data.value?.settings.hiddenInterfaces ?? [];
  try {
    await saveSettings.mutateAsync({ hiddenInterfaces: [...new Set([...current, name])] });
    notify.success('glances.hidden', { name }, { history: false });
  } catch (error) {
    notify.error('common.labels.text', { text: apiErrorText(error, t, 'error.generic.message') });
  }
}
const subtitle = computed(() => {
  const value = data.value;
  if (!value?.system) return null;
  const uptime = uptimeParts(value.system.uptimeSeconds);
  return [
    value.system.name,
    value.system.os,
    value.system.kernel === null ? null : t('host.kernel', { version: value.system.kernel }),
    uptime === null ? null : t('truenas.uptime', uptime),
    value.version === null ? null : t('glances.version', { version: value.version }),
  ]
    .filter(Boolean)
    .join(' · ');
});
const load = computed(() => data.value?.cpu.load ?? null);
const loadText = (value: number) => n(value, { maximumFractionDigits: 2 });

const rangeOptions = computed(() =>
  GLANCES_RANGES.map((value) => ({
    value,
    label: t(`host.range.${value}`),
    dataTest: `glances-range-${value}`,
  })),
);
const metricOptions = computed(() =>
  METRICS.map((value) => ({
    value,
    label: t(`host.metric.${value}`),
    dataTest: `glances-metric-${value}`,
  })),
);
function labelsOf(value: GlancesHistory): string[] {
  return value.cpu.map((_, i) => {
    const at = Date.parse(value.start) + i * value.bucketMinutes * 60_000;
    return (value.bucketMinutes >= 60 ? format.dayTime(at) : format.time(at)) ?? '';
  });
}
/** Mémoire tracée en Gio pour une échelle ronde, remise en octets à l'affichage. */
const toGib = (values: (number | null)[]) =>
  values.map((item) => (item === null ? null : item / GIB));
/** Série affichée et les suivantes : swap et conteneurs pour la mémoire ; sortant pour le réseau. */
function seriesOf(value: GlancesHistory): {
  values: (number | null)[];
  secondary: (number | null)[] | undefined;
  tertiary: (number | null)[] | undefined;
} {
  switch (metric.value) {
    case 'cpu':
      return { values: value.cpu, secondary: undefined, tertiary: undefined };
    case 'memory':
      return {
        values: toGib(value.memoryUsed),
        secondary: toGib(value.swapUsed),
        tertiary: toGib(value.containersMemory),
      };
    case 'network':
      return { values: value.netIn, secondary: value.netOut, tertiary: undefined };
    default:
      return { values: value.temperature, secondary: undefined, tertiary: undefined };
  }
}
const seriesNames = computed((): [string, string] | [string, string, string] | undefined => {
  switch (metric.value) {
    case 'memory':
      return [t('host.memory.used'), t('host.memory.swap'), t('glances.containers.title')];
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
  <v-container fluid class="glances widget-page hb-page" data-test="glances-view">
    <PageHeader :title="t('glances.title')" :subtitle="smAndDown ? null : subtitle">
      <v-btn
        v-if="data"
        :icon="msTune"
        variant="outlined"
        :aria-label="t('glances.settings.title')"
        :title="t('glances.settings.title')"
        data-test="glances-settings"
        @click="settingsOpen = true"
      />
    </PageHeader>

    <v-progress-linear v-if="overview.isPending.value" indeterminate color="primary" />
    <template v-else-if="data">
      <v-alert
        v-if="data.error !== null"
        type="warning"
        variant="tonal"
        class="mb-4"
        :title="t('glances.error.title')"
        data-test="glances-error"
        :data-reason="data.error"
        >{{ t(`glances.error.${data.error}`) }}</v-alert
      >
      <DetailTabs v-model="tab" :tabs="tabs" class="mb-4" />
      <template v-if="tab === 'resources'">
        <section
          v-if="data.error === null"
          class="glances__widgets"
          :aria-label="t('truenas.now')"
          data-test="glances-widgets"
        >
          <CpuWidget :cpu="data.cpu" :system="data.system" :threshold="CPU_THRESHOLD">
            <template v-if="load" #facts>
              <dt class="text-muted">{{ t('host.load') }}</dt>
              <dd class="num text-no-wrap" data-test="glances-load" :title="t('host.load_title')">
                {{ [load.one, load.five, load.fifteen].map(loadText).join('/') }}
              </dd>
            </template>
          </CpuWidget>
          <HostMemoryWidget :memory="data.memory" />
          <HostVolumesWidget :filesystems="data.filesystems" :threshold="DISK_THRESHOLD" />
          <GlancesDisksWidget v-if="data.disks.length > 0" :disks="data.disks" />
          <HostSensorsWidget
            v-if="data.sensors.length > 0"
            :sensors="data.sensors"
            :threshold="TEMPERATURE_THRESHOLD"
          />
          <GlancesGpuWidget v-if="data.gpus.length > 0" :gpus="data.gpus" />
          <NetworkWidget
            v-for="iface in shownInterfaces"
            :key="iface.name"
            :iface="iface"
            can-hide
            @hide="hideInterface(iface.name)"
          />
        </section>

        <v-card class="glances__chart mb-6">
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
          <p v-if="chartEmpty" class="text-center text-muted py-6" data-test="glances-chart-empty">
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
            data-test="glances-chart"
          />
        </v-card>
      </template>
      <template v-else-if="tab === 'containers'">
        <GlancesContainers v-if="data.error === null" class="mb-6" :containers="data.containers" />
      </template>
      <!-- Processus et alertes : lus seulement onglet ouvert (composant monté à la demande). -->
      <GlancesProcesses v-else-if="tab === 'processes'" class="mb-6" />
      <GlancesAlerts v-else class="mb-6" />
    </template>
    <EmptyState v-else :title="t('error.generic.title')" :text="t('error.generic.message')" />

    <GlancesSettingsDialog
      v-if="data"
      v-model="settingsOpen"
      :settings="data.settings"
      :interfaces="data.interfaces.map((item) => item.name)"
    />
  </v-container>
</template>

<style scoped>
.glances__widgets {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  margin-bottom: 24px;
}
.glances__chart {
  padding: 16px;
}
@media (min-width: 960px) {
  .glances__widgets {
    grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
    gap: 16px;
  }
  .glances__chart {
    padding: 18px 22px;
  }
}
</style>
