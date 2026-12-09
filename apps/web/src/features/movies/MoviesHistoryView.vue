<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Historique de l'instance (`media/films_history.html.twig`) : filtre par type
// d'évènement (dans l'URL), 50 par page ; date, film, évènement, qualité,
// release ou chemin et indexeur, protocole. Tri par date (décroissante par
// défaut) ou par film, recherche par titre (P5c.5, V5).
import { HISTORY_EVENT_FILTERS, type MovieHistoryItem } from '@hubarr/shared';
import { keepPreviousData, useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { useFormat } from '../../app/format';
import ArrPager from '../../components/ArrPager.vue';
import SortableTh from '../../components/SortableTh.vue';
import { msSearch } from '../../components/symbols';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import RadarrNav from './RadarrNav.vue';
import { historyTone } from './movie-detail';
import { moviesApi, moviesKeys } from './movies-api';
import { useArrList } from './useArrList';
import EmptyState from '../../components/EmptyState.vue';
import FilterChips from '../../components/ds/FilterChips.vue';
import QualityChip from '../../components/ds/QualityChip.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import SubPageHead from '../../components/ds/SubPageHead.vue';

const { t } = useI18n();
const format = useFormat();
const { smAndDown } = useDisplay();
const { route, router, slug, query, params, sortBy, setPage, search } = useArrList('history');

const eventType = computed(() => {
  const value = String(route.query.eventType ?? '');
  return HISTORY_EVENT_FILTERS.some((filter) => filter.value === value) ? value : '';
});
function setEventType(value: string): void {
  const query = { ...route.query };
  delete query.page;
  if (value) query.eventType = value;
  else delete query.eventType;
  void router.push({ query });
}

const eventOptions = computed(() =>
  HISTORY_EVENT_FILTERS.map((filter) => ({ value: filter.value, label: t(filter.key) })),
);

const history = useQuery({
  queryKey: computed(() =>
    moviesKeys.page(slug.value, 'history', new URLSearchParams(params.value).toString()),
  ),
  queryFn: ({ signal }) => moviesApi.instanceHistory(slug.value, params.value, signal),
  placeholderData: keepPreviousData,
  retry: false,
});
const records = computed(() => history.data.value?.records ?? []);

const EVENT_KEYS: Record<string, string> = {
  grabbed: 'media.films_history.ev_grabbed',
  downloadFolderImported: 'media.films_history.ev_imported',
  downloadFailed: 'media.films_history.ev_download_failed',
  movieFileDeleted: 'media.films_history.ev_file_deleted',
  movieFolderImported: 'media.films_history.ev_film_imported',
  movieImported: 'media.films_history.ev_film_imported',
  movieFileRenamed: 'media.films_history.ev_file_renamed',
};
const eventLabel = (item: MovieHistoryItem) => {
  const key = EVENT_KEYS[item.eventType];
  return key === undefined ? item.eventType : t(key);
};
const TONE_COLORS = {
  info: 'info',
  success: 'success',
  error: 'error',
  warning: 'warning',
  muted: 'muted',
};
const source = (item: MovieHistoryItem) =>
  item.releaseTitle ?? item.importedPath ?? item.sourceTitle ?? '—';
</script>

<template>
  <v-container fluid class="radarr-page hb-page">
    <ServiceDownBanner service="radarr" :instance="slug" />
    <RadarrNav />
    <SubPageHead :title="t('media.films_history.title')" :count="history.data.value?.totalRecords">
      <v-filter-field
        v-model="search"
        :prepend-inner-icon="msSearch"
        :placeholder="t('media.arr_lists.search_movie')"
        :aria-label="t('media.arr_lists.search_movie')"
        density="compact"
        variant="outlined"
        clearable
        class="hb-search-field"
        data-test="history-search"
      />
    </SubPageHead>
    <FilterChips
      :model-value="eventType"
      :options="eventOptions"
      :label="t('media.films_history.filter_label')"
      test-prefix="history-filter"
      class="mb-3"
      @update:model-value="setEventType"
    />
    <v-progress-linear v-if="history.isPending.value" indeterminate color="service" />
    <template v-else-if="history.data.value">
      <EmptyState
        v-if="records.length === 0"
        :title="
          query.q ? t('media.arr_lists.no_match', { q: query.q }) : t('media.films_history.empty')
        "
      />
      <!-- Mobile : une ligne par évènement (film et évènement, puis date et
           qualité, puis release ou chemin). -->
      <ul v-else-if="smAndDown" class="hb-list-card">
        <li
          v-for="item in records"
          :key="item.id"
          class="hb-list-card__row hb-list-card__row--stacked"
          data-test="history-row"
        >
          <div class="hb-list-card__line">
            <span class="hb-list-card__title text-truncate">
              <template v-if="item.movie">
                {{ item.movie.title }}
                <span v-if="item.movie.year" class="text-muted"> ({{ item.movie.year }})</span>
              </template>
              <span v-else class="text-muted">—</span>
            </span>
            <StatusChip
              :label="eventLabel(item)"
              :color="TONE_COLORS[historyTone(item.eventType)]"
            />
          </div>
          <div class="hb-list-card__line hb-list-card__line--wrap">
            <span class="num">{{ item.date ? format.dateTime(item.date) : '—' }}</span>
            <QualityChip v-if="item.quality" :quality="item.quality" />
            <span v-if="item.indexer">{{ item.indexer }}</span>
          </div>
          <div class="hb-list-card__detail" :title="source(item)">{{ source(item) }}</div>
        </li>
      </ul>
      <v-card v-else variant="outlined" class="hb-table-card">
        <v-table density="compact">
          <thead>
            <tr>
              <SortableTh
                :label="t('media.films_history.col_date')"
                column="date"
                :sort="query.sort"
                :dir="query.dir"
                @sort="sortBy('date')"
              />
              <SortableTh
                :label="t('media.films_history.col_film')"
                column="title"
                :sort="query.sort"
                :dir="query.dir"
                @sort="sortBy('title')"
              />
              <th>{{ t('media.films_history.col_event') }}</th>
              <th>{{ t('media.films_history.col_quality') }}</th>
              <th>{{ t('media.films_history.col_source') }}</th>
              <th>{{ t('media.films_history.col_protocol') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in records" :key="item.id" data-test="history-row">
              <td class="text-no-wrap text-muted">
                {{ item.date ? format.dateTime(item.date) : '—' }}
              </td>
              <td>
                <template v-if="item.movie">
                  <span class="font-weight-bold">{{ item.movie.title }}</span>
                  <span v-if="item.movie.year" class="text-muted"> ({{ item.movie.year }})</span>
                </template>
                <span v-else class="text-muted">—</span>
              </td>
              <td>
                <StatusChip
                  :label="eventLabel(item)"
                  :color="TONE_COLORS[historyTone(item.eventType)]"
                />
              </td>
              <td>
                <QualityChip v-if="item.quality" :quality="item.quality" />
                <span v-else class="text-muted">—</span>
              </td>
              <td class="text-muted radarr-table__source">
                <div class="text-truncate" :title="source(item)">{{ source(item) }}</div>
                <div v-if="item.indexer" class="text-label-small">{{ item.indexer }}</div>
              </td>
              <td class="text-muted">
                {{ item.protocol ?? item.downloadClient ?? '—' }}
              </td>
            </tr>
          </tbody>
        </v-table>
      </v-card>
      <ArrPager
        :page="query.page"
        :count="records.length"
        :total="history.data.value.totalRecords"
        :page-size="history.data.value.pageSize"
        i18n-prefix="media.films_history"
        @update:page="setPage"
      />
    </template>
  </v-container>
</template>

<style scoped>
.radarr-table__source {
  max-width: 320px;
}
</style>
