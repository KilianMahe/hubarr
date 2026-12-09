<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Liste de blocage de l'instance (`media/films_blocklist.html.twig`) : 50 par
// page ; supprimer une entrée ou la sélection (cases, « tout cocher »).
// Cinéma (§4 bis, modèle Indexeurs) : tableau en carte sur PC, une ligne par
// entrée sur mobile.
import type { MovieBlocklistItem } from '@hubarr/shared';
import { msDelete, msSearch } from '../../components/symbols';
import { keepPreviousData, useQuery } from '@tanstack/vue-query';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { useFormat } from '../../app/format';
import ArrPager from '../../components/ArrPager.vue';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import RadarrNav from './RadarrNav.vue';
import { moviesApi, moviesKeys } from './movies-api';
import { useArrList } from './useArrList';
import SortableTh from '../../components/SortableTh.vue';
import EmptyState from '../../components/EmptyState.vue';
import QualityChip from '../../components/ds/QualityChip.vue';
import SubPageHead from '../../components/ds/SubPageHead.vue';
import { vWrite } from '../../app/access';

const { t } = useI18n();
const format = useFormat();
const { smAndDown } = useDisplay();
const { slug, query, params, sortBy, setPage, search } = useArrList('blocklist');

const blocklist = useQuery({
  queryKey: computed(() =>
    moviesKeys.page(slug.value, 'blocklist', new URLSearchParams(params.value).toString()),
  ),
  queryFn: ({ signal }) => moviesApi.blocklist(slug.value, params.value, signal),
  placeholderData: keepPreviousData,
  retry: false,
});
const records = computed(() => blocklist.data.value?.records ?? []);

const selected = ref<number[]>([]);
watch(params, () => (selected.value = []));
const allSelected = computed(
  () => records.value.length > 0 && selected.value.length === records.value.length,
);
function toggleAll(value: boolean | null): void {
  selected.value = value ? records.value.map((item) => item.id) : [];
}

const error = ref<string | null>(null);
const confirm = ref<{ ids: number[]; bulk: boolean } | null>(null);
const confirmOpen = ref(false);
function askDelete(ids: number[], bulk: boolean): void {
  confirm.value = { ids, bulk };
  confirmOpen.value = true;
}
async function remove(): Promise<void> {
  const target = confirm.value;
  if (target === null) return;
  error.value = null;
  try {
    if (target.bulk) await moviesApi.blocklistBulkDelete(slug.value, target.ids);
    else if (target.ids[0] !== undefined)
      await moviesApi.blocklistDelete(slug.value, target.ids[0]);
    selected.value = selected.value.filter((id) => !target.ids.includes(id));
    await blocklist.refetch();
  } catch {
    error.value = t(
      target.bulk ? 'media.films_blocklist.error_bulk_delete' : 'media.films_blocklist.error',
    );
  }
}
const reason = (item: MovieBlocklistItem) =>
  item.message === null
    ? '—'
    : item.message.length > 40
      ? `${item.message.slice(0, 40)}…`
      : item.message;
</script>

