<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglet Statistiques de Plex (lot 26.2), tiré de son historique (sans
// Tautulli) : période 7/30/90 jours et utilisateur, quatre tuiles (film,
// série, utilisateur les plus vus, jour le plus chargé), lectures par jour de
// la semaine (films / épisodes, comme Tautulli), par jour, par heure et par
// utilisateur. L'historique ne porte ni la plateforme ni le mode de lecture :
// pas de graphique des clients.
import { WATCH_SUMMARY_RANGES, type Chart, type WatchSummaryRange } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import ChartCard from './ChartCard.vue';
import TopTiles from './TopTiles.vue';
import { durationLabel, plexStatsApi } from './activity-api';
import { dayOf, localizeChart, type StatsChartKind } from './media-server-stats';

const { t, locale } = useI18n();
const range = ref<WatchSummaryRange>(30);
const user = ref('');

const query = useQuery({
  queryKey: computed(() => ['plex', 'stats', range.value, user.value]),
  queryFn: ({ signal }) => plexStatsApi(range.value, user.value, signal),
  staleTime: 60_000,
  retry: false,
});
const data = computed(() => query.data.value);

const plays = (count: number) => t('media_server.stats.plays', { count });
const detail = (item: { plays: number; watchTimeMs: number } | null | undefined) =>
  item ? `${plays(item.plays)} · ${durationLabel(Math.round(item.watchTimeMs / 1000))}` : undefined;
const tiles = computed(() => {
  const d = data.value;
  const day = d?.busiestDay ? dayOf(d.busiestDay.date) : null;
  return [
    { key: 'movie', label: 'activity.tiles.top_movie', item: d?.topMovie },
    { key: 'show', label: 'activity.tiles.top_show', item: d?.topShow },
    { key: 'user', label: 'activity.tiles.top_user', item: d?.topUser },
  ]
    .map((tile) => ({
      key: tile.key,
      label: t(tile.label),
      value: tile.item?.label ?? null,
      detail: detail(tile.item),
    }))
    .concat({
      key: 'day',
      label: t('media_server.stats.busiest_day'),
      value:
        day === null
          ? null
          : new Intl.DateTimeFormat(locale.value, {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
            }).format(day),
      detail: d?.busiestDay ? plays(d.busiestDay.plays) : undefined,
    });
});

const labels = computed(() => ({
  locale: locale.value,
  weekday: (index: number) => t(`calendar.weekdays.short.${index}`),
  series: (name: string) =>
    ['movies', 'episodes', 'plays'].includes(name) ? t(`media_server.stats.series.${name}`) : name,
}));
const chart = (kind: StatsChartKind): Chart | undefined => {
  const source = data.value?.[kind];
  return source === undefined ? undefined : localizeChart(source, kind, labels.value);
};
const charts = computed(() =>
  (
    [
      ['daily', 12],
      ['hours', 6],
      ['byUser', 6],
    ] as const
  ).map(([kind, cols]) => ({ kind, cols, chart: chart(kind) })),
);
const weekdays = computed(() => chart('weekdays'));
const hourTip = (label: string) => t('media_server.stats.hour', { hour: label });
const users = computed(() => [
  { value: '', title: t('media_server.stats.all_users') },
  ...(data.value?.users ?? []).map((entry) => ({ value: entry.id, title: entry.name })),
]);
const loading = computed(() => query.isPending.value);
</script>

<template>
  <section data-test="plex-stats">
    <div class="stats-head">
      <h2 class="stats-head__title">{{ t('media_server.nav.stats') }}</h2>
      <div class="stats-head__filters">
        <SegmentedControl
          v-model="range"
          :aria-label="t('activity.range')"
          :options="
            WATCH_SUMMARY_RANGES.map((value) => ({
              value,
              label: t(`activity.range_short.${value}`),
            }))
          "
          data-test="plex-stats-range"
        />
        <v-filter-select
          v-model="user"
          :items="users"
          :aria-label="t('media_server.stats.user')"
          density="compact"
          variant="outlined"
          hide-details
          class="stats-head__user"
          data-test="plex-stats-user"
        />
      </div>
    </div>
    <v-progress-linear v-if="query.isFetching.value" indeterminate color="service" class="mb-2" />
    <v-alert
      v-if="data && !data.available"
      type="warning"
      variant="tonal"
      density="compact"
      class="mb-3"
      data-test="plex-stats-unavailable"
      >{{ t('watch_summary.unavailable') }}</v-alert
    >
    <v-alert
      v-if="data?.truncated"
      type="info"
      variant="tonal"
      density="compact"
      class="mb-3"
      data-test="plex-stats-truncated"
      >{{ t('watch_summary.truncated') }}</v-alert
    >
    <TopTiles :tiles="tiles" class="mb-4" data-test="plex-stats-tiles" />
    <ChartCard
      :title="t('activity.weekdays')"
      :chart="weekdays"
      :loading="loading"
      :empty-text="t('media_server.stats.empty')"
      :tip-value="plays"
      class="mb-4"
      data-test="plex-stats-weekdays"
    />
    <v-row density="compact" class="mb-2">
      <v-col v-for="item in charts" :key="item.kind" cols="12" :lg="item.cols">
        <ChartCard
          :title="t(`media_server.stats.chart.${item.kind}`)"
          :chart="item.chart"
          :loading="loading"
          :empty-text="t('media_server.stats.empty')"
          :tip-value="plays"
          :tip-category="item.kind === 'hours' ? hourTip : undefined"
          :data-test="`plex-stats-${item.kind}`"
        />
      </v-col>
    </v-row>
    <p class="text-body-small text-muted" data-test="plex-stats-note">
      {{ t('media_server.estimated') }}
    </p>
  </section>
</template>
