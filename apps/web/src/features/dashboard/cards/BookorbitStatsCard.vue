<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Statistiques de lecture BookOrbit (#527) : série de jours de lecture en
// cours et temps de lecture des 7 derniers jours, puis lecture par jour des
// 30 derniers jours (barres `primary`, comme « Statistiques de visionnage »).
// Case d'une rangée (`isOneRow`) : l'histogramme seul. Le lien ouvre l'onglet
// « Mon BookOrbit » de la page Activité. Mêmes données que l'onglet (requête
// partagée, gardée une minute par compte par le serveur), lues avec la clé
// BookOrbit personnelle du compte : proposé seulement s'il en a une.
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import MiniBars from '../../../components/ds/MiniBars.vue';
import StatTile from '../../../components/ds/StatTile.vue';
import { durationLabel } from '../../activity/activity-api';
import { ACTIVITY_ROUTES } from '../../activity/activity-nav';
import { useReadingStats } from '../../activity/reading-stats';
import { isOneRow, useWidgetSize } from '../widget-size';
import DashCard from './DashCard.vue';

const DAYS = 30;
const { t, locale } = useI18n();
const query = useReadingStats();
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
  return t('dashboard.bookorbit_stats.daily_label', {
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
    :title="t('dashboard.bookorbit_stats.title')"
    :to="{ name: ACTIVITY_ROUTES['mine-bookorbit'].name }"
    :link-label="t('dashboard.bookorbit_stats.cta')"
    :loading="query.isPending.value"
    data-test="card-bookorbit-stats"
  >
    <p v-if="query.isError.value" class="dash-card__empty text-body-medium text-muted">
      {{ t('dashboard.bookorbit_stats.unavailable') }}
    </p>
    <p
      v-else-if="data && data.activeDays === 0"
      class="dash-card__empty text-body-medium text-muted"
    >
      {{ t('dashboard.bookorbit_stats.empty') }}
    </p>
    <MiniBars
      v-else-if="data && compact"
      class="reading-daily reading-daily--fill"
      tone="primary"
      :radius="3"
      :gap="3"
      :values="days.map((day) => day.seconds)"
      :label="dailyLabel"
      data-test="bookorbit-stats-daily"
    />
    <template v-else-if="data">
      <div class="stats-grid mb-3">
        <StatTile
          :label="t('dashboard.bookorbit_stats.streak')"
          :value="t('activity.reading.days', { count: data.currentStreak })"
          data-test="bookorbit-stats-streak"
        />
        <StatTile
          :label="t('dashboard.bookorbit_stats.week')"
          :value="durationLabel(data.weekSeconds)"
          data-test="bookorbit-stats-week"
        />
      </div>
      <!-- Titre et histogramme ensemble : masqués ensemble faute de place. -->
      <div>
        <h3 class="text-label-small text-muted mb-2">
          {{ t('dashboard.bookorbit_stats.daily', { days: DAYS }) }}
        </h3>
        <MiniBars
          class="reading-daily"
          tone="primary"
          :radius="3"
          :gap="3"
          :values="days.map((day) => day.seconds)"
          :label="dailyLabel"
          data-test="bookorbit-stats-daily"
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
