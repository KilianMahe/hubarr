<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Grille des films ou des séries de Bazarr (`bazarr/_grid.html.twig`, routes
// n° 16 et 17) : recherche, segments (tous, complet, manquant, non suivi),
// langue manquante, tri, affichage par fenêtres de 60. Un film ouvre la
// recherche de sous-titres ; une série mène à ses épisodes. Gabarit de la
// bibliothèque Films (design/cinema/DESIGN.md §4 bis) : barre d'outils et
// affiches `PosterCard`.
import type { BazarrCard } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import FilterChips from '../../components/ds/FilterChips.vue';
import PosterCard from '../../components/ds/PosterCard.vue';
import type { FilterChipOption } from '../../components/ds/types';
import { msSearch } from '../../components/symbols';
import { useRouter } from 'vue-router';
import { posterUrl } from '../movies/movie-display';
import BazarrPage from './BazarrPage.vue';
import SubtitleSearchDialog from './SubtitleSearchDialog.vue';
import { bazarrApi, bazarrKeys } from './bazarr-api';
import { GRID_WINDOW, filterCards, type GridFilters, type GridSegment } from './grid';
import EmptyState from '../../components/EmptyState.vue';

const props = defineProps<{ kind: 'movie' | 'series' }>();
const { t } = useI18n();
const router = useRouter();
const grid = useQuery({
  queryKey: computed(() => bazarrKeys.grid(props.kind)),
  queryFn: ({ signal }) => bazarrApi.grid(props.kind, signal),
  retry: false,
});
const filters = reactive<GridFilters>({ q: '', segment: 'all', lang: '', sort: 'title-asc' });
const shown = ref(GRID_WINDOW);
watch(filters, () => (shown.value = GRID_WINDOW));
const filtered = computed(() => filterCards(grid.data.value?.cards ?? [], filters));
const visible = computed(() => filtered.value.slice(0, shown.value));
const SEGMENTS: { value: GridSegment; key: string }[] = [
  { value: 'all', key: 'status_all' },
  { value: 'complete', key: 'status_complete' },
  { value: 'missing', key: 'status_missing' },
  { value: 'not-tracked', key: 'status_not_tracked' },
];
const segmentOptions = computed((): FilterChipOption<GridSegment>[] =>
  SEGMENTS.map((segment) => ({ value: segment.value, label: t(`bazarr.filter.${segment.key}`) })),
);
/** Couleur du badge d'état de l'affiche. */
const SUBSTATE_COLORS: Record<BazarrCard['substate'], string> = {
  complete: 'success',
  missing: 'warning',
  'not-tracked': 'neutral',
};
const languageItems = computed(() => [
  { value: '', title: t('bazarr.filter.all_languages') },
  ...(grid.data.value?.languages ?? []).map((code) => ({ value: code, title: code.toUpperCase() })),
]);
const sortItems = computed(() => [
  { value: 'title-asc', title: t('bazarr.filter.sort_title_asc') },
  { value: 'missing-desc', title: t('bazarr.filter.sort_missing_desc') },
]);

const search = reactive<{ open: boolean; id: number | null }>({ open: false, id: null });
function openCard(card: BazarrCard): void {
  if (props.kind === 'series' && card.seriesId !== null) {
    void router.push({ name: 'bazarr-series-detail', params: { seriesId: card.seriesId } });
  } else if (props.kind === 'movie' && card.movieId !== null) {
    search.id = card.movieId;
    search.open = true;
  }
}
const chip = (card: BazarrCard) =>
  card.substate === 'complete'
    ? t('bazarr.grid.complete')
    : card.substate === 'missing'
      ? `${t('bazarr.badge.missing')} ${card.count}`
      : t('bazarr.grid.not_tracked');
</script>

<template>
  <BazarrPage
    :title="t(kind === 'movie' ? 'bazarr.movies.title' : 'bazarr.series.title')"
    :loading="grid.isPending.value"
    :error="grid.isError.value"
    :warming="grid.data.value?.state === 'warming'"
    @reload="grid.refetch()"
  >
    <template v-if="grid.data.value">
      <EmptyState
        v-if="grid.data.value.cards.length === 0"
        :title="t(kind === 'movie' ? 'bazarr.movies.empty' : 'bazarr.series.empty')"
      />
      <template v-else>
        <!-- Barre d'outils de bibliothèque (design/cinema/DESIGN.md §4 bis,
             sur `PC-Films`) : recherche, états en puces, langue, tri. -->
        <div class="bazarr-toolbar mb-4">
          <v-filter-field
            v-model="filters.q"
            :prepend-inner-icon="msSearch"
            :placeholder="t('bazarr.filter.search_placeholder')"
            :aria-label="t('bazarr.filter.search_placeholder')"
            type="search"
            variant="outlined"
            class="bazarr-toolbar__search"
            data-test="bazarr-grid-search"
          />
          <FilterChips
            v-model="filters.segment"
            :options="segmentOptions"
            :label="t('bazarr.filter.status_label')"
            test-prefix="bazarr-segment"
            class="bazarr-toolbar__chips"
          />
          <div class="bazarr-toolbar__selects">
            <v-filter-select
              v-if="grid.data.value.languages.length > 0"
              v-model="filters.lang"
              :items="languageItems"
              :aria-label="t('bazarr.filter.language_label')"
              variant="outlined"
              class="bazarr-toolbar__lang"
            />
            <v-filter-select
              v-model="filters.sort"
              :items="sortItems"
              :aria-label="t('bazarr.filter.sort_label')"
              variant="outlined"
              class="bazarr-toolbar__sort"
            />
          </div>
        </div>
        <EmptyState v-if="filtered.length === 0" :title="t('bazarr.grid.empty_filtered')" />
        <div class="bazarr-grid">
          <PosterCard
            v-for="(card, index) in visible"
            :key="`${card.movieId ?? card.seriesId}-${index}`"
            :title="card.title"
            :subtitle="card.year === null ? null : String(card.year)"
            :image="posterUrl(card.poster, 'w185')"
            :status="{ label: chip(card), color: SUBSTATE_COLORS[card.substate] }"
            data-test="bazarr-card"
            @open="openCard(card)"
          />
        </div>
        <div v-if="shown < filtered.length" class="text-center mt-4">
          <v-btn variant="outlined" data-test="bazarr-grid-more" @click="shown += GRID_WINDOW">{{
            t('common.action.view_more')
          }}</v-btn>
        </div>
      </template>
    </template>
    <SubtitleSearchDialog
      v-model="search.open"
      kind="movie"
      :item-id="search.id"
      @downloaded="grid.refetch()"
    />
  </BazarrPage>
</template>

<style scoped>
.bazarr-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.bazarr-toolbar__search {
  flex: 1 1 260px;
  max-width: 420px;
}
.bazarr-toolbar__chips {
  flex: 0 1 auto;
  min-width: 0;
}
.bazarr-toolbar__selects {
  display: flex;
  gap: 12px;
  margin-left: auto;
}
.bazarr-toolbar__lang {
  width: 180px;
}
.bazarr-toolbar__sort {
  width: 220px;
}
/* Grille de la bibliothèque Films : deux colonnes sur mobile. */
.bazarr-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 22px 18px;
}
@media (max-width: 959px) {
  .bazarr-toolbar__search,
  .bazarr-toolbar__chips,
  .bazarr-toolbar__selects {
    flex: 1 1 100%;
    max-width: none;
  }
  .bazarr-toolbar__lang,
  .bazarr-toolbar__sort {
    flex: 1 1 0;
    width: auto;
    min-width: 0;
  }
}
@media (max-width: 599px) {
  .bazarr-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px 12px;
  }
}
</style>
