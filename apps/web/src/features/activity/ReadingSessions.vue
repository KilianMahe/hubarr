<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Durée des sessions d'une période (#578) : tuile de la durée « typique » de BookOrbit
// (la moitié du temps de lecture s'est passée en sessions de cette durée ou
// moins), sessions par tranche de durée (lignes de progression, part des
// sessions) et durée typique de chaque semaine (petit histogramme).
// Partagé avec « Mon Audiobookshelf » (#619), qui ne compte que de l'écoute.
import type { BookorbitPeriodStats } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import MiniBars from '../../components/ds/MiniBars.vue';
import ProgressRow from '../../components/ds/ProgressRow.vue';
import StatTile from '../../components/ds/StatTile.vue';
import { durationLabel } from './activity-api';
import { share } from './reading-stats';
import type { ReadingMedium } from './reading-view';

const props = withDefaults(
  defineProps<{
    sessions: BookorbitPeriodStats['sessions'];
    /** Vocabulaire : lecture (BookOrbit) ou écoute (Audiobookshelf, #619). */
    medium?: ReadingMedium;
  }>(),
  { medium: 'reading' },
);
const { t } = useI18n();

const total = computed(() =>
  props.sessions.buckets.reduce((sum, bucket) => sum + bucket.sessions, 0),
);
const weekly = computed(() => props.sessions.weeks.map((week) => week.typicalSeconds ?? 0));
const weeklyLabel = computed(() =>
  t('activity.reading.sessions.weekly_label', {
    count: props.sessions.weeks.filter((week) => week.sessions > 0).length,
    medium: props.medium,
  }),
);
</script>

<template>
  <p v-if="total === 0" class="text-center text-muted py-6" data-test="reading-sessions-empty">
    {{ t('activity.reading.sessions.empty') }}
  </p>
  <div v-else data-test="reading-sessions">
    <StatTile
      :value="sessions.typicalSeconds === null ? '—' : durationLabel(sessions.typicalSeconds)"
      :label="t('activity.reading.sessions.typical')"
      :detail="t('activity.reading.sessions.count', { count: total })"
      dense
      class="mb-4"
      data-test="reading-sessions-typical"
    />
    <ul class="reading-sessions__buckets">
      <li v-for="bucket in sessions.buckets" :key="bucket.bucket" :data-bucket="bucket.bucket">
        <div class="text-body-medium mb-1">
          {{ t(`activity.reading.sessions.bucket.${bucket.bucket}`) }}
        </div>
        <ProgressRow :value="share(bucket.sessions, total)" color="primary">
          <span>{{ t('activity.reading.sessions.count', { count: bucket.sessions }) }}</span>
          <span>{{ durationLabel(bucket.seconds) }}</span>
        </ProgressRow>
      </li>
    </ul>
    <div class="text-body-small text-muted mt-4 mb-2">
      {{ t('activity.reading.sessions.weekly') }}
    </div>
    <MiniBars
      :values="weekly"
      :label="weeklyLabel"
      tone="primary"
      :gap="2"
      class="reading-sessions__weeks"
    />
  </div>
</template>

<style scoped>
.reading-sessions__buckets {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.reading-sessions__weeks {
  height: 48px;
}
</style>
