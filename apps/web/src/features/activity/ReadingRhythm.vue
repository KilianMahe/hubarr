<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Rythme de lecture d'une période (#578) : une ligne par jour de la semaine
// (lundi en haut), une case par heure, teintée comme la carte de chaleur de
// l'année (quarts de la case la plus lue, rail `track` sans lecture) ;
// heures 0, 6, 12 et 18 au-dessus. Les cases suivent la largeur de la carte
// (720 px au plus) et gardent 8 px au moins : en deçà, la grille défile. Détail d'une
// case au survol (`title`) ; pour les lecteurs d'écran, la grille est une
// image nommée par la case la plus lue.
// Partagé avec « Mon Audiobookshelf » (#619), qui ne compte que de l'écoute.
import type { BookorbitPeriodStats } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { durationLabel } from './activity-api';
import { heatLevel, rhythmGrid, rhythmPeak, type RhythmCell } from './reading-stats';
import type { ReadingMedium } from './reading-view';

const props = withDefaults(
  defineProps<{
    cells: BookorbitPeriodStats['rhythm'];
    /** Vocabulaire : lecture (BookOrbit) ou écoute (Audiobookshelf, #619). */
    medium?: ReadingMedium;
  }>(),
  { medium: 'reading' },
);
const { t } = useI18n();

const grid = computed(() => rhythmGrid(props.cells));
const peak = computed(() => rhythmPeak(grid.value));
const max = computed(() => peak.value?.seconds ?? 0);
const hourLabels = [0, 6, 12, 18];

const weekday = (index: number) => t(`calendar.weekdays.short.${index}`);
const tip = (cell: RhythmCell) =>
  `${weekday(cell.weekday)} ${t('activity.reading.rhythm.hour', { hour: cell.hour })} · ${
    cell.seconds > 0
      ? t('activity.reading.heatmap.tip', {
          duration: durationLabel(cell.seconds),
          count: cell.sessions,
        })
      : t('activity.reading.heatmap.none', { medium: props.medium })
  }`;
const label = computed(() =>
  peak.value === null
    ? t('activity.reading.rhythm.empty', { medium: props.medium })
    : t('activity.reading.rhythm.label', {
        weekday: t(`calendar.weekdays.full.${peak.value.weekday}`),
        hour: peak.value.hour,
        medium: props.medium,
      }),
);
</script>

<template>
  <div class="reading-rhythm">
    <p v-if="peak === null" class="text-center text-muted py-6" data-test="reading-rhythm-empty">
      {{ t('activity.reading.rhythm.empty', { medium }) }}
    </p>
    <template v-else>
      <p class="text-body-small text-muted mb-3" data-test="reading-rhythm-peak">{{ label }}</p>
      <div class="reading-rhythm__scroll">
        <div class="reading-rhythm__grid" role="img" :aria-label="label" data-test="reading-rhythm">
          <span
            v-for="hour in hourLabels"
            :key="`h${hour}`"
            class="reading-rhythm__axis"
            :style="{ gridColumn: hour + 2, gridRow: 1 }"
            aria-hidden="true"
            >{{ t('activity.reading.rhythm.hour', { hour }) }}</span
          >
          <template v-for="(row, index) in grid" :key="index">
            <span
              class="reading-rhythm__axis reading-rhythm__weekday"
              :style="{ gridRow: index + 2 }"
              aria-hidden="true"
              >{{ weekday(index) }}</span
            >
            <span
              v-for="cell in row"
              :key="cell.hour"
              class="reading-rhythm__cell"
              :style="{ gridColumn: cell.hour + 2, gridRow: index + 2 }"
              :data-level="heatLevel(cell.seconds, max)"
              :title="tip(cell)"
              aria-hidden="true"
            />
          </template>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.reading-rhythm__scroll {
  overflow-x: auto;
  padding-bottom: 4px;
}
.reading-rhythm__grid {
  display: grid;
  grid-template-columns: auto repeat(24, minmax(8px, 1fr));
  grid-template-rows: auto repeat(7, auto);
  gap: 2px;
  max-width: 720px;
}
.reading-rhythm__axis {
  color: rgb(var(--v-theme-muted));
  font-size: 0.6875rem;
  line-height: 1;
  white-space: nowrap;
}
.reading-rhythm__axis:not(.reading-rhythm__weekday) {
  padding-bottom: 4px;
}
.reading-rhythm__weekday {
  grid-column: 1;
  align-self: center;
  padding-inline-end: 6px;
}
.reading-rhythm__cell {
  display: block;
  aspect-ratio: 1;
  border-radius: 3px;
  background: rgb(var(--v-theme-track));
}
.reading-rhythm__cell[data-level='1'] {
  background: rgba(var(--v-theme-primary), 0.3);
}
.reading-rhythm__cell[data-level='2'] {
  background: rgba(var(--v-theme-primary), 0.5);
}
.reading-rhythm__cell[data-level='3'] {
  background: rgba(var(--v-theme-primary), 0.75);
}
.reading-rhythm__cell[data-level='4'] {
  background: rgb(var(--v-theme-primary));
}
</style>
