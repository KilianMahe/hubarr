<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Épisodes manquants de l'instance, en deux affichages au choix, mémorisé par
// appareil : une ligne par épisode (série, code, titre, date de diffusion), ou
// par série (`MissingSeriesList`), avec les modes d'affichage et la pagination
// de la page Séries, un filtre par nombre d'épisodes manquants et un tri.
// Recherche par titre, filtre et tri dans l'URL. Recherche d'un épisode
// (état sur la ligne), automatique ou interactive (`MissingReleasesDialog`) ; « Rechercher tous les manquants »
// (`MissingEpisodeSearch`) suivie dans la bannière ; 50 lignes par page.
import {
  msGridViewFill,
  msManageSearch,
  msSearch,
  msViewAgenda,
  msViewList,
  msViewModule,
} from '../../components/symbols';
import { MISSING_COUNTS, MISSING_SERIES_SORTS, type MissingSeriesSort } from '@hubarr/shared';
import { keepPreviousData, useQuery } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import ArrPager from '../../components/ArrPager.vue';
import EmptyState from '../../components/EmptyState.vue';
import LibraryPagination from '../../components/LibraryPagination.vue';
import FilterChips from '../../components/ds/FilterChips.vue';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import SubPageHead from '../../components/ds/SubPageHead.vue';
import ViewModeMenu from '../../components/ds/ViewModeMenu.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import { useSessionStore } from '../../app/stores/session';
import { initialViewMode } from '../movies/library';
import { useMissingEpisodesList } from '../movies/useArrList';
import MissingReleasesDialog from './MissingReleasesDialog.vue';
import MissingSearchButton from './MissingSearchButton.vue';
import MissingSeriesList from './MissingSeriesList.vue';
import SonarrNav from './SonarrNav.vue';
import { episodeCode } from './library';
import { MISSING_VIEW_MODES, type MissingViewMode } from './missing-series';
import { episodeTarget, type MissingSearchState, type ReleaseTarget } from './series-detail';
import { seriesApi, seriesKeys } from './series-api';
import { mediaDetailLocation } from '../../app/media-links';
import { readStoredChoice, storeChoice } from '../../app/view-mode';
import { posterUrl } from '../movies/movie-display';
import { vWrite } from '../../app/access';

const { t } = useI18n();
const { slug, query, params, setPage, setCount, setSort, resetView, search } =
  useMissingEpisodesList();
const page = computed(() => query.value.page);
const listKey = computed(() => new URLSearchParams(params.value).toString());

const VIEWS = ['episodes', 'series'] as const;
type MissingView = (typeof VIEWS)[number];
const VIEW_STORAGE_KEY = 'hubarr.sonarr-missing-view';
const view = ref<MissingView>(readStoredChoice(VIEW_STORAGE_KEY, VIEWS, 'episodes'));
const viewOptions = computed(() =>
  VIEWS.map((value) => ({
    value,
    label: t(`media.series_missing.view_${value}`),
    dataTest: `missing-view-${value}`,
  })),
);
function setView(next: MissingView): void {
  view.value = next;
  storeChoice(VIEW_STORAGE_KEY, next);
  // Ni la page, ni le filtre par nombre, ni le tri ne valent pour l'autre affichage.
  resetView();
}

const countOptions = computed(() =>
  MISSING_COUNTS.map((value) => ({
    value,
    label: t(`media.series_missing.count_filter.${value}`),
  })),
);
const sortItems = computed(() =>
  MISSING_SERIES_SORTS.map((value) => ({
    value,
    title: t(`media.series_missing.sort.${value.replace('-', '_')}`),
  })),
);
/** Critère actif dans l'affichage courant (le nombre ne filtre que les séries). */
const filtered = computed(
  () => query.value.q !== '' || (view.value === 'series' && query.value.count !== 'all'),
);
const emptyTitle = computed(() => {
  if (!filtered.value) return t('media.series_missing.empty');
  return view.value === 'series' && query.value.count !== 'all'
    ? t('media.arr_lists.no_match_filters')
    : t('media.arr_lists.no_match', { q: query.value.q });
});

// Mode d'affichage des séries : préférence du compte pour la page Séries, à
// chaque ouverture (les étagères, propres à la bibliothèque, deviennent la grille).
const { mdAndUp } = useDisplay();
const preferred = initialViewMode(useSessionStore().userPreferences.seriesView, mdAndUp.value);
const viewMode = ref<MissingViewMode>(preferred === 'shelf' ? 'grid' : preferred);
const MODE_ICONS: Record<MissingViewMode, string> = {
  grid: msGridViewFill,
  wall: msViewModule,
  extended: msViewAgenda,
  table: msViewList,
};
const modeOptions = computed(() =>
  MISSING_VIEW_MODES.map((mode) => ({
    value: mode,
    icon: MODE_ICONS[mode],
    label: t(`media.series.view.${mode}`),
  })),
);

