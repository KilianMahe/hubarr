<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Historique de l'instance (`media/series_history.html.twig`) : série, épisode,
// action, source, qualité, date ; 50 par page. Cinéma (§4 bis, modèle
// Indexeurs) : tableau en carte sur PC, une ligne par évènement sur mobile.
import { msSearch } from '../../components/symbols';
import { keepPreviousData, useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { useFormat } from '../../app/format';
import ArrPager from '../../components/ArrPager.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import { useArrList } from '../movies/useArrList';
import SortableTh from '../../components/SortableTh.vue';
import EmptyState from '../../components/EmptyState.vue';
import QualityChip from '../../components/ds/QualityChip.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import SubPageHead from '../../components/ds/SubPageHead.vue';
import SonarrNav from './SonarrNav.vue';
import { episodeCode } from './library';
import { seriesApi, seriesKeys } from './series-api';
import { historyEventColor, historyEventLabel } from './series-detail';

const { t } = useI18n();
const format = useFormat();
const { smAndDown } = useDisplay();
const { slug, query, params, sortBy, setPage, search } = useArrList('history');

const history = useQuery({
  queryKey: computed(() =>
    seriesKeys.page(slug.value, 'history', new URLSearchParams(params.value).toString()),
  ),
  queryFn: ({ signal }) => seriesApi.instanceHistory(slug.value, params.value, signal),
  placeholderData: keepPreviousData,
  retry: false,
});
const records = computed(() => history.data.value?.records ?? []);
</script>

<template>
  <v-container fluid class="sonarr-page hb-page">
    <ServiceDownBanner service="sonarr" :instance="slug" />
    <SonarrNav />
    <SubPageHead :title="t('media.series_history.title')" :count="history.data.value?.totalRecords">
      <v-filter-field
        v-model="search"
        :prepend-inner-icon="msSearch"
        :placeholder="t('media.arr_lists.search_series')"
        :aria-label="t('media.arr_lists.search_series')"
        density="compact"
        variant="outlined"
        clearable
        class="hb-search-field"
        data-test="history-search"
      />
    </SubPageHead>
    <v-progress-linear v-if="history.isPending.value" indeterminate color="service" />
    <template v-else>
      <EmptyState
        v-if="records.length === 0"
        :title="
          query.q ? t('media.arr_lists.no_match', { q: query.q }) : t('media.series_history.empty')
        "
      />
      <!-- Mobile : une ligne par évènement (série et action, puis épisode,
           date et qualité, puis source). -->
      <ul v-else-if="smAndDown" class="hb-list-card">
        <li
          v-for="item in records"
          :key="item.id"
          class="hb-list-card__row hb-list-card__row--stacked"
          data-test="history-row"
        >
          <div class="hb-list-card__line">
            <span class="hb-list-card__title text-truncate">{{ item.series?.title ?? '—' }}</span>
            <StatusChip
              :label="historyEventLabel(t, item.eventType)"
              :color="historyEventColor(item.eventType)"
            />
          </div>
          <div class="hb-list-card__line hb-list-card__line--wrap">
            <span v-if="item.episode" class="num font-weight-bold">{{
              episodeCode(item.episode.seasonNumber, item.episode.episodeNumber)
            }}</span>
            <span class="num">{{
              item.date === null ? '—' : (format.dateTime(item.date) ?? '—')
            }}</span>
            <QualityChip v-if="item.quality" :quality="item.quality" />
          </div>
          <div v-if="item.sourceTitle" class="hb-list-card__detail" :title="item.sourceTitle">
            {{ item.sourceTitle }}
          </div>
        </li>
      </ul>
      <v-card v-else variant="outlined" class="hb-table-card">
        <v-table density="compact">
          <thead>
            <tr>
              <SortableTh
                :label="t('media.series_history.col_series')"
                column="title"
                :sort="query.sort"
                :dir="query.dir"
                @sort="sortBy('title')"
              />
              <th>{{ t('media.series_history.col_episode') }}</th>
              <th>{{ t('media.series_history.col_action') }}</th>
              <th>{{ t('media.series_history.col_source') }}</th>
              <th>{{ t('media.series_history.col_quality') }}</th>
              <SortableTh
                :label="t('media.series_history.col_date')"
                column="date"
                :sort="query.sort"
                :dir="query.dir"
                @sort="sortBy('date')"
              />
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in records" :key="item.id" data-test="history-row">
              <td class="font-weight-bold">{{ item.series?.title ?? '—' }}</td>
              <td>
                {{
                  item.episode
                    ? episodeCode(item.episode.seasonNumber, item.episode.episodeNumber)
                    : '—'
                }}
              </td>
              <td>
                <StatusChip
                  :label="historyEventLabel(t, item.eventType)"
                  :color="historyEventColor(item.eventType)"
                />
              </td>
              <td class="text-muted sonarr-page__source" :title="item.sourceTitle ?? ''">
                {{ item.sourceTitle ?? '—' }}
              </td>
              <td>
                <QualityChip v-if="item.quality" :quality="item.quality" />
                <span v-else class="text-muted">—</span>
              </td>
              <td class="text-muted text-no-wrap">
                {{ item.date === null ? '—' : (format.dateTime(item.date) ?? '—') }}
              </td>
            </tr>
          </tbody>
        </v-table>
      </v-card>
      <ArrPager
        :page="query.page"
        :count="records.length"
        :total="history.data.value?.totalRecords ?? 0"
        :page-size="history.data.value?.pageSize ?? 50"
        i18n-prefix="media.series_history"
        pages-summary
        @update:page="setPage"
      />
    </template>
  </v-container>
</template>

<style scoped>
.sonarr-page__source {
  max-width: 280px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
