<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Statistiques de lecture BookOrbit (#527) ou d'écoute Audiobookshelf (#619) :
// série de jours en cours et temps des 7 derniers jours, puis lecture ou
// écoute par jour des 30 derniers jours (barres `primary`, comme
// « Statistiques de visionnage »). Case d'une rangée (`isOneRow`) :
// l'histogramme seul. Le lien ouvre l'onglet « Mon BookOrbit » ou « Mon
// Audiobookshelf » de la page Activité. Mêmes données que l'onglet (requête
// partagée, gardée une minute par compte par le serveur), lues avec la clé
// personnelle du compte : proposé seulement s'il en a une. Libellés sous
// `dashboard.<service>_stats`.
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import MiniBars from '../../../components/ds/MiniBars.vue';
import StatTile from '../../../components/ds/StatTile.vue';
import { durationLabel } from '../../activity/activity-api';
import { ACTIVITY_ROUTES } from '../../activity/activity-nav';
import { useListeningStats } from '../../activity/listening-stats';
import { useReadingStats } from '../../activity/reading-stats';
import { isOneRow, useWidgetSize } from '../widget-size';
import DashCard from './DashCard.vue';

const props = defineProps<{ service: 'bookorbit' | 'audiobookshelf' }>();
const prefix = `dashboard.${props.service}_stats`;
const route = ACTIVITY_ROUTES[`mine-${props.service}`].name;
const DAYS = 30;
const { t, locale } = useI18n();
const query = props.service === 'bookorbit' ? useReadingStats() : useListeningStats();
const data = computed(() => query.data.value);
const size = useWidgetSize();
const compact = computed(() => isOneRow(size.value));
const days = computed(() => data.value?.days.slice(-DAYS) ?? []);
const dailyLabel = computed(() => {
  const format = new Intl.DateTimeFormat(locale.value, {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
  return t(`${prefix}.daily_label`, {
    days: days.value
      .filter((day) => day.seconds > 0)
      .map(
        (day) => `${format.format(new Date(`${day.day}T12:00:00Z`))} ${durationLabel(day.seconds)}`,
      )
      .join(', '),
  });
});
</script>

<template>
  <DashCard
    :title="t(`${prefix}.title`)"
    :to="{ name: route }"
    :link-label="t(`${prefix}.cta`)"
    :loading="query.isPending.value"
    :data-test="`card-${service}-stats`"
  >
    <p v-if="query.isError.value" class="dash-card__empty text-body-medium text-muted">
      {{ t(`${prefix}.unavailable`) }}
    </p>
    <p
      v-else-if="data && data.activeDays === 0"
      class="dash-card__empty text-body-medium text-muted"
    >
      {{ t(`${prefix}.empty`) }}
    </p>
    <MiniBars
      v-else-if="data && compact"
      class="reading-daily reading-daily--fill"
      tone="primary"
      :radius="3"
      :gap="3"
      :values="days.map((day) => day.seconds)"
      :label="dailyLabel"
      :data-test="`${service}-stats-daily`"
    />
    <template v-else-if="data">
      <div class="stats-grid mb-3">
        <StatTile
          :label="t(`${prefix}.streak`)"
          :value="t('activity.reading.days', { count: data.currentStreak })"
          :data-test="`${service}-stats-streak`"
        />
        <StatTile
          :label="t(`${prefix}.week`)"
          :value="durationLabel(data.weekSeconds)"
          :data-test="`${service}-stats-week`"
        />
      </div>
      <!-- Titre et histogramme ensemble : masqués ensemble faute de place. -->
      <div>
        <h3 class="text-label-small text-muted mb-2">
          {{ t(`${prefix}.daily`, { days: DAYS }) }}
        </h3>
        <MiniBars
          class="reading-daily"
          tone="primary"
          :radius="3"
          :gap="3"
          :values="days.map((day) => day.seconds)"
          :label="dailyLabel"
          :data-test="`${service}-stats-daily`"
        />
      </div>
    </template>
  </DashCard>
</template>

<style scoped>
.reading-daily {
  flex: none;
  height: 80px;
}
/* Case compacte : l'histogramme prend toute la hauteur du corps. */
.reading-daily--fill {
  flex: 1 1 auto;
  height: auto;
  min-height: 48px;
}
.stats-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
</style>