const byEpisode = useQuery({
  queryKey: computed(() => seriesKeys.page(slug.value, 'missing', listKey.value)),
  queryFn: ({ signal }) => seriesApi.missing(slug.value, params.value, signal),
  enabled: computed(() => view.value === 'episodes'),
  placeholderData: keepPreviousData,
  retry: false,
});
const bySeries = useQuery({
  queryKey: computed(() => seriesKeys.page(slug.value, 'missing-series', listKey.value)),
  queryFn: ({ signal }) => seriesApi.missingBySeries(slug.value, params.value, signal),
  enabled: computed(() => view.value === 'series'),
  placeholderData: keepPreviousData,
  retry: false,
});
const pending = computed(() =>
  view.value === 'series' ? bySeries.isPending.value : byEpisode.isPending.value,
);
const result = computed(() =>
  view.value === 'series' ? bySeries.data.value : byEpisode.data.value,
);
const episodes = computed(() => byEpisode.data.value?.records ?? []);
const series = computed(() => bySeries.data.value?.records ?? []);
const rowCount = computed(() => result.value?.records.length ?? 0);
const loading = computed(() =>
  view.value === 'series' ? bySeries.isPlaceholderData.value : byEpisode.isPlaceholderData.value,
);
/** Épisodes manquants trouvés, quel que soit l'affichage. */
const episodeTotal = computed(() =>
  view.value === 'series' ? bySeries.data.value?.totalEpisodes : byEpisode.data.value?.totalRecords,
);

const pagination = computed(() => {
  const { totalRecords = 0, pageSize = 50, allRecords = 0 } = bySeries.data.value ?? {};
  return {
    page: page.value,
    totalPages: Math.max(1, Math.ceil(totalRecords / pageSize)),
    total: totalRecords,
    libraryTotal: allRecords,
    perPage: pageSize,
    i18nPrefix: 'media.series.pagination',
  };
});

const states = ref<Record<number, MissingSearchState>>({});
async function searchEpisode(id: number): Promise<void> {
  states.value = { ...states.value, [id]: 'running' };
  try {
    await seriesApi.episodeSearch(slug.value, [id]);
    states.value = { ...states.value, [id]: 'done' };
  } catch {
    states.value = { ...states.value, [id]: 'failed' };
  }
}

// Recherche interactive d'un épisode ou d'une saison.
const releasesOpen = ref(false);
const releasesOf = ref<{ seriesTitle: string; target: ReleaseTarget } | null>(null);
function openReleases(seriesTitle: string, target: ReleaseTarget): void {
  releasesOf.value = { seriesTitle, target };
  releasesOpen.value = true;
}

const banner = ref<{ type: 'info' | 'success' | 'error'; text: string } | null>(null);
const searchingAll = ref(false);
async function searchAll(): Promise<void> {
  searchingAll.value = true;
  banner.value = { type: 'info', text: t('media.series_missing.searching_label') };
  try {
    await seriesApi.missingSearch(slug.value);
    banner.value = { type: 'success', text: t('media.series_missing.search_launched') };
  } catch {
    banner.value = { type: 'error', text: t('media.series_missing.error') };
  } finally {
    searchingAll.value = false;
  }
}
</script>

