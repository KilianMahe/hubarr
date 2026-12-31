<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Page Carte graphique (Vikunja #308, admins) : cartes d'un serveur lues par
// gpu-dashboard. Motif si elles sont illisibles, puis une section par carte
// (nom, pilote, widgets des mesures du moment) et la courbe de la période
// (mesures du monitoring) d'une carte, choisie dans une liste s'il y en a
// plusieurs ; réglage de l'alerte de température.
import { GPU_RANGES, type GpuHistory, type GpuRange } from '@hubarr/shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { useFormat } from '../../app/format';
import AreaChart from '../../components/AreaChart.vue';
import EmptyState from '../../components/EmptyState.vue';
import PageHeader from '../../components/ds/PageHeader.vue';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import { msTune } from '../../components/symbols';
import '../truenas/widgets.css';
import GpuSettingsDialog from './GpuSettingsDialog.vue';
import GpuWidgets from './GpuWidgets.vue';
import { gpuMetrics, useGpuHistory, useGpuOverview, type GpuMetric } from './gpu-api';

const GIB = 1024 ** 3;

const { t } = useI18n();
const { smAndDown } = useDisplay();
const format = useFormat();

const overview = useGpuOverview();
const data = computed(() => overview.data.value);
const settingsOpen = ref(false);

const chosen = ref<string | null>(null);
/** Carte de la courbe : celle choisie si elle existe encore, sinon la première. */
const card = computed(() => {
  const gpus = data.value?.gpus ?? [];
  return gpus.find((gpu) => gpu.id === chosen.value) ?? gpus[0] ?? null;
});
const cardId = computed(() => card.value?.id ?? null);
const cards = computed(() =>
  (data.value?.gpus ?? []).map((gpu) => ({ title: `${gpu.name} (${gpu.id})`, value: gpu.id })),
);
const range = ref<GpuRange>('24h');
const history = useGpuHistory(cardId, range);

const metrics = computed(() =>
  card.value === null ? [] : gpuMetrics(card.value, history.data.value),
);
const wanted = ref<GpuMetric>('utilization');
/** Mesure affichée : l'utilisation si la carte n'a pas celle demandée. */
const metric = computed<GpuMetric>({
  get: () => (metrics.value.includes(wanted.value) ? wanted.value : 'utilization'),
  set: (value) => {
    wanted.value = value;
  },
});
const metricOptions = computed(() =>
  metrics.value.map((value) => ({
    value,
    label: t(`gpu.metric.${value}`),
    dataTest: `gpu-metric-${value}`,
  })),
);
const rangeOptions = computed(() =>
  GPU_RANGES.map((value) => ({
    value,
    label: t(`host.range.${value}`),
    dataTest: `gpu-range-${value}`,
  })),
);

interface Series {
  values: (number | null)[];
  secondary?: (number | null)[];
  names?: [string, string];
}
const measured = (values: (number | null)[]) => values.some((value) => value !== null);
/** Encodage et décodage ensemble ; moteur unique d'une carte Intel. Mémoire en Gio (échelle ronde). */
function seriesOf(value: GpuHistory): Series {
  switch (metric.value) {
    case 'video':
      return measured(value.video)
        ? { values: value.video }
        : {
            values: value.encoder,
            secondary: value.decoder,
            names: [t('gpu.encoder'), t('gpu.decoder')],
          };
    case 'memory':
      return { values: value.memoryUsed.map((item) => (item === null ? null : item / GIB)) };
    default:
      return { values: value[metric.value] };
  }
}
const series = computed(() => (history.data.value ? seriesOf(history.data.value) : null));
const chartEmpty = computed(
  () =>
    series.value === null || !measured([...series.value.values, ...(series.value.secondary ?? [])]),
);
const labels = computed(() => {
  const value = history.data.value;
  if (!value) return [];
  return value.utilization.map((_, i) => {
    const at = Date.parse(value.start) + i * value.bucketMinutes * 60_000;
    return (value.bucketMinutes >= 60 ? format.dayTime(at) : format.time(at)) ?? '';
  });
});
const chartFormat = (value: number) => {
  switch (metric.value) {
    case 'memory':
      return format.bytes(value * GIB);
    case 'temperature':
      return t('host.sensors.value', { value });
    case 'power':
      return t('gpu.unit.watts', { value });
    default:
      return `${String(value)} %`;
  }
};
const chartName = computed(
  () => `${t(`gpu.metric.${metric.value}`)} · ${t(`host.range.${range.value}`)}`,
);
</script>

<template>
  <v-container fluid class="gpu widget-page hb-page" data-test="gpu-view">
    <PageHeader :title="t('gpu.title')">
      <v-btn
        v-if="data"
        :icon="msTune"
        variant="outlined"
        :aria-label="t('gpu.settings.title')"
        :title="t('gpu.settings.title')"
        data-test="gpu-settings"
        @click="settingsOpen = true"
      />
    </PageHeader>

    <v-progress-linear v-if="overview.isPending.value" indeterminate color="primary" />
    <v-alert
      v-else-if="data && data.error !== null"
      type="warning"
      variant="tonal"
      :title="t('gpu.error.title')"
      data-test="gpu-error"
      :data-reason="data.error"
      >{{ t(`gpu.error.${data.error}`) }}</v-alert
    >
    <EmptyState
      v-else-if="data && data.gpus.length === 0"
      :title="t('gpu.empty.title')"
      :text="t('gpu.empty.text')"
      data-test="gpu-empty"
    />
    <template v-else-if="data">
      <section v-for="gpu in data.gpus" :key="gpu.id" class="gpu__card" :data-gpu="gpu.id">
        <h2 class="hb-section-title">{{ gpu.name }}</h2>
        <p v-if="gpu.driver" class="text-body-small text-muted mb-3">
          {{ t('gpu.driver', { version: gpu.driver }) }}
        </p>
        <GpuWidgets :gpu="gpu" :threshold="data.settings.temperature" />
      </section>

      <v-card class="gpu__chart mb-6">
        <div class="hb-toolbar">
          <h2 class="hb-section-title">{{ t('truenas.history') }}</h2>
          <div class="hb-toolbar__controls">
            <v-select
              v-if="cards.length > 1"
              :model-value="cardId"
              :items="cards"
              :aria-label="t('gpu.card')"
              density="compact"
              hide-details
              class="gpu__select"
              data-test="gpu-history-card"
              @update:model-value="(value: string) => (chosen = value)"
            />
            <SegmentedControl
              v-model="metric"
              :options="metricOptions"
              :aria-label="t('truenas.metric.label')"
              :block="smAndDown"
              :wrap="smAndDown"
            />
            <SegmentedControl
              v-model="range"
              :options="rangeOptions"
              :aria-label="t('truenas.range.label')"
              :block="smAndDown"
            />
          </div>
        </div>
        <p v-if="chartEmpty" class="text-center text-muted py-6" data-test="gpu-chart-empty">
          {{ t('truenas.history_empty') }}
        </p>
        <AreaChart
          v-else-if="series"
          :values="series.values"
          :secondary="series.secondary"
          :series-names="series.names"
          :labels="labels"
          :name="chartName"
          :format="chartFormat"
          :empty-text="t('truenas.history_none')"
          data-test="gpu-chart"
        />
      </v-card>
    </template>
    <EmptyState v-else :title="t('error.generic.title')" :text="t('error.generic.message')" />

    <GpuSettingsDialog v-if="data" v-model="settingsOpen" :settings="data.settings" />
  </v-container>
</template>

<style scoped>
.gpu__card {
  margin-bottom: 24px;
}
.gpu__chart {
  padding: 16px;
}
.gpu__select {
  min-width: 220px;
}
@media (min-width: 960px) {
  .gpu__chart {
    padding: 18px 22px;
  }
}
</style>
