<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglet « Mon BookOrbit » de la page Activité (#527) : statistiques de
// lecture et d'écoute du compte, lues avec sa clé BookOrbit personnelle
// (bibliothèques de la clé). Six tuiles (aujourd'hui, 7 derniers jours et tendance, série de
// jours et record, jours lus sur l'année, livres terminés et en cours,
// avancement moyen), lecture par jour des 30 derniers jours, puis la carte de
// chaleur de l'année. Sans aucune lecture sur l'année : un état vide.
import type { Chart } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import StatTile from '../../components/ds/StatTile.vue';
import ChartCard from './ChartCard.vue';
import ReadingHeatmap from './ReadingHeatmap.vue';
import { durationLabel } from './activity-api';
import { useReadingStats, weekTrend } from './reading-stats';

/** Jours de l'histogramme. */
const DAILY_DAYS = 30;

const { t, locale } = useI18n();
const query = useReadingStats();
const data = computed(() => query.data.value);

const tiles = computed(() => {
  const d = data.value;
  const trend = d === undefined ? null : weekTrend(d.weekSeconds, d.previousWeekSeconds);
  return [
    { key: 'today', value: d ? durationLabel(d.todaySeconds) : '—' },
    {
      key: 'week',
      value: d ? durationLabel(d.weekSeconds) : '—',
      detail:
        trend === null
          ? undefined
          : t('activity.reading.tiles.trend', { percent: trend > 0 ? `+${trend}` : trend }),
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
  data.value === undefined
    ? ''
    : t('activity.reading.heatmap.label', {
        count: data.value.activeDays,
        longest: data.value.longestStreak,
      }),
);
</script>

<template>
  <section data-test="activity-reading">
    <div class="stats-head">
      <h2 class="stats-head__title">{{ t('activity.nav.mine_bookorbit') }}</h2>
      <span class="text-body-small text-muted">{{ t('activity.reading.scope') }}</span>
    </div>
    <v-progress-linear v-if="query.isFetching.value" indeterminate color="primary" class="mb-2" />
    <v-alert
      v-if="query.isError.value"
      type="error"
      variant="tonal"
      density="compact"
      class="mb-3"
      data-test="activity-reading-error"
      >{{ t('activity.reading.error') }}</v-alert
    >
    <template v-else-if="data && data.activeDays === 0">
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
      <v-row density="compact">
        <v-col cols="12">
          <ChartCard
            :title="t('activity.reading.daily', { days: DAILY_DAYS })"
            :chart="daily"
            :loading="query.isPending.value"
            :empty-text="t('activity.reading.empty')"
            :tip-value="minutes"
            data-test="activity-reading-daily"
          />
        </v-col>
        <v-col cols="12">
          <v-card variant="flat" border data-test="activity-reading-year">
            <v-card-title class="text-title-small">{{ t('activity.reading.year') }}</v-card-title>
            <v-card-text>
              <v-progress-linear v-if="query.isPending.value" indeterminate color="service" />
              <ReadingHeatmap v-else-if="data" :days="data.days" :label="heatmapLabel" />
            </v-card-text>
          </v-card>
        </v-col>
      </v-row>
    </template>
  </section>
</template>