<template>
  <v-container fluid class="sonarr-page hb-page">
    <ServiceDownBanner service="sonarr" :instance="slug" />
    <SonarrNav />
    <SubPageHead :title="t('media.series_missing.title')" :count="episodeTotal">
      <v-btn
        v-if="rowCount > 0 || filtered"
        v-write
        :prepend-icon="msSearch"
        color="service"
        variant="flat"
        :loading="searchingAll"
        data-test="search-all-missing"
        @click="searchAll"
        >{{ t('media.series_missing.search_all') }}</v-btn
      >
    </SubPageHead>
    <div class="missing-toolbar mb-4">
      <v-filter-field
        v-model="search"
        :prepend-inner-icon="msSearch"
        :placeholder="t('media.arr_lists.search_series')"
        :aria-label="t('media.arr_lists.search_series')"
        density="compact"
        variant="outlined"
        clearable
        class="hb-search-field"
        data-test="missing-search-field"
      />
      <v-filter-select
        v-if="view === 'series'"
        :model-value="query.sort"
        :items="sortItems"
        :label="t('media.series_missing.sort_label')"
        density="compact"
        variant="outlined"
        hide-details
        class="missing-toolbar__sort"
        data-test="missing-sort"
        @update:model-value="(value: MissingSeriesSort | null) => setSort(value)"
      />
      <div class="missing-toolbar__views">
        <SegmentedControl
          :model-value="view"
          :options="viewOptions"
          :aria-label="t('media.series_missing.view_label')"
          data-test="missing-view"
          @update:model-value="setView"
        />
        <ViewModeMenu
          v-if="view === 'series'"
          v-model="viewMode"
          :options="modeOptions"
          :label="t('common.view_mode')"
          test-id="missing-series-view"
        />
      </div>
    </div>
    <FilterChips
      v-if="view === 'series'"
      :model-value="query.count"
      :options="countOptions"
      :label="t('media.series_missing.count_filter.label')"
      test-prefix="missing-count"
      class="mb-4"
      @update:model-value="setCount"
    />
    <v-alert
      v-if="banner"
      :type="banner.type"
      variant="tonal"
      density="compact"
      class="mb-3"
      data-test="missing-banner"
      >{{ banner.text }}</v-alert
    >
    <v-progress-linear v-if="pending" indeterminate color="service" />
    <template v-else>
      <EmptyState v-if="rowCount === 0" :title="emptyTitle" />
      <!-- Par série, comme la page Séries : pagination au-dessus et au-dessous. -->
      <template v-else-if="view === 'series'">
        <LibraryPagination v-bind="pagination" @update:page="setPage" />
        <MissingSeriesList
          :key="slug"
          :slug="slug"
          :series="series"
          :mode="viewMode"
          :states="states"
          :class="{ 'missing-content--loading': loading }"
          @search-episode="searchEpisode"
          @interactive="openReleases"
        />
        <LibraryPagination
          v-if="pagination.totalPages > 1"
          v-bind="pagination"
          @update:page="setPage"
        />
      </template>
      <!-- Une ligne par épisode (Cinéma §4 bis, comme les manquants de Radarr) :
           affiche, série, puis code, titre et date ; recherche à droite. -->
      <ul v-else class="hb-list-card" :class="{ 'missing-content--loading': loading }">
        <li
          v-for="episode in episodes"
          :key="episode.id"
          class="hb-list-card__row"
          data-test="missing-row"
        >
          <img
            v-if="posterUrl(episode.poster ?? null, 'w92')"
            :src="posterUrl(episode.poster ?? null, 'w92') ?? ''"
            alt=""
            class="sonarr-poster"
            loading="lazy"
            data-test="series-poster"
          />
          <div v-else class="sonarr-poster" />
          <div class="hb-list-card__main">
            <div class="hb-list-card__title">
              <router-link
                v-if="episode.seriesId !== null"
                :to="mediaDetailLocation('sonarr', slug, episode.seriesId)"
                class="sonarr-page__link text-truncate"
                >{{ episode.seriesTitle }}</router-link
              >
              <span v-else class="text-truncate">{{ episode.seriesTitle }}</span>
            </div>
            <div class="hb-list-card__line hb-list-card__line--wrap mt-1">
              <span class="num font-weight-bold">{{
                episodeCode(episode.seasonNumber, episode.episodeNumber)
              }}</span>
              <span v-if="episode.title" class="text-truncate">{{ episode.title }}</span>
              <span class="num">{{ episode.airDate ?? '—' }}</span>
            </div>
          </div>
          <div class="hb-list-card__actions">
            <MissingSearchButton
              :state="states[episode.id]"
              :label="t('media.series_missing.search_title')"
              data-test="missing-search"
              @click="searchEpisode(episode.id)"
            />
            <v-btn
              v-write
              :icon="msManageSearch"
              color="service-text"
              variant="text"
              :aria-label="t('media.series.detail.interactive_search')"
              :title="t('media.series.detail.interactive_search')"
              data-test="missing-interactive"
              @click="openReleases(episode.seriesTitle, episodeTarget(episode))"
            />
          </div>
        </li>
      </ul>
      <ArrPager
        v-if="view === 'episodes'"
        :page="page"
        :count="rowCount"
        :total="result?.totalRecords ?? 0"
        :page-size="result?.pageSize ?? 50"
        i18n-prefix="media.series_missing"
        pages-summary
        @update:page="setPage"
      />
    </template>
    <MissingReleasesDialog
      v-model="releasesOpen"
      :slug="slug"
      :series-title="releasesOf?.seriesTitle ?? ''"
      :target="releasesOf?.target ?? null"
    />
  </v-container>
</template>

<style scoped>
.missing-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.missing-toolbar__sort {
  flex: 0 1 300px;
}
.missing-toolbar__views {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-left: auto;
}
.missing-content--loading {
  opacity: 0.5;
}
@media (max-width: 959px) {
  .missing-toolbar__sort {
    flex: 1 1 100%;
  }
  .missing-toolbar__views {
    flex: 1 1 100%;
    justify-content: space-between;
  }
}
.sonarr-poster {
  flex: none;
  width: 36px;
  height: 54px;
  border-radius: 4px;
  object-fit: cover;
  background: rgb(var(--v-theme-surface-alt));
}
.sonarr-page__link {
  min-width: 0;
  color: inherit;
  text-decoration: none;
}
.sonarr-page__link:hover {
  text-decoration: underline;
}
</style>
