<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Statistiques de visionnage (lot 9.2) : résumé des 30 derniers jours de
// Tracearr, à défaut de Tautulli (lot 8.1) : temps de visionnage, lectures,
// puis le film et la série les plus regardés.
import type { WatchRankItem } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useSessionStore } from '../../../app/stores/session';
import StatTile from '../../../components/ds/StatTile.vue';
import {
  durationLabel,
  watchSummaryApi,
  type WatchSummaryService,
} from '../../activity/activity-api';
import DashCard from './DashCard.vue';

const RANGE = 30;
const { t } = useI18n();
const session = useSessionStore();
const service = computed<WatchSummaryService>(() =>
  session.can('tracearr', null, 'read') ? 'tracearr' : 'tautulli',
);
const query = useQuery({
  // Même clé que le résumé de la page du service (période de 30 jours).
  queryKey: computed(() => [service.value, 'summary', RANGE]),
  queryFn: ({ signal }) => watchSummaryApi(service.value, RANGE, signal),
  staleTime: 60_000,
  retry: false,
});
const data = computed(() => query.data.value);
const tops = computed(() =>
  [
    { key: 'movie', label: t('dashboard.watch_stats.top_movie'), item: data.value?.topMovies[0] },
    { key: 'show', label: t('dashboard.watch_stats.top_show'), item: data.value?.topShows[0] },
  ].filter((top): top is { key: string; label: string; item: WatchRankItem } => !!top.item),
);
</script>

<template>
  <DashCard
    :title="t('dashboard.watch_stats.title')"
    :to="{ name: service }"
    :link-label="t('dashboard.watch_stats.cta')"
    :loading="query.isPending.value"
    data-test="card-watch-stats"
  >
    <p v-if="data && !data.available" class="dash-card__empty text-body-medium text-muted">
      {{ t('dashboard.watch_stats.unavailable') }}
    </p>
    <template v-else-if="data">
      <p class="text-body-small text-muted mb-2">{{ t('dashboard.watch_stats.period') }}</p>
      <div class="stats-grid mb-3">
        <StatTile
          :label="t('dashboard.watch_stats.watch_time')"
          :value="durationLabel(Math.round(data.totals.watchTimeMs / 1000))"
          data-test="watch-stats-time"
        />
        <StatTile :label="t('dashboard.watch_stats.plays')" :value="data.totals.plays" />
      </div>
      <div v-for="top in tops" :key="top.key" class="top-row" :data-test="`watch-stats-${top.key}`">
        <v-avatar rounded="sm" size="40" color="surface-alt">
          <v-img v-if="top.item.poster" :src="top.item.poster" cover />
        </v-avatar>
        <span class="overflow-hidden">
          <span class="d-block text-label-small text-muted">{{ top.label }}</span>
          <span class="d-block text-body-medium text-truncate">{{ top.item.label }}</span>
        </span>
      </div>
    </template>
  </DashCard>
</template>

<style scoped>
.stats-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.top-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 0;
}
</style>
