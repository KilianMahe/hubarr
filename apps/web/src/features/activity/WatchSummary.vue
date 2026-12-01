<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Résumé du visionnage (lot 8.1), commun à Tracearr et à Tautulli : période
// de 7, 30 ou 90 jours, quatre indicateurs (temps de visionnage, lectures,
// spectateurs, part transcodée) et quatre classements numérotés (spectateurs,
// films, séries, clients). Le serveur fait le calcul (`/api/<service>/summary`) ;
// un spectateur Tracearr mène à sa fiche.
import { WATCH_SUMMARY_RANGES, type WatchRankItem, type WatchSummaryRange } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import StatTile from '../../components/ds/StatTile.vue';
import { durationLabel, watchSummaryApi, type WatchSummaryService } from './activity-api';
import { TRACEARR_USER_ROUTE } from './tracearr-nav';

const props = defineProps<{ service: WatchSummaryService }>();
const { t } = useI18n();
const range = ref<WatchSummaryRange>(30);

const query = useQuery({
  queryKey: computed(() => [props.service, 'summary', range.value]),
  queryFn: ({ signal }) => watchSummaryApi(props.service, range.value, signal),
  staleTime: 60_000,
  retry: false,
});
const data = computed(() => query.data.value);

const hours = (ms: number) => durationLabel(Math.round(ms / 1000));
const tiles = computed(() => {
  const totals = data.value?.totals;
  return [
    { key: 'watch_time', value: totals ? hours(totals.watchTimeMs) : '—' },
    { key: 'plays', value: totals?.plays ?? '—' },
    { key: 'viewers', value: totals?.viewers ?? '—' },
    {
      key: 'transcoded',
      value:
        totals?.transcodePercent === null || totals?.transcodePercent === undefined
          ? '—'
          : `${totals.transcodePercent} %`,
    },
  ];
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
const userLink = (item: WatchRankItem) =>
  props.service === 'tracearr' && item.userKey !== null
    ? { name: TRACEARR_USER_ROUTE.name, params: { key: item.userKey } }
    : null;
const detail = (item: WatchRankItem) =>
  `${t('watch_summary.plays', { count: item.plays })} · ${hours(item.watchTimeMs)}`;
</script>

<template>
  <section class="mb-5" data-test="watch-summary" :data-service="service">
    <div class="d-flex align-center flex-wrap ga-2 mb-3">
      <h2 class="text-title-medium">{{ t('watch_summary.title') }}</h2>
      <v-spacer />
      <SegmentedControl
        v-model="range"
        :aria-label="t('activity.range')"
        :options="
          WATCH_SUMMARY_RANGES.map((value) => ({
            value,
            label: t(`activity.range_short.${value}`),
          }))
        "
        data-test="watch-summary-range"
      />
    </div>
    <v-progress-linear v-if="query.isFetching.value" indeterminate color="service" class="mb-2" />
    <v-alert
      v-if="data && !data.available"
      type="warning"
      variant="tonal"
      density="compact"
      class="mb-3"
      data-test="watch-summary-unavailable"
      >{{ t('watch_summary.unavailable') }}</v-alert
    >
    <div class="stat-grid mb-4" data-test="watch-summary-totals">
      <StatTile
        v-for="tile in tiles"
        :key="tile.key"
        :value="tile.value"
        :label="t(`watch_summary.tiles.${tile.key}`)"
        :data-tile="tile.key"
        dense
      />
    </div>
    <v-alert
      v-if="data?.truncated"
      type="info"
      variant="tonal"
      density="compact"
      class="mb-3"
      data-test="watch-summary-truncated"
      >{{ t('watch_summary.truncated') }}</v-alert
    >
    <div class="watch-summary__grid">
      <v-card
        v-for="ranking in rankings"
        :key="ranking.key"
        variant="flat"
        border
        :data-test="`watch-summary-${ranking.key}`"
      >
        <v-card-title class="text-title-small">{{
          t(`watch_summary.top.${ranking.key}`)
        }}</v-card-title>
        <p v-if="ranking.items.length === 0" class="text-muted text-body-small px-4 pb-4">
          {{ t('watch_summary.empty') }}
        </p>
        <ol v-else class="watch-summary__list">
          <li
            v-for="(item, index) in ranking.items"
            :key="item.id"
            class="watch-summary__row"
            data-test="watch-summary-row"
          >
            <span class="watch-summary__rank text-title-small">{{ index + 1 }}</span>
            <v-img
              v-if="item.poster"
              :src="item.poster"
              width="28"
              height="42"
              cover
              class="rounded flex-grow-0"
              alt=""
            />
            <div class="watch-summary__main">
              <router-link
                v-if="userLink(item)"
                :to="userLink(item)!"
                class="watch-summary__label text-body-medium"
                >{{ item.label }}</router-link
              >
              <span v-else class="watch-summary__label text-body-medium text-truncate">{{
                item.label
              }}</span>
              <span class="text-body-small text-muted mono">{{ detail(item) }}</span>
            </div>
          </li>
        </ol>
      </v-card>
    </div>
  </section>
</template>

<style scoped>
.watch-summary__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
}
.watch-summary__list {
  list-style: none;
  margin: 0;
  padding: 0 0 8px;
}
.watch-summary__row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 16px;
}
.watch-summary__rank {
  width: 16px;
  text-align: center;
  opacity: 0.7;
}
.watch-summary__main {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.watch-summary__label {
  color: inherit;
  text-decoration: none;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
a.watch-summary__label:hover,
a.watch-summary__label:focus-visible {
  text-decoration: underline;
}
</style>
