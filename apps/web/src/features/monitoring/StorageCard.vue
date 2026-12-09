<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte d'un volume (page Monitoring, section Stockage, lot 38) : repère et
// nom (point de montage ou pool), origine, occupation (barre et valeurs),
// croissance par jour, saturation estimée (badge « Bientôt plein » sous le
// seuil de la notification), courbe d'occupation des 30 derniers jours avec
// la tendance (à partir de deux jours mesurés).
import type { StorageVolume } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';
import AreaChart from '../../components/AreaChart.vue';
import ServiceDot from '../../components/ds/ServiceDot.vue';
import { msDatabase, msWarning } from '../../components/symbols';
import { forecastText, volumeTone } from './monitoring-api';

const props = defineProps<{
  volume: StorageVolume;
  /** Début du premier jour de la courbe. */
  start: string;
  alertDays: number;
}>();
const { t, n } = useI18n();
const format = useFormat();

const DAY = 86_400_000;
const tone = computed(() => volumeTone(props.volume, props.alertDays));
const percent = (value: number) => t('monitoring.storage.percent', { percent: n(value) });
const labels = computed(() =>
  props.volume.history.map((_v, i) => format.date(Date.parse(props.start) + i * DAY) ?? ''),
);
const growth = computed(() => {
  const value = props.volume.forecast.growthPerDay;
  if (value === null) return '—';
  const size = `${value < 0 ? '−' : '+'}${format.bytes(Math.abs(value))}`;
  return t('monitoring.storage.growth_value', { size });
});
const forecast = computed(() =>
  forecastText(props.volume.forecast, t, (value) => format.date(value)),
);
/** Courbe à partir de deux jours mesurés : un seul point n'apprend rien. */
const hasHistory = computed(
  () => props.volume.history.filter((value) => value !== null).length >= 2,
);
</script>

<template>
  <v-card class="storage-card" :data-volume="volume.key">
    <div class="storage-card__head">
      <ServiceDot v-if="volume.source === 'truenas'" service="truenas" />
      <v-icon v-else :icon="msDatabase" size="16" class="text-muted" />
      <h3 class="storage-card__name text-truncate" :title="volume.name">
        {{ volume.name }}
      </h3>
      <span class="text-body-small text-muted text-no-wrap ms-auto">{{
        t(`monitoring.storage.source.${volume.source}`)
      }}</span>
    </div>

    <div>
      <div class="d-flex align-center ga-2 mb-1 text-body-small">
        <span class="text-muted">{{
          t('monitoring.storage.used', {
            used: format.bytes(volume.used),
            total: format.bytes(volume.total),
          })
        }}</span>
        <v-spacer />
        <span class="num" data-test="storage-percent">{{ percent(volume.usedPercent) }}</span>
      </div>
      <v-progress-linear
        :model-value="volume.usedPercent"
        :color="tone"
        height="8"
        rounded
        :aria-label="volume.name"
      />
    </div>

    <dl class="storage-card__facts text-body-small">
      <div>
        <dt class="text-muted">{{ t('monitoring.storage.growth') }}</dt>
        <dd class="num" data-test="storage-growth">{{ growth }}</dd>
      </div>
      <div>
        <dt class="text-muted">{{ t('monitoring.storage.forecast') }}</dt>
        <dd data-test="storage-forecast">
          <v-chip
            v-if="tone === 'error'"
            size="x-small"
            color="error"
            label
            :prepend-icon="msWarning"
            class="me-1"
            data-test="storage-soon"
            >{{ t('monitoring.storage.soon') }}</v-chip>{{ forecast }}
        </dd>
      </div>
    </dl>

    <AreaChart
      v-if="hasHistory"
      :values="volume.history"
      :labels="labels"
      :secondary="volume.trend"
      :series-names="[t('monitoring.storage.series_used'), t('monitoring.storage.series_trend')]"
      :name="t('monitoring.storage.chart', { volume: volume.name })"
      :format="percent"
      :empty-text="t('monitoring.storage.no_data')"
      :height="120"
      data-test="storage-chart"
    />
  </v-card>
</template>

<style scoped>
.storage-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
}
.storage-card__head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
/* Nom du service : Sora 16 600, comme les titres des cartes de l'Accueil. */
.storage-card__name {
  margin: 0;
  min-width: 0;
  font-family: var(--hb-font-heading);
  font-size: 16px;
  font-weight: 600;
}
.storage-card__facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin: 0;
}
.storage-card__facts dd {
  margin: 0;
}
</style>
