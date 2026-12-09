<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Épisodes d'une série dans Bazarr (`bazarr/series_detail.html.twig`, route
// n° 19) : saison, épisode, titre, langues audio, état des sous-titres et
// recherche par épisode ; une série non suivie le dit.
import { msArrowBack, msSearch } from '../../../components/symbols';
import { useQuery } from '@tanstack/vue-query';
import { computed, reactive } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import StatusChip from '../../../components/ds/StatusChip.vue';
import BazarrPage from '../BazarrPage.vue';
import SubtitleSearchDialog from '../SubtitleSearchDialog.vue';
import { bazarrApi, bazarrKeys } from '../bazarr-api';
import EmptyState from '../../../components/EmptyState.vue';
import { vWrite } from '../../../app/access';

const { t } = useI18n();
const route = useRoute();
const seriesId = computed(() => Number(route.params.seriesId));
const detail = useQuery({
  queryKey: computed(() => bazarrKeys.series(seriesId.value)),
  queryFn: ({ signal }) => bazarrApi.series(seriesId.value, signal),
  retry: false,
});
const search = reactive<{ open: boolean; id: number | null }>({ open: false, id: null });
const title = computed(
  () => detail.data.value?.title ?? `${t('bazarr.series_detail.title')} #${seriesId.value}`,
);
</script>

<template>
  <BazarrPage :title="title" :loading="detail.isPending.value" :error="detail.isError.value">
    <template #actions>
      <v-btn variant="outlined" :prepend-icon="msArrowBack" :to="{ name: 'bazarr-series' }">{{
        t('bazarr.series_detail.back')
      }}</v-btn>
    </template>
    <!-- Tableau en carte titré (design/cinema/DESIGN.md §4 bis) : sur mobile,
         une ligne par épisode (titre et action, puis saison, épisode, langue). -->
    <v-card v-if="detail.data.value" variant="outlined" class="hb-table-card hb-table-card--stack">
      <div class="hb-table-card__head">
        <h2 class="hb-table-card__title">{{ t('bazarr.series_detail.title') }}</h2>
        <span v-if="detail.data.value.episodes.length > 0" class="hb-count num">{{
          detail.data.value.episodes.length
        }}</span>
      </div>
      <EmptyState
        v-if="detail.data.value.episodes.length === 0"
        inline
        :title="t('bazarr.series_detail.empty')"
      />
      <v-table v-else>
        <thead>
          <tr>
            <th>{{ t('bazarr.series_detail.column_season') }}</th>
            <th>{{ t('bazarr.series_detail.column_episode') }}</th>
            <th>{{ t('bazarr.series_detail.column_title') }}</th>
            <th>{{ t('bazarr.series_detail.column_language') }}</th>
            <th>{{ t('bazarr.series_detail.column_status') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(episode, index) in detail.data.value.episodes"
            :key="episode.episodeId ?? `e${index}`"
            data-test="bazarr-episode"
          >
            <td class="hb-cell-meta num" :data-label="t('bazarr.series_detail.column_season')">
              {{ episode.season ?? '—' }}
            </td>
            <td class="num" :data-label="t('bazarr.series_detail.column_episode')">
              {{ episode.episode ?? '—' }}
            </td>
            <td class="hb-cell-title font-weight-bold">{{ episode.title ?? '—' }}</td>
            <td class="text-muted" :data-label="t('bazarr.series_detail.column_language')">
              {{ episode.audioLanguages.join(', ') || '—' }}
            </td>
            <td class="hb-cell-actions">
              <template v-if="episode.missing > 0">
                <v-btn
                  v-if="episode.episodeId !== null"
                  v-write
                  size="small"
                  variant="outlined"
                  :prepend-icon="msSearch"
                  data-test="bazarr-episode-search"
                  @click="Object.assign(search, { open: true, id: episode.episodeId })"
                  >{{ t('bazarr.series_detail.search') }}</v-btn
                >
                <span v-else class="text-muted">—</span>
              </template>
              <StatusChip
                v-else-if="detail.data.value.tracked === false"
                :label="t('bazarr.series.not_tracked')"
              />
              <StatusChip
                v-else-if="episode.present > 0"
                color="success"
                :label="t('bazarr.series_detail.complete')"
              />
              <span v-else class="text-muted">—</span>
            </td>
          </tr>
        </tbody>
      </v-table>
    </v-card>
    <SubtitleSearchDialog
      v-model="search.open"
      kind="episode"
      :item-id="search.id"
      :series-id="seriesId"
      @downloaded="detail.refetch()"
    />
  </BazarrPage>
</template>
