<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte de chaleur de la lecture sur un an (#527) : une colonne par semaine
// (lundi en haut), une case par jour, teinte `primary` d'autant plus dense
// que le jour a été lu (quarts du jour le plus lu), rail `track` sans
// lecture ; mois au-dessus, lundi / mercredi / vendredi à gauche, légende
// « Moins … Plus ». Cases de 12 px : sur un écran étroit, la carte défile
// horizontalement et s'ouvre sur les semaines les plus récentes. Détail d'un
// jour au survol (`title`) ; pour les lecteurs d'écran, la carte est une
// image nommée par son résumé.
// Partagé avec « Mon Audiobookshelf » (#619), qui ne compte que de l'écoute.
import type { BookorbitReadingDay } from '@hubarr/shared';
import { computed, nextTick, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { durationLabel } from './activity-api';
import { HEATMAP_LEVELS, heatLevel, heatmapWeeks, monthStarts } from './reading-stats';
import type { ReadingMedium } from './reading-view';

const props = withDefaults(
  defineProps<{
    days: readonly BookorbitReadingDay[];
    /** Nom accessible de la carte (résumé de l'année). */
    label: string;
    /** Vocabulaire du jour vide : lecture (BookOrbit) ou écoute (Audiobookshelf, #619). */
    medium?: ReadingMedium;
  }>(),
  { medium: 'reading' },
);
const { t, locale } = useI18n();

const max = computed(() => Math.max(0, ...props.days.map((day) => day.seconds)));
const weeks = computed(() => heatmapWeeks(props.days));
const months = computed(() => {
  const format = new Intl.DateTimeFormat(locale.value, { month: 'short', timeZone: 'UTC' });
  return monthStarts(weeks.value).map((start) => ({
    ...start,
    label: format.format(new Date(Date.UTC(2026, start.month, 15))),
  }));
});
const dayFormat = computed(
  () =>
    new Intl.DateTimeFormat(locale.value, {
      weekday: 'short',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }),
);
const tip = (day: BookorbitReadingDay) =>
  `${dayFormat.value.format(new Date(`${day.day}T12:00:00Z`))} · ${
    day.seconds > 0
      ? t('activity.reading.heatmap.tip', {
          duration: durationLabel(day.seconds),
          count: day.sessions,
        })
      : t('activity.reading.heatmap.none', { medium: props.medium })
  }`;
/** Lignes nommées à gauche : lundi, mercredi, vendredi (0 = lundi). */
const rowLabels = [0, 2, 4];

const scroller = ref<HTMLElement | null>(null);
onMounted(async () => {
  await nextTick();
  // Semaines les plus récentes d'abord visibles quand la carte défile.
  if (scroller.value !== null) scroller.value.scrollLeft = scroller.value.scrollWidth;
});
</script>

<template>
  <div class="reading-heatmap">
    <div ref="scroller" class="reading-heatmap__scroll">
      <div
        class="reading-heatmap__grid"
        :style="{ '--weeks': weeks.length }"
        role="img"
        :aria-label="label"
        data-test="reading-heatmap"
      >
        <span
          v-for="month in months"
          :key="`${month.week}-${month.month}`"
          class="reading-heatmap__month"
          :style="{ gridColumn: month.week + 2 }"
          aria-hidden="true"
          >{{ month.label }}</span
        >
        <span
          v-for="row in rowLabels"
          :key="row"
          class="reading-heatmap__weekday"
          :style="{ gridRow: row + 2 }"
          aria-hidden="true"
          >{{ t(`calendar.weekdays.short.${row}`) }}</span
        >
        <template v-for="(week, column) in weeks" :key="column">
          <span
            v-for="(day, row) in week"
            :key="row"
            class="reading-heatmap__cell"
            :class="day === null ? 'reading-heatmap__cell--out' : undefined"
            :style="{ gridColumn: column + 2, gridRow: row + 2 }"
            :data-level="day === null ? undefined : heatLevel(day.seconds, max)"
            :data-day="day?.day"
            :title="day === null ? undefined : tip(day)"
            aria-hidden="true"
          />
        </template>
      </div>
    </div>
    <div class="reading-heatmap__legend" aria-hidden="true">
      <span>{{ t('activity.reading.heatmap.less') }}</span>
      <span
        v-for="level in HEATMAP_LEVELS + 1"
        :key="level"
        class="reading-heatmap__cell"
        :data-level="level - 1"
      />
      <span>{{ t('activity.reading.heatmap.more') }}</span>
    </div>
  </div>
</template>

<style scoped>
.reading-heatmap__scroll {
  overflow-x: auto;
  padding-bottom: 4px;
}
.reading-heatmap__grid {
  display: grid;
  grid-template-columns: auto repeat(var(--weeks), 12px);
  grid-template-rows: auto repeat(7, 12px);
  gap: 3px;
  width: max-content;
}
.reading-heatmap__month,
.reading-heatmap__weekday {
  color: rgb(var(--v-theme-muted));
  font-size: 0.6875rem;
  line-height: 1;
  white-space: nowrap;
}
.reading-heatmap__month {
  grid-row: 1;
  padding-bottom: 4px;
}
.reading-heatmap__weekday {
  grid-column: 1;
  align-self: center;
  padding-inline-end: 6px;
}
.reading-heatmap__cell {
  display: block;
  width: 12px;
  height: 12px;
  border-radius: 3px;
  background: rgb(var(--v-theme-track));
}
.reading-heatmap__cell--out {
  background: transparent;
}
.reading-heatmap__cell[data-level='1'] {
  background: rgba(var(--v-theme-primary), 0.3);
}
.reading-heatmap__cell[data-level='2'] {
  background: rgba(var(--v-theme-primary), 0.5);
}
.reading-heatmap__cell[data-level='3'] {
  background: rgba(var(--v-theme-primary), 0.75);
}
.reading-heatmap__cell[data-level='4'] {
  background: rgb(var(--v-theme-primary));
}
.reading-heatmap__legend {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 3px;
  margin-top: 8px;
  color: rgb(var(--v-theme-muted));
  font-size: 0.6875rem;
}
.reading-heatmap__legend > span:first-child {
  margin-inline-end: 4px;
}
.reading-heatmap__legend > span:last-child {
  margin-inline-start: 4px;
}
</style>
