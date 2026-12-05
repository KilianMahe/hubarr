<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte mois du calendrier (design/refonte/DESIGN.md §4 Calendrier) : grille
// à points, conçue pour 1 000+ sorties par mois. Une case ne montre aucun
// titre : un point par type présent (films, épisodes, albums, livres) et l'étiquette
// « Nouv. saison » ; le détail est dans l'`aria-label` et la liste du jour.
// Chaque case est un vrai bouton (`aria-pressed` : jour choisi).
import type { CalendarEvent } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { msCalendarToday, msChevronLeft, msChevronRight } from '../../components/symbols';
import { dayHeading, monthGrid, summarize, type CalendarColors } from './calendar-api';

const props = defineProps<{
  /** Premier jour du mois affiché (« AAAA-MM-01 »). */
  month: string;
  selected: string;
  today: string;
  days: ReadonlyMap<string, CalendarEvent[]>;
  colors: CalendarColors;
  /** Légende des albums (Lidarr lisible, lot 35c). */
  showAlbums?: boolean;
  /** Légende des livres (Chaptarr lisible, lot 36c). */
  showBooks?: boolean;
}>();
const emit = defineEmits<{ select: [day: string]; shift: [delta: -1 | 1]; today: [] }>();
const { t, locale } = useI18n();
const { smAndDown } = useDisplay();

const year = computed(() => Number(props.month.slice(0, 4)));
const monthIndex = computed(() => Number(props.month.slice(5, 7)) - 1);
const title = computed(() => `${t(`calendar.months.full.${monthIndex.value}`)} ${year.value}`);
const weekdays = computed(() =>
  Array.from({ length: 7 }, (_, i) =>
    t(`calendar.weekdays.${smAndDown.value ? 'narrow' : 'short'}.${i}`),
  ),
);
const cells = computed(() =>
  monthGrid(year.value, monthIndex.value).map((cell) => {
    const summary = summarize(props.days.get(cell.day) ?? []);
    const parts = [dayHeading(cell.day, locale.value)];
    if (summary.films + summary.episodes + summary.albums + summary.books === 0) {
      parts.push(t('calendar.day.empty'));
    }
    if (summary.films > 0) parts.push(t('calendar.day.films', { count: summary.films }));
    if (summary.albums > 0) parts.push(t('calendar.day.albums', { count: summary.albums }));
    if (summary.books > 0) parts.push(t('calendar.day.books', { count: summary.books }));
    if (summary.episodes > 0) parts.push(t('calendar.day.episodes', { count: summary.episodes }));
    if (summary.premiere) parts.push(t('calendar.legend.premiere_hint'));
    return { ...cell, summary, label: parts.join(', ') };
  }),
);
</script>

<template>
  <v-card class="cal-month" data-test="calendar-month">
    <div class="cal-month__head">
      <h2 class="cal-month__title" data-test="calendar-heading">{{ title }}</h2>
      <v-btn
        v-if="smAndDown"
        :icon="msCalendarToday"
        variant="text"
        :aria-label="t('calendar.nav.today')"
        :title="t('calendar.nav.today')"
        data-test="calendar-today"
        @click="emit('today')"
      />
      <v-btn
        v-else
        variant="outlined"
        size="small"
        data-test="calendar-today"
        @click="emit('today')"
        >{{ t('calendar.nav.today') }}</v-btn
      >
      <v-btn
        :icon="msChevronLeft"
        :variant="smAndDown ? 'text' : 'outlined'"
        size="small"
        :aria-label="t('calendar.nav.prev')"
        data-test="calendar-prev"
        @click="emit('shift', -1)"
      />
      <v-btn
        :icon="msChevronRight"
        :variant="smAndDown ? 'text' : 'outlined'"
        size="small"
        :aria-label="t('calendar.nav.next')"
        data-test="calendar-next"
        @click="emit('shift', 1)"
      />
    </div>

    <div class="cal-grid" role="group" :aria-label="title">
      <div v-for="(name, i) in weekdays" :key="i" class="cal-grid__weekday" aria-hidden="true">
        {{ name }}
      </div>
      <button
        v-for="cell in cells"
        :key="cell.day"
        type="button"
        class="cal-cell"
        :class="{
          'cal-cell--other': !cell.inMonth,
          'cal-cell--today': cell.day === today,
          'cal-cell--selected': cell.day === selected,
        }"
        :aria-label="cell.label"
        :aria-pressed="cell.day === selected"
        :aria-current="cell.day === today ? 'date' : undefined"
        :data-day="cell.day"
        data-test="calendar-cell"
        @click="emit('select', cell.day)"
      >
        <span
          v-if="cell.summary.premiere && !smAndDown"
          class="cal-cell__premiere"
          aria-hidden="true"
          >{{ t('calendar.legend.premiere') }}</span
        >
        <span class="cal-cell__number mono" aria-hidden="true">{{
          Number(cell.day.slice(8, 10))
        }}</span>
        <span class="cal-cell__dots" aria-hidden="true">
          <span
            v-if="cell.summary.films > 0"
            class="cal-dot"
            data-kind="film"
            :style="{ background: colors.film }"
          />
          <span
            v-if="cell.summary.episodes > 0"
            class="cal-dot"
            data-kind="episode"
            :style="{ background: colors.episode }"
          />
          <span
            v-if="cell.summary.albums > 0"
            class="cal-dot"
            data-kind="album"
            :style="{ background: colors.album }"
          />
          <span
            v-if="cell.summary.books > 0"
            class="cal-dot"
            data-kind="book"
            :style="{ background: colors.book }"
          />
        </span>
      </button>
    </div>

    <div class="cal-legend text-muted" data-test="calendar-legend">
      <span class="cal-legend__item"
        ><span class="cal-dot" :style="{ background: colors.film }" />{{
          t('calendar.legend.film')
        }}</span
      >
      <span class="cal-legend__item"
        ><span class="cal-dot" :style="{ background: colors.episode }" />{{
          t('calendar.legend.episode')
        }}</span
      >
      <span v-if="showAlbums" class="cal-legend__item"
        ><span class="cal-dot" :style="{ background: colors.album }" />{{
          t('calendar.legend.album')
        }}</span
      >
      <span v-if="showBooks" class="cal-legend__item"
        ><span class="cal-dot" :style="{ background: colors.book }" />{{
          t('calendar.legend.book')
        }}</span
      >
      <span v-if="!smAndDown" class="cal-legend__item"
        ><span class="cal-cell__premiere cal-cell__premiere--inline">{{
          t('calendar.legend.premiere')
        }}</span
        >{{ t('calendar.legend.premiere_hint') }}</span
      >
    </div>
  </v-card>
