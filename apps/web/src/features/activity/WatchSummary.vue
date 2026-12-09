<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Visionnage de la période (onglet Résumé de la page Activité, `B2-Activite`) :
// quatre tuiles (temps de visionnage, lectures, spectateurs, part transcodée,
// grille de 3 colonnes sur mobile) et quatre classements numérotés
// (spectateurs, films, séries, clients), calculés par Hubarr sur l'historique
// fusionné ; un spectateur connu de Tracearr mène à sa fiche. La période se
// choisit dans le titre de la section (`ActivitySummary`).
import type { WatchRankItem, WatchSummary } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import StatTile from '../../components/ds/StatTile.vue';
import { durationLabel } from './activity-api';
import { TRACEARR_USER_ROUTE } from './activity-nav';
import WatchRankCard from './WatchRankCard.vue';

const props = defineProps<{ summary: WatchSummary | undefined }>();
const { t } = useI18n();

const hours = (ms: number) => durationLabel(Math.round(ms / 1000));
const tiles = computed(() => {
  const totals = props.summary?.totals;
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
  const d = props.summary;
  return [
    { key: 'users', items: d?.topUsers ?? [] },
    { key: 'movies', items: d?.topMovies ?? [] },
    { key: 'shows', items: d?.topShows ?? [] },
    { key: 'clients', items: d?.topClients ?? [] },
  ];
});
const userLink = (item: WatchRankItem) =>
  item.userKey !== null ? { name: TRACEARR_USER_ROUTE.name, params: { key: item.userKey } } : null;
</script>

<template>
  <div data-test="watch-summary">
    <v-alert
      v-if="summary && !summary.available"
      type="warning"
      variant="tonal"
      density="compact"
      class="mb-3"
      data-test="watch-summary-unavailable"
      >{{ t('watch_summary.unavailable') }}</v-alert
    >
    <div class="activity-tiles activity-tiles--four mb-4" data-test="watch-summary-totals">
      <StatTile
        v-for="tile in tiles"
        :key="tile.key"
        :value="tile.value"
        :label="t(`watch_summary.tiles.${tile.key}`)"
        :data-tile="tile.key"
        dense
        wrap
      />
    </div>
    <v-alert
      v-if="summary?.truncated"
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
  </div>
</template>

<style scoped>
.watch-summary__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
}
</style>
