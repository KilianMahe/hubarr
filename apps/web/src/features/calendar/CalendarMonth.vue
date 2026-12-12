<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte du mois du calendrier (design/cinema/DESIGN.md §4 Calendrier,
// `PC-Calendrier`, `B2-Agenda`) : grille à points, conçue pour 1 000+ sorties
// par mois. Une case ne montre aucun titre : numéro centré, un point par type
// présent (films, épisodes, albums, livres, tomes Audible) et l'étiquette « Nouv. saison »
// au-dessus du numéro, sur toutes les tailles (#319) ; le détail est dans
// l'`aria-label` et la liste du jour. Chaque case est un vrai bouton
// (`aria-pressed` : jour choisi, `aria-current` : aujourd'hui). Cases de 68 px
// sur PC et de 44 px sur mobile (zone tactile) ; une rangée qui porte une
// « Nouv. saison » s'agrandit sur mobile pour que l'étiquette tienne sur deux
// lignes sans chevaucher le numéro.
import type { CalendarEvent } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { msCalendarToday, msChevronLeft, msChevronRight } from '../../components/symbols';
import { dayHeading, monthGrid, summarize, type CalendarColors } from './calendar-api';

const props = withDefaults(
  defineProps<{
    /** Premier jour du mois affiché (« AAAA-MM-01 »). */
    month: string;
    selected: string;
    today: string;
    days: ReadonlyMap<string, CalendarEvent[]>;
    colors: CalendarColors;
    /** Légende des films (Radarr lisible ; vrai par défaut). */
    showFilms?: boolean;
    /** Légende des épisodes (Sonarr lisible ; vrai par défaut). */
    showEpisodes?: boolean;
    /** Légende des albums (Lidarr lisible, lot 35c). */
    showAlbums?: boolean;
    /** Légende des livres (Chaptarr lisible, lot 36c). */
    showBooks?: boolean;
    /** Légende des tomes Audible (suivis du compte, #460). */
    showAudible?: boolean;
  }>(),
  { showFilms: true, showEpisodes: true, showAlbums: false, showBooks: false, showAudible: false },
);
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
    if (summary.films + summary.episodes + summary.albums + summary.books + summary.audible === 0) {
      parts.push(t('calendar.day.empty'));
    }
    if (summary.films > 0) parts.push(t('calendar.day.films', { count: summary.films }));
    if (summary.albums > 0) parts.push(t('calendar.day.albums', { count: summary.albums }));
    if (summary.books > 0) parts.push(t('calendar.day.books', { count: summary.books }));
    if (summary.audible > 0) parts.push(t('calendar.day.audible', { count: summary.audible }));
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
        variant="outlined"
        :aria-label="t('calendar.nav.today')"
        :title="t('calendar.nav.today')"
        data-test="calendar-today"
        @click="emit('today')"
      />
      <v-btn v-else variant="outlined" data-test="calendar-today" @click="emit('today')">{{
        t('calendar.nav.today')
      }}</v-btn>
      <v-btn
        :icon="msChevronLeft"
        variant="outlined"
        :aria-label="t('calendar.nav.prev')"
        :title="t('calendar.nav.prev')"
        data-test="calendar-prev"
        @click="emit('shift', -1)"
      />
      <v-btn
        :icon="msChevronRight"
        variant="outlined"
        :aria-label="t('calendar.nav.next')"
        :title="t('calendar.nav.next')"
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
          'cal-cell--premiere': cell.summary.premiere,
        }"
        :aria-label="cell.label"
        :aria-pressed="cell.day === selected"
        :aria-current="cell.day === today ? 'date' : undefined"
        :data-day="cell.day"
        data-test="calendar-cell"
        @click="emit('select', cell.day)"
      >
        <span
          v-if="cell.summary.premiere"
          class="cal-cell__premiere"
          aria-hidden="true"
          data-test="calendar-cell-premiere"
          >{{ t('calendar.legend.premiere') }}</span
        >
        <span class="cal-cell__number num" aria-hidden="true">{{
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
          <span
            v-if="cell.summary.audible > 0"
            class="cal-dot"
            data-kind="audible"
            :style="{ background: colors.audible }"
          />
        </span>
      </button>
    </div>

    <div class="cal-legend text-muted" data-test="calendar-legend">
      <span v-if="showFilms" class="cal-legend__item"
        ><span class="cal-dot" :style="{ background: colors.film }" />{{
          t('calendar.legend.film')
        }}</span
      >
      <span v-if="showEpisodes" class="cal-legend__item"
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
      <span v-if="showAudible" class="cal-legend__item"
        ><span class="cal-dot" :style="{ background: colors.audible }" />{{
          t('calendar.legend.audible')
        }}</span
      >
      <span class="cal-legend__item" data-test="calendar-legend-premiere"
        ><span class="cal-legend__premiere">{{ t('calendar.legend.premiere') }}</span
        >{{ t('calendar.legend.premiere_hint') }}</span
      >
    </div>
  </v-card>
</template>

<style scoped>
/* Carte du mois : rayon 24 (carte commune), padding 20 / 12. */
.cal-month {
  padding: 20px;
}
.cal-month__head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 48px;
  margin-bottom: 12px;
}
.cal-month__title {
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
  font-family: var(--hb-font-heading);
  font-size: 22px;
  font-weight: 700;
  line-height: 1.2;
}
.cal-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 8px;
}
.cal-grid__weekday {
  color: rgb(var(--v-theme-muted));
  font-size: 13px;
  font-weight: 700;
  text-align: center;
}
/* Case : numéro centré, points dessous. Fond `surface-alt` dans le mois,
   transparente et atténuée hors du mois. */
