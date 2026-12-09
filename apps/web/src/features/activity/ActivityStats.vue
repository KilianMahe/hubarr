<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglet Statistiques de la page Activité : recalculées par Hubarr sur
// l'historique fusionné et dédoublonné des sources (serveur filtré), sur la
// semaine, le mois ou l'année, pour un spectateur ou tous. Six tuiles
// (lectures, temps de visionnage, spectateurs, part transcodée, pic de
// lectures simultanées, jour le plus chargé), lectures par jour (par semaine
// sur l'année), par heure, par jour de la semaine (films / épisodes), clients,
// pic simultané par jour, spectateurs, modes de lecture et classements.
import { ACTIVITY_PERIODS, type ActivityPeriod, type Chart } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import StatTile from '../../components/ds/StatTile.vue';
import ChartCard from './ChartCard.vue';
import SourcesDownAlert from './SourcesDownAlert.vue';
import WatchRankCard from './WatchRankCard.vue';
import { durationLabel, hubApi } from './activity-api';
import { useActivityServer } from './activity-hub';
import { TRACEARR_USER_ROUTE } from './activity-nav';
import { dayOf, localizeChart, type StatsChartKind } from './stats-charts';

const { t, locale } = useI18n();
const { param } = useActivityServer();
const period = ref<ActivityPeriod>('month');
const user = ref('');

const query = useQuery({
  queryKey: computed(() => ['activity', 'stats', period.value, param.value ?? '', user.value]),
  queryFn: ({ signal }) =>
    hubApi.stats(period.value, param.value, user.value === '' ? undefined : user.value, signal),
  staleTime: 60_000,
  retry: false,
});
const data = computed(() => query.data.value);

const plays = (count: number) => t('media_server.stats.plays', { count });
const hours = (ms: number) => durationLabel(Math.round(ms / 1000));
const tiles = computed(() => {
  const d = data.value;
  const day = d?.busiestDay ? dayOf(d.busiestDay.date) : null;
  return [
    { key: 'plays', value: d?.totals.plays ?? '—' },
    { key: 'watch_time', value: d ? hours(d.totals.watchTimeMs) : '—' },
    { key: 'viewers', value: d?.totals.viewers ?? '—' },
    {
      key: 'transcoded',
      value:
        d?.totals.transcodePercent === null || d === undefined
          ? '—'
          : `${d.totals.transcodePercent} %`,
    },
    { key: 'peak', value: d?.totals.peakConcurrent ?? '—' },
    {
      key: 'busiest_day',
      value:
        day === null
          ? '—'
          : new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short' }).format(day),
      detail: d?.busiestDay ? plays(d.busiestDay.plays) : undefined,
    },
  ];
});

const labels = computed(() => ({
  locale: locale.value,
  weekday: (index: number) => t(`calendar.weekdays.short.${index}`),
  series: (name: string) =>
    ['movies', 'episodes', 'other', 'plays', 'peak'].includes(name)
      ? t(`media_server.stats.series.${name}`)
      : name,
}));
const chart = (kind: StatsChartKind): Chart | undefined => {
  const source = data.value?.[kind];
  return source === undefined ? undefined : localizeChart(source, kind, labels.value);
};
const streams = (count: number) => t('tracearr.charts.tip.streams', { count });
const hourTip = (label: string) => t('media_server.stats.hour', { hour: label });
const charts = computed(() =>
  (
    [
      ['daily', 12, plays],
      ['hours', 6, plays],
      ['weekdays', 6, plays],
      ['platforms', 6, plays],
      ['concurrent', 6, streams],
      ['byUser', 6, plays],
    ] as const
  ).map(([kind, cols, tip]) => ({ kind, cols, tip, chart: chart(kind) })),
);
const quality = computed(() => {
  const q = data.value?.quality;
  if (q === undefined) return [];
  const total = q.directPlay + q.directStream + q.transcode;
  if (total === 0) return [];
  return (
    [
      ['directPlay', 'dashboard.plex.decision.direct_play', 'success'],
      ['directStream', 'dashboard.plex.decision.direct_stream', 'info'],
      ['transcode', 'dashboard.plex.decision.transcode', 'warning'],
    ] as const
  ).map(([key, label, color]) => ({
    key,
    label,
    color,
    count: q[key],
    percent: Math.round((q[key] / total) * 100),
  }));
});
const rankings = computed(() => {
  const d = data.value;
  return [
    { key: 'users', items: d?.topUsers ?? [] },
    { key: 'movies', items: d?.topMovies ?? [] },
    { key: 'shows', items: d?.topShows ?? [] },
    { key: 'clients', items: d?.topClients ?? [] },
  ];
});
const userLink = (item: { userKey: string | null }) =>
  item.userKey !== null ? { name: TRACEARR_USER_ROUTE.name, params: { key: item.userKey } } : null;