<template>
  <v-container fluid class="radarr-page hb-page">
    <ServiceDownBanner service="radarr" :instance="slug" />
    <RadarrNav />
    <SubPageHead
      :title="t('media.films_blocklist.title')"
      :count="blocklist.data.value?.totalRecords"
    >
      <v-filter-field
        v-model="search"
        :prepend-inner-icon="msSearch"
        :placeholder="t('media.arr_lists.search_movie')"
        :aria-label="t('media.arr_lists.search_movie')"
        density="compact"
        variant="outlined"
        clearable
        class="hb-search-field"
        data-test="blocklist-search"
      />
      <v-btn
        v-if="selected.length > 0"
        v-write
        :prepend-icon="msDelete"
        color="error"
        variant="outlined"
        data-test="blocklist-bulk-delete"
        @click="askDelete(selected, true)"
        >{{ t('media.films_blocklist.bulk_delete', { count: selected.length }) }}</v-btn
      >
    </SubPageHead>
    <v-alert v-if="error" type="error" variant="tonal" density="compact" class="mb-3">{{
      error
    }}</v-alert>
    <v-progress-linear v-if="blocklist.isPending.value" indeterminate color="service" />
    <template v-else-if="blocklist.data.value">
      <EmptyState
        v-if="records.length === 0"
        :title="
          query.q ? t('media.arr_lists.no_match', { q: query.q }) : t('media.films_blocklist.empty')
        "
      />
      <!-- Mobile : une ligne par entrée (case, film et qualité, puis date et
           indexeur, puis release et motif ; suppression à droite). -->
      <ul v-else-if="smAndDown" class="hb-list-card">
        <li
          v-for="item in records"
          :key="item.id"
          class="hb-list-card__row"
          data-test="blocklist-row"
        >
          <v-checkbox-btn
            v-model="selected"
            v-write
            :value="item.id"
            color="service"
            class="flex-grow-0"
            :aria-label="item.sourceTitle ?? ''"
          />
          <div class="hb-list-card__main d-flex flex-column ga-1">
            <div class="hb-list-card__line">
              <span class="hb-list-card__title text-truncate">
                <template v-if="item.movie">
                  {{ item.movie.title }}
                  <span v-if="item.movie.year" class="text-muted"> ({{ item.movie.year }})</span>
                </template>
                <span v-else class="text-muted">—</span>
              </span>
              <QualityChip v-if="item.quality" :quality="item.quality" />
            </div>
            <div class="hb-list-card__line hb-list-card__line--wrap">
              <span class="num">{{ item.date ? format.dateTime(item.date) : '—' }}</span>
              <span v-if="item.indexer">{{ item.indexer }}</span>
              <span v-if="item.protocol">{{ item.protocol }}</span>
            </div>
            <div class="hb-list-card__detail" :title="item.sourceTitle ?? ''">
              {{ item.sourceTitle ?? '—' }}
            </div>
            <div
              v-if="reason(item) !== '—'"
              class="hb-list-card__detail"
              :title="item.message ?? ''"
            >
              {{ reason(item) }}
            </div>
          </div>
          <div class="hb-list-card__actions">
            <v-btn
              v-write
              :icon="msDelete"
              variant="text"
              color="error"
              :aria-label="t('media.films_blocklist.delete')"
              data-test="blocklist-delete"
              @click="askDelete([item.id], false)"
            />
          </div>
        </li>
      </ul>
      <v-card v-else variant="outlined" class="hb-table-card">
        <v-table density="compact">
          <thead>
            <tr>
              <th class="blocklist-check">
                <v-checkbox-btn
                  v-write
                  :model-value="allSelected"
                  :indeterminate="selected.length > 0 && !allSelected"
                  color="service"
                  :aria-label="t('media.films_blocklist.bulk_delete_label')"
                  data-test="blocklist-check-all"
                  @update:model-value="toggleAll"
                />
              </th>
              <SortableTh
                :label="t('media.films_blocklist.col_date')"
                column="date"
                :sort="query.sort"
                :dir="query.dir"
                @sort="sortBy('date')"
              />
              <SortableTh
                :label="t('media.films_blocklist.col_film')"
                column="title"
                :sort="query.sort"
                :dir="query.dir"
                @sort="sortBy('title')"
              />
              <SortableTh
                :label="t('media.films_blocklist.col_source')"
                column="source"
                :sort="query.sort"
                :dir="query.dir"
                @sort="sortBy('source')"
              />
              <th>{{ t('media.films_blocklist.col_quality') }}</th>
              <th>{{ t('media.films_blocklist.col_protocol') }}</th>
              <SortableTh
                :label="t('media.films_blocklist.col_indexer')"
                column="indexer"
                :sort="query.sort"
                :dir="query.dir"
                @sort="sortBy('indexer')"
              />
              <th class="d-none d-lg-table-cell">{{ t('media.films_blocklist.col_reason') }}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in records" :key="item.id" data-test="blocklist-row">
              <td>
                <v-checkbox-btn
                  v-model="selected"
                  v-write
                  :value="item.id"
                  color="service"
                  :aria-label="item.sourceTitle ?? ''"
                />
              </td>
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
              <td class="text-muted blocklist-source">
                <div class="text-truncate" :title="item.sourceTitle ?? ''">
                  {{ item.sourceTitle ?? '—' }}
                </div>
              </td>
              <td>
                <QualityChip v-if="item.quality" :quality="item.quality" />
                <span v-else class="text-muted">—</span>
              </td>
              <td class="text-muted">{{ item.protocol ?? '—' }}</td>
              <td class="text-muted">{{ item.indexer ?? '—' }}</td>
              <td class="text-muted d-none d-lg-table-cell" :title="item.message ?? ''">
                {{ reason(item) }}
              </td>
              <td class="text-end">
                <v-btn
                  v-write
                  :icon="msDelete"
                  size="small"
                  variant="text"
                  color="error"
                  :title="t('media.films_blocklist.delete')"
                  :aria-label="t('media.films_blocklist.delete')"
                  data-test="blocklist-delete"
                  @click="askDelete([item.id], false)"
                />
              </td>
            </tr>
          </tbody>
        </v-table>
      </v-card>
      <ArrPager
        :page="query.page"
        :count="records.length"
        :total="blocklist.data.value.totalRecords"
        :page-size="blocklist.data.value.pageSize"
        i18n-prefix="media.films_blocklist"
        @update:page="setPage"
      />
    </template>
    <ConfirmDialog
      v-model="confirmOpen"
      :message="
        confirm?.bulk
          ? t('media.films_blocklist.confirm_bulk_delete', { count: confirm.ids.length })
          : t('media.films_blocklist.confirm_delete')
      "
      :confirm-label="t('media.films_blocklist.delete')"
      danger
      @confirm="remove"
    />
  </v-container>
</template>

<style scoped>
.blocklist-check {
  width: 56px;
}
.blocklist-source {
  max-width: 260px;
}
</style>
