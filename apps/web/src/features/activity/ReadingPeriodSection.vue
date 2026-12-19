<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Partie « Sur la période » des onglets « Mon BookOrbit » (#578) et « Mon
// Audiobookshelf » (#619) : choix de la période (12 derniers mois ou une
// année), bilan en quatre tuiles, carte de chaleur, rythme, durée des
// sessions et genres. `#extra` ajoute une carte à côté des genres (abandons
// de BookOrbit) ; sans elle, les genres prennent toute la largeur.
import type { BookorbitPeriodKey, BookorbitPeriodStats } from '@hubarr/shared';
import { computed, useSlots } from 'vue';
import { useI18n } from 'vue-i18n';
import StatTile from '../../components/ds/StatTile.vue';
import ReadingGenres from './ReadingGenres.vue';
import ReadingHeatmap from './ReadingHeatmap.vue';
import ReadingRhythm from './ReadingRhythm.vue';
import ReadingSessions from './ReadingSessions.vue';
import type { ReadingMedium, ReadingTile } from './reading-view';

const period = defineModel<BookorbitPeriodKey>({ required: true });
defineProps<{
  stats:
    Pick<BookorbitPeriodStats, 'period' | 'days' | 'rhythm' | 'genres' | 'sessions'> | undefined;
  periods: { value: string; title: string }[];
  periodTitle: string;
  summaryTiles: ReadingTile[];
  heatmapLabel: string;
  pending: boolean;
  error: boolean;
  errorText: string;
  medium: ReadingMedium;
}>();
const { t } = useI18n();
const slots = useSlots();
const genresWidth = computed(() => (slots.extra === undefined ? 12 : 6));
</script>

<template>
  <div class="stats-head">
    <h3 class="stats-head__title">{{ t('activity.reading.period.title') }}</h3>
    <div class="stats-head__filters">
      <v-filter-select
        v-model="period"
        :items="periods"
        :aria-label="t('activity.reading.period.label')"
        density="compact"
        variant="outlined"
        hide-details
        class="stats-head__user"
        data-test="activity-reading-period"
      />
    </div>
  </div>
  <v-progress-linear v-if="pending" indeterminate color="service" class="mb-4" />
  <v-alert
    v-else-if="error"
    type="error"
    variant="tonal"
    density="compact"
    data-test="activity-reading-period-error"
    >{{ errorText }}</v-alert
  >
  <template v-else-if="stats">
    <div class="activity-tiles activity-tiles--four mb-4" data-test="activity-reading-summary">
      <StatTile
        v-for="tile in summaryTiles"
        :key="tile.key"
        :value="tile.value"
        :detail="tile.detail"
        :label="tile.label"
        :data-tile="tile.key"
        dense
        wrap
      />
    </div>
    <v-row density="compact">
      <v-col cols="12">
        <v-card variant="flat" border data-test="activity-reading-year">
          <v-card-title class="text-title-small">{{
            t('activity.reading.calendar', { period: periodTitle })
          }}</v-card-title>
          <v-card-text>
            <ReadingHeatmap
              :key="stats.period.key"
              :days="stats.days"
              :label="heatmapLabel"
              :medium="medium"
            />
          </v-card-text>
        </v-card>
      </v-col>
      <v-col cols="12" lg="6">
        <v-card variant="flat" border class="h-100" data-test="activity-reading-rhythm">
          <v-card-title class="text-title-small">{{
            t('activity.reading.rhythm.title', { medium })
          }}</v-card-title>
          <v-card-text><ReadingRhythm :cells="stats.rhythm" :medium="medium" /></v-card-text>
        </v-card>
      </v-col>
      <v-col cols="12" lg="6">
        <v-card variant="flat" border class="h-100" data-test="activity-reading-sessions">
          <v-card-title class="text-title-small">{{
            t('activity.reading.sessions.title')
          }}</v-card-title>
          <v-card-text><ReadingSessions :sessions="stats.sessions" :medium="medium" /></v-card-text>
        </v-card>
      </v-col>
      <v-col cols="12" :lg="genresWidth">
        <v-card variant="flat" border class="h-100" data-test="activity-reading-genres">
          <v-card-title class="text-title-small">{{
            t('activity.reading.genres.title')
          }}</v-card-title>
          <v-card-text><ReadingGenres :genres="stats.genres" /></v-card-text>
        </v-card>
      </v-col>
      <v-col v-if="$slots.extra" cols="12" lg="6">
        <slot name="extra" />
      </v-col>
    </v-row>
  </template>
</template>
