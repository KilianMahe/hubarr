<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Résumé du visionnage (lot 8.1), commun à Tracearr et à Tautulli : période
// de 7, 30 ou 90 jours, quatre indicateurs (temps de visionnage, lectures,
// spectateurs, part transcodée) et quatre classements numérotés (spectateurs,
// films, séries, clients). Le serveur fait le calcul (`/api/<service>/summary`) ;
// un spectateur Tracearr mène à sa fiche. Plex (lot 26.2) : son historique ne
// porte ni le client ni le mode de lecture, sans tuile ni classement pour eux.
import { WATCH_SUMMARY_RANGES, type WatchRankItem, type WatchSummaryRange } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import StatTile from '../../components/ds/StatTile.vue';
import { durationLabel, watchSummaryApi, type WatchSummaryService } from './activity-api';
import { TRACEARR_USER_ROUTE } from './tracearr-nav';
import WatchRankCard from './WatchRankCard.vue';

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
/** Historique sans client ni mode de lecture (Plex). */
const playbackKnown = computed(() => props.service !== 'plex');
const tiles = computed(() => {
  const totals = data.value?.totals;
  const all = [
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
  return playbackKnown.value ? all : all.filter((tile) => tile.key !== 'transcoded');
});
const rankings = computed(() => {
  const d = data.value;
  return [
    { key: 'users', items: d?.topUsers ?? [] },
    { key: 'movies', items: d?.topMovies ?? [] },
    { key: 'shows', items: d?.topShows ?? [] },
    ...(playbackKnown.value ? [{ key: 'clients', items: d?.topClients ?? [] }] : []),
  ];
});
const userLink = (item: WatchRankItem) =>
  props.service === 'tracearr' && item.userKey !== null
    ? { name: TRACEARR_USER_ROUTE.name, params: { key: item.userKey } }
    : null;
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
      <WatchRankCard
        v-for="ranking in rankings"
        :key="ranking.key"
        :title="t(`watch_summary.top.${ranking.key}`)"
        :items="ranking.items"
        :link-of="userLink"
        :data-test="`watch-summary-${ranking.key}`"
      />
    </div>
  </section>
</template>

<style scoped>
.watch-summary__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
}
</style>