</template>

<style scoped>
.cal-month {
  padding: 20px;
}
.cal-month__head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
}
.cal-month__title {
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
  font-size: 1.25rem;
  font-weight: 600;
  letter-spacing: -0.01em;
}
.cal-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 6px;
}
.cal-grid__weekday {
  padding-bottom: 4px;
  color: rgb(var(--v-theme-faint));
  font-size: 0.75rem;
  text-align: center;
}
.cal-cell {
  position: relative;
  display: block;
  /* Largeur explicite : avec `aspect-ratio`, un élément de grille ne s'étire
     pas sur sa colonne et prendrait 68 px × 6/5, plus large qu'elle (#270). */
  width: 100%;
  /* Cases proportionnelles : 68 px de haut à la largeur de la maquette (1440 px),
     plus grandes sur un grand écran. */
  min-height: 68px;
  aspect-ratio: 6 / 5;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 10px;
  background: rgb(var(--v-theme-surface-alt));
  color: rgb(var(--v-theme-subtle));
  font: inherit;
  cursor: pointer;
}
.cal-cell:hover {
  border-color: rgb(var(--v-theme-control));
}
.cal-cell:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}
/* Hors du mois : fond de la barre latérale, plus discret. */
.cal-cell--other {
  background: rgb(var(--v-theme-sidebar));
  color: rgb(var(--v-theme-faint));
}
.cal-cell--today .cal-cell__number {
  color: rgb(var(--v-theme-primary));
  font-weight: 600;
}
/* Jour choisi (listé à côté ou dessous) : fond accent, bordure accent. */
.cal-cell--selected,
.cal-cell--selected:hover {
  border-color: rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-accent-soft));
  color: rgb(var(--v-theme-on-surface));
}
.cal-cell__number {
  position: absolute;
  top: 6px;
  right: 9px;
  font-size: 0.8125rem;
}
.cal-cell__premiere {
  position: absolute;
  top: 5px;
  left: 6px;
  max-width: calc(100% - 28px);
  color: rgb(var(--v-theme-info));
  font-size: 10px;
  font-weight: 600;
  line-height: 1.1;
  text-align: start;
}
.cal-cell__premiere--inline {
  position: static;
  margin-right: 6px;
}
.cal-cell__dots {
  position: absolute;
  right: 0;
  bottom: 8px;
  left: 0;
  display: flex;
  justify-content: center;
  gap: 3px;
}
.cal-dot {
  display: inline-block;
  flex: none;
  width: 7px;
  height: 7px;
  border-radius: 50%;
}
.cal-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 20px;
  margin-top: 16px;
  font-size: 0.75rem;
}
.cal-legend__item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
/* Mobile (§4 bis) : cases de 44 px, numéro centré, points de 5 px. */
@media (max-width: 959px) {
  .cal-month {
    padding: 16px 12px;
  }
  .cal-month__head {
    gap: 0;
    margin-bottom: 8px;
    padding-left: 4px;
  }
  .cal-grid {
    gap: 4px;
  }
  .cal-cell {
    min-height: 0;
    height: 44px;
    aspect-ratio: auto;
    border-radius: 8px;
  }
  .cal-cell__number {
    top: 5px;
    right: 0;
    left: 0;
    text-align: center;
  }
  .cal-cell__dots {
    bottom: 6px;
  }
  .cal-cell__dots .cal-dot {
    width: 5px;
    height: 5px;
  }
}
</style>
