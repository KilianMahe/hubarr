<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Liste de blocage de l'instance (`media/series_blocklist.html.twig`) : série,
// source, qualité, date ; supprimer une entrée ou la sélection (cases, « tout
// cocher »), avec confirmation ; 50 par page. Cinéma (§4 bis, modèle
// Indexeurs) : tableau en carte sur PC, une ligne par entrée sur mobile.
import { msDelete, msSearch } from '../../components/symbols';
import { keepPreviousData, useQuery } from '@tanstack/vue-query';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { useFormat } from '../../app/format';
import ArrPager from '../../components/ArrPager.vue';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import { useArrList } from '../movies/useArrList';
import SortableTh from '../../components/SortableTh.vue';
import EmptyState from '../../components/EmptyState.vue';
import QualityChip from '../../components/ds/QualityChip.vue';
import SubPageHead from '../../components/ds/SubPageHead.vue';
import SonarrNav from './SonarrNav.vue';
import { seriesApi, seriesKeys } from './series-api';
import { vWrite } from '../../app/access';

const { t } = useI18n();
const format = useFormat();
const { smAndDown } = useDisplay();
const { slug, query, params, sortBy, setPage, search } = useArrList('blocklist');

const blocklist = useQuery({
  queryKey: computed(() =>
    seriesKeys.page(slug.value, 'blocklist', new URLSearchParams(params.value).toString()),
  ),
  queryFn: ({ signal }) => seriesApi.blocklist(slug.value, params.value, signal),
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

const error = ref(false);
const confirm = ref<{ ids: number[]; bulk: boolean } | null>(null);
const confirmOpen = ref(false);
function askDelete(ids: number[], bulk: boolean): void {
  confirm.value = { ids, bulk };
  confirmOpen.value = true;
}
const confirmMessage = computed(() =>
  confirm.value?.bulk
    ? t('media.series_blocklist.confirm_bulk_delete_tpl', { count: confirm.value.ids.length })
    : t('media.series_blocklist.confirm_delete'),
);
async function remove(): Promise<void> {
  const target = confirm.value;
  if (target === null) return;
  error.value = false;
  try {
    if (target.bulk) await seriesApi.blocklistBulkDelete(slug.value, target.ids);
    else if (target.ids[0] !== undefined)
      await seriesApi.blocklistDelete(slug.value, target.ids[0]);
    selected.value = selected.value.filter((id) => !target.ids.includes(id));
    await blocklist.refetch();
  } catch {
    error.value = true;
  }
}
</script>

<template>
  <v-container fluid class="sonarr-page hb-page">
    <ServiceDownBanner service="sonarr" :instance="slug" />
    <SonarrNav />
    <SubPageHead
      :title="t('media.series_blocklist.title')"
      :count="blocklist.data.value?.totalRecords"
    >
      <v-filter-field
        v-model="search"
        :prepend-inner-icon="msSearch"
        :placeholder="t('media.arr_lists.search_series')"
        :aria-label="t('media.arr_lists.search_series')"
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
        @click="askDelete([...selected], true)"
        >{{ t('media.series_blocklist.bulk_delete_tpl', { count: selected.length }) }}</v-btn
      >
    </SubPageHead>
    <v-alert v-if="error" type="error" variant="tonal" density="compact" class="mb-3">{{
      t('media.series.warnings.generic_error')
    }}</v-alert>
    <v-progress-linear v-if="blocklist.isPending.value" indeterminate color="service" />
    <template v-else>
      <EmptyState
        v-if="records.length === 0"
        :title="
          query.q
            ? t('media.arr_lists.no_match', { q: query.q })
            : t('media.series_blocklist.empty')
        "
      />
      <!-- Mobile : une ligne par entrée (case, série et qualité, puis date,
           puis release ; suppression à droite). -->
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
              <span class="hb-list-card__title text-truncate">{{
                item.seriesTitle ?? item.seriesId ?? '—'
              }}</span>
              <QualityChip v-if="item.quality" :quality="item.quality" />
            </div>
            <div class="hb-list-card__line hb-list-card__line--wrap">
              <span class="num">{{
                item.date === null ? '—' : (format.dateTime(item.date) ?? '—')
              }}</span>
            </div>
            <div class="hb-list-card__detail" :title="item.sourceTitle ?? ''">
              {{ item.sourceTitle ?? '—' }}
            </div>
          </div>
          <div class="hb-list-card__actions">
            <v-btn
              v-write
              :icon="msDelete"
              color="error"
              variant="text"
              :aria-label="t('media.series_blocklist.delete')"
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
                  :aria-label="t('media.series.bulk.select_all')"
                  data-test="blocklist-check-all"
                  @update:model-value="toggleAll"
                />
              </th>
              <SortableTh
                :label="t('media.series_blocklist.col_series')"
                column="title"
                :sort="query.sort"
                :dir="query.dir"
                @sort="sortBy('title')"
              />
              <SortableTh
                :label="t('media.series_blocklist.col_source')"
                column="source"
                :sort="query.sort"
                :dir="query.dir"
                @sort="sortBy('source')"
              />
              <th>{{ t('media.series_blocklist.col_quality') }}</th>
              <SortableTh
                :label="t('media.series_blocklist.col_date')"
                column="date"
                :sort="query.sort"
                :dir="query.dir"
                @sort="sortBy('date')"
              />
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
              <td class="font-weight-bold">{{ item.seriesTitle ?? item.seriesId ?? '—' }}</td>
              <td class="text-muted blocklist-source" :title="item.sourceTitle ?? ''">
                {{ item.sourceTitle ?? '—' }}
              </td>
              <td>
                <QualityChip v-if="item.quality" :quality="item.quality" />
                <span v-else class="text-muted">—</span>
              </td>
              <td class="text-muted text-no-wrap">
                {{ item.date === null ? '—' : (format.dateTime(item.date) ?? '—') }}
              </td>
              <td class="text-end">
                <v-btn
                  v-write
                  :icon="msDelete"
                  color="error"
                  variant="text"
                  size="small"
                  :aria-label="t('media.series_blocklist.delete')"
                  :title="t('media.series_blocklist.delete')"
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
        :total="blocklist.data.value?.totalRecords ?? 0"
        :page-size="blocklist.data.value?.pageSize ?? 50"
        i18n-prefix="media.series_blocklist"
        pages-summary
        @update:page="setPage"
      />
    </template>
    <ConfirmDialog v-model="confirmOpen" :message="confirmMessage" @confirm="remove" />
  </v-container>
</template>

<style scoped>
.blocklist-check {
  width: 56px;
}
.blocklist-source {
  max-width: 320px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
