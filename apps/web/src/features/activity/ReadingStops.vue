<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Où s'arrêtent les livres d'une période (#578) : entonnoir de BookOrbit,
// livres commencés sur la période puis arrivés à 25, 50 et 75 % et terminés,
// en lecture, en écoute ou les deux (segmenté). Une ligne de progression par
// étape (part des livres commencés), avec le nombre de livres et celui de la
// période précédente.
import type { BookorbitPeriodStats } from '@hubarr/shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import ProgressRow from '../../components/ds/ProgressRow.vue';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import { funnelRows } from './reading-stats';

const props = defineProps<{ stops: BookorbitPeriodStats['stops'] }>();
const { t } = useI18n();

type Medium = 'all' | 'reading' | 'listening';
const medium = ref<Medium>('all');
const media = computed(() =>
  (['all', 'reading', 'listening'] as const).map((value) => ({
    value,
    label: t(`activity.reading.stops.medium.${value}`),
  })),
);
const rows = computed(() =>
  funnelRows(props.stops.current[medium.value], props.stops.previous[medium.value]),
);
const empty = computed(() => props.stops.current[medium.value].started === 0);
</script>

<template>
  <div data-test="reading-stops">
    <SegmentedControl
      v-model="medium"
      :options="media"
      :aria-label="t('activity.reading.stops.medium.label')"
      class="mb-4"
      data-test="reading-stops-medium"
    />
    <p v-if="empty" class="text-center text-muted py-6" data-test="reading-stops-empty">
      {{ t('activity.reading.stops.empty') }}
    </p>
    <ul v-else class="reading-stops">
      <li v-for="row in rows" :key="row.stage" :data-stage="row.stage">
        <div class="text-body-medium mb-1">
          {{ t(`activity.reading.stops.stage.${row.stage}`) }}
        </div>
        <ProgressRow :value="row.percent" color="primary">
          <span>{{ t('activity.reading.stops.books', { count: row.count }) }}</span>
          <span>{{ t('activity.reading.stops.previous', { count: row.previous }) }}</span>
        </ProgressRow>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.reading-stops {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