.cal-cell {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  box-sizing: border-box;
  width: 100%;
  height: 68px;
  padding: 0 2px;
  border: 2px solid transparent;
  border-radius: 16px;
  background: rgb(var(--v-theme-surface-alt));
  color: rgb(var(--v-theme-on-surface));
  font: inherit;
  cursor: pointer;
}
.cal-cell:hover {
  border-color: rgb(var(--v-theme-bar-2));
}
.cal-cell:focus-visible {
  outline: var(--hb-focus-ring);
  outline-offset: 2px;
}
.cal-cell--other {
  background: transparent;
  color: rgb(var(--v-theme-muted));
  opacity: 0.5;
}
/* Aujourd'hui : numéro en `info`, 800 (repère gardé quand un autre jour est
   choisi) ; jour choisi : bordure `primary` en plus. */
.cal-cell--today .cal-cell__number,
.cal-cell--selected .cal-cell__number {
  color: rgb(var(--v-theme-info));
  font-weight: 800;
}
.cal-cell--selected,
.cal-cell--selected:hover {
  border-color: rgb(var(--v-theme-primary));
}
.cal-cell__number {
  font-size: 16px;
  font-weight: 600;
  line-height: 1.2;
}
/* « Nouv. saison » : au-dessus du numéro, 10 px `info`. */
.cal-cell__premiere {
  position: absolute;
  top: 4px;
  right: 2px;
  left: 2px;
  overflow: hidden;
  color: rgb(var(--v-theme-info));
  font-size: 10px;
  font-weight: 700;
  line-height: 1.1;
  text-align: center;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.cal-cell--premiere .cal-cell__number {
  margin-top: 10px;
}
.cal-cell__dots {
  display: flex;
  justify-content: center;
  gap: 4px;
  height: 7px;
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
  gap: 8px 16px;
  margin-top: 14px;
  font-size: 12px;
}
.cal-legend__item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.cal-legend .cal-dot {
  width: 8px;
  height: 8px;
}
.cal-legend__premiere {
  color: rgb(var(--v-theme-info));
  font-weight: 700;
}
/* Mobile : padding 12, tête de 44 px, cases de 44 px au rayon 12, numéro de
   14 px, points de 6 px. */
@media (max-width: 959px) {
  .cal-month {
    padding: 12px;
  }
  .cal-month__head {
    gap: 6px;
    min-height: 44px;
    margin-bottom: 8px;
    padding-left: 4px;
  }
  .cal-month__title {
    font-size: 18px;
  }
  /* Rangée des jours de la semaine à sa hauteur, puis rangées de 44 px au
     moins. */
  .cal-grid {
    grid-template-rows: auto;
    grid-auto-rows: minmax(44px, auto);
    gap: 6px;
  }
  .cal-grid__weekday {
    font-size: 12px;
  }
  .cal-cell {
    gap: 3px;
    height: auto;
    min-height: 44px;
    border-radius: 12px;
  }
  .cal-cell__number {
    font-size: 14px;
  }
  .cal-cell__dots {
    gap: 3px;
    height: 6px;
  }
  .cal-cell__dots .cal-dot {
    width: 6px;
    height: 6px;
  }
  /* Étiquette dans le flux, sur deux lignes (« Nouv. / saison »). */
  .cal-cell--premiere {
    padding: 4px 2px;
  }
  .cal-cell__premiere {
    position: static;
    font-size: 9px;
    line-height: 1.05;
    white-space: normal;
  }
  .cal-cell--premiere .cal-cell__number {
    margin-top: 0;
  }
}
</style>
