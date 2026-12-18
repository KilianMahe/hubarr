<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Prévision du stockage (lot 38, admins) : volumes mesurés par le monitoring,
// les plus proches de la saturation d'abord — nom, occupation, saturation
// estimée (badge « Bientôt plein » sous le seuil de la notification). Le
// détail et les courbes sont sur la page Monitoring. Taille S sur mobile
// (ticket #587) : le seul volume le plus proche de la saturation, son
// occupation en gros, son nom, sa barre, puis le badge ou la date estimée.
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../../app/format';
import { msDatabase, msWarning } from '../../../components/symbols';
import { forecastText, useStorageForecast, volumeTone } from '../../monitoring/monitoring-api';
import { vFit } from '../../../app/fit';
import { isMobileSmall, useWidgetSize } from '../widget-size';
import DashCard from './DashCard.vue';

const { t, n } = useI18n();
const format = useFormat();
const query = useStorageForecast();
const data = computed(() => query.data.value);
const size = useWidgetSize();
const small = computed(() => isMobileSmall(size.value));
const rows = computed(() =>
  (data.value?.volumes ?? []).map((volume) => ({
    volume,
    tone: volumeTone(volume, data.value?.alertDays ?? 0),
    text: forecastText(volume.forecast, t, (value) => format.date(value)),
  })),
);
/** Volume le plus proche de la saturation (les volumes arrivent triés). */
const first = computed(() => rows.value[0]);
</script>

<template>
  <DashCard
    :title="t('dashboard.storage_forecast.title')"
    :icon="msDatabase"
    :to="{ name: 'monitoring' }"
    :link-label="t('dashboard.status.cta')"
    :loading="query.isPending.value"
    data-test="card-storage-forecast"
  >
    <p
      v-if="data && rows.length === 0"
      class="dash-card__empty text-body-medium text-muted"
      data-test="storage-forecast-empty"
    >
      {{ t('dashboard.storage_forecast.empty') }}
    </p>
    <div v-else-if="small && first" class="storage-tile" data-test="storage-forecast-tile">
      <div class="d-flex align-baseline ga-2">
        <span class="hb-figure text-no-wrap" data-test="storage-forecast-tile-percent">{{
          t('monitoring.storage.percent', { percent: n(first.volume.usedPercent) })
        }}</span>
        <span class="text-body-small text-truncate" :title="first.volume.name">{{
          first.volume.name
        }}</span>
      </div>
      <v-progress-linear
        :model-value="first.volume.usedPercent"
        :color="first.tone"
        height="6"
        rounded
        :aria-label="first.volume.name"
      />
      <v-chip
        v-if="first.tone === 'error'"
        size="x-small"
        color="error"
        label
        :prepend-icon="msWarning"
        class="align-self-start"
        >{{ t('monitoring.storage.soon') }}</v-chip
      >
      <span v-else class="text-body-small text-muted text-truncate">{{ first.text }}</span>
    </div>
    <ul v-else v-fit.floor class="storage-forecast">
      <li v-for="row in rows" :key="row.volume.key" data-test="storage-forecast-row">
        <div class="d-flex align-center ga-2">
          <span class="text-title-small text-truncate" :title="row.volume.name">{{
            row.volume.name
          }}</span>
          <v-spacer />
          <span class="num text-body-small text-no-wrap">{{
            t('monitoring.storage.percent', { percent: n(row.volume.usedPercent) })
          }}</span>
        </div>
        <v-progress-linear
          :model-value="row.volume.usedPercent"
          :color="row.tone"
          height="6"
          rounded
          :aria-label="row.volume.name"
        />
        <div class="d-flex align-center ga-1 text-body-small text-muted">
          <v-chip
            v-if="row.tone === 'error'"
            size="x-small"
            color="error"
            label
            :prepend-icon="msWarning"
            >{{ t('monitoring.storage.soon') }}</v-chip
          >
          <span class="text-truncate">{{ row.text }}</span>
        </div>
      </li>
    </ul>
  </DashCard>
</template>

<style scoped>
/* Taille S : posé en bas de la case, comme les autres chiffres compacts. */
.storage-tile {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  margin-top: auto;
}
.storage-forecast {
  display: flex;
  flex-direction: column;
  gap: 14px;
  list-style: none;
  margin: 0;
  padding: 0;
}
.storage-forecast li {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
</style>
