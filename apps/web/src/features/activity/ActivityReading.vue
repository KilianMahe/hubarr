<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglet « Mon BookOrbit » de la page Activité (#527) : statistiques de
// lecture et d'écoute du compte, lues avec sa clé BookOrbit personnelle
// (bibliothèques de la clé). D'abord le moment présent : six tuiles
// (aujourd'hui, 7 derniers jours et tendance, série de jours et record, jours
// lus sur un an, livres terminés et en cours, avancement moyen) et la lecture
// par jour des 30 derniers jours. Puis une période au choix (#578 : les 12
// derniers mois ou une année de lecture) : bilan (temps et tendance, livres
// terminés et objectif, jours lus, record), carte de chaleur, rythme
// (jour × heure), genres, abandons et durée des sessions. Ses livres (#579) :
// en cours et suite des séries sous le moment présent, historique et son
// bilan en fin d'onglet ; un livre ouvre sa fiche BookOrbit quand le compte
// peut lire le service. Sans aucune lecture : un état vide.
import { BOOKORBIT_ROLLING_PERIOD, type BookorbitPeriodKey, type Chart } from '@hubarr/shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useSessionStore } from '../../app/stores/session';
import StatTile from '../../components/ds/StatTile.vue';
import { bookorbitBookRoute } from '../bookorbit/library';
import ChartCard from './ChartCard.vue';
import ReadingGenres from './ReadingGenres.vue';
import ReadingHeatmap from './ReadingHeatmap.vue';
import ReadingHistory from './ReadingHistory.vue';
import ReadingNightstand from './ReadingNightstand.vue';
import ReadingRhythm from './ReadingRhythm.vue';
import ReadingSessions from './ReadingSessions.vue';
import ReadingStops from './ReadingStops.vue';
import ReadingUpNext from './ReadingUpNext.vue';
import { durationLabel } from './activity-api';
import { usePeriodStats, useReadingStats, weekTrend } from './reading-stats';

/** Jours de l'histogramme. */
const DAILY_DAYS = 30;

const { t, locale } = useI18n();
const router = useRouter();
const session = useSessionStore();
/** Fiche d'un livre : pages BookOrbit de la famille Livres, droit de lecture du service. */
const canOpen = computed(() => session.can('bookorbit', null, 'read'));
const openBook = (id: number) => void router.push(bookorbitBookRoute(id));
const query = useReadingStats();
const data = computed(() => query.data.value);
const period = ref<BookorbitPeriodKey>(BOOKORBIT_ROLLING_PERIOD);
const periodQuery = usePeriodStats(period);
const stats = computed(() => periodQuery.data.value);

/** Aucune lecture sur les 12 derniers mois ni sur une année passée. */
const empty = computed(() => data.value?.activeDays === 0 && (stats.value?.years.length ?? 1) <= 1);

const periods = computed(() => [
  { value: BOOKORBIT_ROLLING_PERIOD, title: t('activity.reading.period.rolling') },
  ...(stats.value?.years ?? []).map((year) => ({ value: String(year), title: String(year) })),
]);
const periodTitle = computed(
  () => periods.value.find((option) => option.value === period.value)?.title ?? period.value,
);

const trendText = (current: number, previous: number) => {
  const trend = weekTrend(current, previous);
  return trend === null ? undefined : `${trend > 0 ? '+' : ''}${String(trend)}`;
};

const tiles = computed(() => {
  const d = data.value;
  const trend = d === undefined ? undefined : trendText(d.weekSeconds, d.previousWeekSeconds);
  return [
    { key: 'today', value: d ? durationLabel(d.todaySeconds) : '—' },
    {
      key: 'week',
      value: d ? durationLabel(d.weekSeconds) : '—',
      detail:
        trend === undefined ? undefined : t('activity.reading.tiles.trend', { percent: trend }),
    },
    {
      key: 'streak',
      value: d ? t('activity.reading.days', { count: d.currentStreak }) : '—',
      detail: d ? t('activity.reading.tiles.record', { count: d.longestStreak }) : undefined,
    },
    { key: 'active_days', value: d?.activeDays ?? '—' },
    {
      key: 'completed',
      value: d?.books.completed ?? '—',
      detail: d
        ? t('activity.reading.tiles.in_progress', { count: d.books.inProgress })
        : undefined,
    },
    { key: 'progress', value: d ? `${Math.round(d.meanProgress)} %` : '—' },
  ];
});

const dayFormat = computed(
  () => new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'long', timeZone: 'UTC' }),
);
const dateLabel = (day: string) => dayFormat.value.format(new Date(`${day}T12:00:00Z`));

/** Bilan de la période. */
const summaryTiles = computed(() => {
  const s = stats.value?.summary;
  if (s === undefined) return [];
  const trend = trendText(s.totalSeconds, s.previousTotalSeconds);
  return [
    {
      key: 'total',
      value: durationLabel(s.totalSeconds),
      detail:
        trend === undefined ? undefined : t('activity.reading.summary.trend', { percent: trend }),
    },
    {
      key: 'finished',
      value: s.finished,
      detail:
        s.goalBooks === null
          ? undefined
          : s.goalReachedOn === null
            ? t('activity.reading.summary.goal', { count: s.goalBooks })
            : t('activity.reading.summary.goal_reached', { date: dateLabel(s.goalReachedOn) }),
    },
    {
      key: 'days_read',
      value: s.daysRead,
      detail: t('activity.reading.summary.days_elapsed', { count: s.daysElapsed }),
    },
    {
      key: 'longest',
      value: t('activity.reading.days', { count: s.longestStreak }),
      detail:
        s.longestStreakEnd === null
          ? undefined
          : t('activity.reading.summary.longest_end', { date: dateLabel(s.longestStreakEnd) }),
    },
  ];
});