const users = computed(() => [
  { value: '', title: t('media_server.stats.all_users') },
  ...(data.value?.users ?? []).map((entry) => ({ value: entry.id, title: entry.name })),
]);
const periods = computed(() =>
  ACTIVITY_PERIODS.map((value) => ({ value, label: t(`activity.period_short.${value}`) })),
);
const loading = computed(() => query.isPending.value);
</script>

<template>
  <section data-test="activity-stats">
    <div class="stats-head">
      <h2 class="stats-head__title">{{ t('activity.nav.stats') }}</h2>
      <div class="stats-head__filters">
        <SegmentedControl
          v-model="period"
          :aria-label="t('activity.range')"
          :options="periods"
          data-test="activity-stats-period"
        />
        <v-filter-select
          v-model="user"
          :items="users"
          :aria-label="t('media_server.stats.user')"
          density="compact"
          variant="outlined"
          hide-details
          class="stats-head__user"
          data-test="activity-stats-user"
        />
      </div>
    </div>
    <v-progress-linear v-if="query.isFetching.value" indeterminate color="primary" class="mb-2" />
    <SourcesDownAlert :states="data?.sources" />
    <v-alert
      v-if="data?.truncated"
      type="info"
      variant="tonal"
      density="compact"
      class="mb-3"
      data-test="activity-stats-truncated"
      >{{ t('watch_summary.truncated') }}</v-alert
    >
    <div class="activity-tiles mb-4" data-test="activity-stats-tiles">
      <StatTile
        v-for="tile in tiles"
        :key="tile.key"
        :value="tile.value"
        :detail="tile.detail"
        :label="t(`activity.hub.stats_tiles.${tile.key}`)"
        :data-tile="tile.key"
        dense
        wrap
      />
    </div>
    <v-row density="compact" class="mb-2">
      <v-col v-for="item in charts" :key="item.kind" cols="12" :lg="item.cols">
        <ChartCard
          :title="
            t(
              `activity.hub.chart.${item.kind}${item.kind === 'daily' && period === 'year' ? '_weekly' : ''}`,
            )
          "
          :chart="item.chart"
          :loading="loading"
          :empty-text="t('media_server.stats.empty')"
          :tip-value="item.tip"
          :tip-category="item.kind === 'hours' ? hourTip : undefined"
          :data-test="`activity-stats-${item.kind}`"
        />
      </v-col>
      <v-col v-if="quality.length > 0" cols="12" lg="6">
        <v-card variant="flat" border class="h-100" data-test="activity-stats-quality">
          <v-card-title class="text-title-small">{{ t('tracearr.section.quality') }}</v-card-title>
          <v-card-text>
            <div v-for="item in quality" :key="item.key" class="mb-2">
              <div class="d-flex text-body-small">
                <span>{{ t(item.label) }}</span><v-spacer /><span class="num"
                  >{{ item.count }} ({{ item.percent }} %)</span
                >
              </div>
              <v-progress-linear
                :model-value="item.percent"
                :color="item.color"
                bg-color="track"
                bg-opacity="1"
                height="6"
                rounded
              />
            </div>
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>
    <div class="activity-stats__ranks">
      <WatchRankCard
        v-for="ranking in rankings"
        :key="ranking.key"
        :title="t(`watch_summary.top.${ranking.key}`)"
        :items="ranking.items"
        :link-of="userLink"
        :data-test="`activity-stats-top-${ranking.key}`"
      />
    </div>
  </section>
</template>

<style scoped>
.activity-stats__ranks {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
}
</style>
