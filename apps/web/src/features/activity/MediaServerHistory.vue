<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Historique des lectures de Plex (lot 26.2) : 25 par page, « Charger plus »
// ajoute la suite, filtre par utilisateur (comptes vus sur 90 jours). Une
// ligne ouvre l'aperçu rapide de sa fiche TMDB quand Plex la connaît. Dans le
// résumé (`limit`), les dernières lectures seulement et un lien vers l'onglet.
import { type PlexHistoryItem } from '@hubarr/shared';
import { useInfiniteQuery, useQuery } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';
import { durationLabel, plexHistoryApi, plexStatsApi } from './activity-api';
import { mediaServerRoutes } from './media-server-nav';
import { openMediaServerItem } from './quick-look';

const props = defineProps<{ limit?: number }>();
const { t } = useI18n();
const format = useFormat();
const user = ref('');
const full = computed(() => props.limit === undefined);

const query = useInfiniteQuery({
  queryKey: computed(() => ['plex', 'history', user.value]),
  queryFn: ({ pageParam, signal }) => plexHistoryApi(pageParam, user.value, signal),
  initialPageParam: 0,
  getNextPageParam: (last) => last.nextStart ?? undefined,
  staleTime: 60_000,
  retry: false,
});
// Comptes du filtre : ceux de la lecture partagée des 90 derniers jours.
const users = useQuery({
  queryKey: ['plex', 'stats', 90, ''],
  queryFn: ({ signal }) => plexStatsApi(90, '', signal),
  enabled: full,
  staleTime: 60_000,
  retry: false,
});
const pages = computed(() => query.data.value?.pages ?? []);
const rows = computed(() => {
  const all = pages.value.flatMap((page) => page.rows);
  return props.limit === undefined ? all : all.slice(0, props.limit);
});
const unavailable = computed(() => pages.value[0]?.available === false);
const userItems = computed(() => [
  { value: '', title: t('media_server.stats.all_users') },
  ...(users.data.value?.users ?? []).map((entry) => ({ value: entry.id, title: entry.name })),
]);

const title = (row: PlexHistoryItem) =>
  row.seriesName === null
    ? (row.title ?? '—')
    : `${row.seriesName} — ${row.episodeCode ?? ''} ${row.title ?? ''}`.trim();
const subtitle = (row: PlexHistoryItem) =>
  [
    row.userName ?? '—',
    format.dateTime(row.viewedAt * 1000) ?? '',
    row.durationMs === null ? null : durationLabel(Math.round(row.durationMs / 1000)),
  ]
    .filter((part) => part !== null && part !== '')
    .join(' · ');
const open = (row: PlexHistoryItem) => {
  if (row.ratingKey !== null) void openMediaServerItem('plex', row.ratingKey);
};
const historyRoute = { name: mediaServerRoutes('plex').history.name };
</script>

<template>
  <v-card variant="flat" border class="mb-4" data-test="plex-history">
    <v-card-title class="d-flex flex-wrap align-center ga-2 text-title-small">
      {{ t(full ? 'media_server.nav.history' : 'media_server.history.latest') }}
      <v-spacer />
      <v-filter-select
        v-if="full"
        v-model="user"
        :items="userItems"
        :aria-label="t('media_server.stats.user')"
        density="compact"
        variant="outlined"
        hide-details
        class="plex-history__user"
        data-test="plex-history-user"
      />
      <v-btn v-else :to="historyRoute" variant="text" size="small" data-test="plex-see-history">{{
        t('media_server.see_all')
      }}</v-btn>
    </v-card-title>
    <v-progress-linear v-if="query.isPending.value" indeterminate color="service" />
    <p v-else-if="unavailable" class="text-muted px-4 pb-4" data-test="plex-history-unavailable">
      {{ t('watch_summary.unavailable') }}
    </p>
    <p v-else-if="rows.length === 0" class="text-muted px-4 pb-4">
      {{ t('media_server.history.empty') }}
    </p>
    <v-list v-else density="compact" class="py-0">
      <v-list-item
        v-for="row in rows"
        :key="row.id"
        :title="title(row)"
        :subtitle="subtitle(row)"
        :disabled="row.ratingKey === null"
        data-test="plex-history-row"
        @click="open(row)"
      >
        <template v-if="row.poster" #prepend>
          <v-img :src="row.poster" width="32" height="48" cover class="me-3 rounded" alt="" />
        </template>
      </v-list-item>
    </v-list>
    <v-card-actions v-if="full && query.hasNextPage.value">
      <v-btn
        variant="tonal"
        block
        :loading="query.isFetchingNextPage.value"
        data-test="plex-history-more"
        @click="query.fetchNextPage()"
        >{{ t('media_server.history.load_more') }}</v-btn
      >
    </v-card-actions>
  </v-card>
</template>

<style scoped>
.plex-history__user {
  min-width: 200px;
  max-width: 240px;
}
@media (max-width: 599px) {
  .plex-history__user {
    flex: 1 1 100%;
    max-width: none;
  }
}
</style>