const daily = computed<Chart | undefined>(() => {
  const d = data.value;
  if (d === undefined) return undefined;
  const days = d.days.slice(-DAILY_DAYS);
  const format = new Intl.DateTimeFormat(locale.value, {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
  return {
    categories: days.map((day) => format.format(new Date(`${day.day}T12:00:00Z`))),
    series: [
      {
        name: t('activity.reading.minutes'),
        data: days.map((day) => Math.round(day.seconds / 60)),
      },
    ],
  };
});
const minutes = (value: number) => durationLabel(value * 60);
const heatmapLabel = computed(() =>
  stats.value === undefined
    ? ''
    : t('activity.reading.heatmap.label', {
        period: periodTitle.value,
        count: stats.value.summary.daysRead,
        longest: stats.value.summary.longestStreak,
      }),
);
</script>

<template>
  <section data-test="activity-reading">
    <div class="stats-head">
      <h2 class="stats-head__title">{{ t('activity.nav.mine_bookorbit') }}</h2>
      <span class="text-body-small text-muted">{{ t('activity.reading.scope') }}</span>
    </div>
    <v-progress-linear
      v-if="query.isFetching.value || periodQuery.isFetching.value"
      indeterminate
      color="primary"
      class="mb-2"
    />
    <v-alert
      v-if="query.isError.value"
      type="error"
      variant="tonal"
      density="compact"
      class="mb-3"
      data-test="activity-reading-error"
      >{{ t('activity.reading.error') }}</v-alert
    >
    <template v-else-if="empty">
      <p class="text-center text-muted py-8" data-test="activity-reading-empty">
        {{ t('activity.reading.empty') }}
      </p>
    </template>
    <template v-else>
      <div class="activity-tiles mb-4" data-test="activity-reading-tiles">
        <StatTile
          v-for="tile in tiles"
          :key="tile.key"
          :value="tile.value"
          :detail="tile.detail"
          :label="t(`activity.reading.tiles.${tile.key}`)"
          :data-tile="tile.key"
          dense
          wrap
        />
      </div>
      <ChartCard
        :title="t('activity.reading.daily', { days: DAILY_DAYS })"
        :chart="daily"
        :loading="query.isPending.value"
        :empty-text="t('activity.reading.empty')"
        :tip-value="minutes"
        class="mb-4"
        data-test="activity-reading-daily"
      />
      <ReadingNightstand :can-open="canOpen" class="mb-4" @open="openBook" />
      <ReadingUpNext :can-open="canOpen" class="mb-2" @open="openBook" />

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
      <v-progress-linear
        v-if="periodQuery.isPending.value"
        indeterminate
        color="service"
        class="mb-4"
      />
      <v-alert
        v-else-if="periodQuery.isError.value"
        type="error"
        variant="tonal"
        density="compact"
        data-test="activity-reading-period-error"
        >{{ t('activity.reading.error') }}</v-alert
      >
      <template v-else-if="stats">
        <div class="activity-tiles activity-tiles--four mb-4" data-test="activity-reading-summary">
          <StatTile
            v-for="tile in summaryTiles"
            :key="tile.key"
            :value="tile.value"
            :detail="tile.detail"
            :label="t(`activity.reading.summary.${tile.key}`)"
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
                <ReadingHeatmap :key="stats.period.key" :days="stats.days" :label="heatmapLabel" />
              </v-card-text>
            </v-card>
          </v-col>
          <v-col cols="12" lg="6">
            <v-card variant="flat" border class="h-100" data-test="activity-reading-rhythm">
              <v-card-title class="text-title-small">{{
                t('activity.reading.rhythm.title')
              }}</v-card-title>
              <v-card-text><ReadingRhythm :cells="stats.rhythm" /></v-card-text>
            </v-card>
          </v-col>
          <v-col cols="12" lg="6">
            <v-card variant="flat" border class="h-100" data-test="activity-reading-sessions">
              <v-card-title class="text-title-small">{{
                t('activity.reading.sessions.title')
              }}</v-card-title>
              <v-card-text><ReadingSessions :sessions="stats.sessions" /></v-card-text>
            </v-card>
          </v-col>
          <v-col cols="12" lg="6">
            <v-card variant="flat" border class="h-100" data-test="activity-reading-genres">
              <v-card-title class="text-title-small">{{
                t('activity.reading.genres.title')
              }}</v-card-title>
              <v-card-text><ReadingGenres :genres="stats.genres" /></v-card-text>
            </v-card>
          </v-col>
          <v-col cols="12" lg="6">
            <v-card variant="flat" border class="h-100" data-test="activity-reading-stops">
              <v-card-title class="text-title-small">{{
                t('activity.reading.stops.title')
              }}</v-card-title>
              <v-card-text><ReadingStops :stops="stats.stops" /></v-card-text>
            </v-card>
          </v-col>
        </v-row>
      </template>
      <ReadingHistory :can-open="canOpen" class="mt-6" @open="openBook" />
    </template>
  </section>
</template>
