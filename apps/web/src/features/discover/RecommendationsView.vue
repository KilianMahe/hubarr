<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// « Recommandé pour vous » (`/decouverte/recommandations`, lot 31) : toutes
// les recommandations personnelles (100 au plus) en grille, comme « Tout
// voir », avec les filtres de la recherche de Découvrir (type, genre, note,
// « Masquer ce que j'ai ») plus l'année (ou la décennie) de sortie et
// « D'après » un titre regardé, et le tri.
// Filtres en ligne sur grand écran, en feuille du bas sur mobile (§4 bis).
// Filtrage et tri dans le navigateur : la liste est calculée une fois par le
// serveur (gardée 3 h par compte).
import { useQuery } from '@tanstack/vue-query';
import type { TmdbCard } from '@hubarr/shared';
import { computed, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { VBottomSheet } from 'vuetify/components';
import DialogTitle from '../../components/DialogTitle.vue';
import EmptyState from '../../components/EmptyState.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import { msExplore, msFilterList } from '../../components/symbols';
import DiscoverFilters from './DiscoverFilters.vue';
import DiscoverHeader from './DiscoverHeader.vue';
import MediaCard from './MediaCard.vue';
import TmdbDetailDialog from './TmdbDetailDialog.vue';
import { discoverApi } from './discover-api';
import {
  DEFAULT_RECOMMENDATION_FILTERS,
  RECOMMENDATION_SORTS,
  activeFilterCount,
  filterRecommendations,
  genresOf,
  yearOptions,
  type RecommendationType,
} from './recommendations';
import { useRouteDetail } from './useRouteDetail';

const { t } = useI18n();
const { smAndDown } = useDisplay();
const detail = useRouteDetail();
const openCard = (card: TmdbCard) => {
  detail.value = { type: card.type, id: card.id };
};

// Même clé que la rangée de Découvrir et le widget : une seule lecture.
const query = useQuery({
  queryKey: ['discover', 'watched'],
  queryFn: ({ signal }) => discoverApi.watched(signal),
  staleTime: 600_000,
  retry: false,
});
const all = computed(() => query.data.value?.results ?? []);

const filters = reactive({ ...DEFAULT_RECOMMENDATION_FILTERS });
const filtersOpen = ref(false);
const filterCount = computed(() => activeFilterCount(filters));
const reset = () => Object.assign(filters, DEFAULT_RECOMMENDATION_FILTERS);
/** Le segment « Type » ne propose pas « Animés » ici. */
const setType = (value: string) => {
  const next: RecommendationType = value === 'movie' || value === 'tv' ? value : 'all';
  filters.type = next;
};
const cards = computed(() => filterRecommendations(all.value, filters));

// Genres : noms TMDB des films et des séries, limités à ceux des recommandations.
// Clé propre : celle de la recherche (`['discover', 'genres', type]`) garde une autre forme.
const genreNames = useQuery({
  queryKey: ['discover', 'recommendations', 'genres'],
  queryFn: async ({ signal }) => {
    const lists = await Promise.all(
      (['movie', 'tv'] as const).map((type) => discoverApi.genres(type, signal)),
    );
    return lists.flatMap((list) => list.genres);
  },
  staleTime: 3_600_000,
  retry: false,
});
const genreItems = computed(() => {
  const present = genresOf(all.value);
  const names = new Map<number, string>();
  for (const g of genreNames.data.value ?? []) if (!names.has(g.id)) names.set(g.id, g.name);
  return [
    { value: 0, title: t('decouverte.srch.all_genres') },
    ...[...present]
      .flatMap((id) => {
        const title = names.get(id);
        return title === undefined ? [] : [{ value: id, title }];
      })
      .sort((a, b) => a.title.localeCompare(b.title)),
  ];
});
const voteItems = computed(() => [
  { value: 0, title: t('decouverte.srch.any_rating') },
  ...[5, 6, 7, 8].map((v) => ({ value: v, title: `≥ ${v}` })),
]);
const sortItems = computed(() =>
  RECOMMENDATION_SORTS.map((value) => ({ value, title: t(`decouverte.srch.sort.${value}`) })),
);
// Année : décennies présentes, chacune suivie de ses années (un tiret les distingue).
const yearItems = computed(() => [
  { value: '', title: t('decouverte.explorer.any_year') },
  ...yearOptions(all.value).flatMap(({ decade, years }) => [
    {
      value: `${decade}s`,
      title: t('decouverte.explorer.decade_label', { decade: String(decade) }),
    },
    ...years.map((year) => ({ value: String(year), title: `– ${year}` })),
  ]),
]);
const fromItems = computed(() => [
  { value: '', title: t('decouverte.recommended.from_all') },
  ...(query.data.value?.sources ?? []).map((title) => ({ value: title, title })),
]);
const subtitle = computed(() =>
  query.data.value?.linked
    ? t('decouverte.section.watched.subtitle', { count: query.data.value.seeds })
    : null,
);
</script>

<template>
  <v-container fluid class="py-4" data-test="recommendations-view">
    <DiscoverHeader :title="t('decouverte.section.watched.title')" :subtitle="subtitle" />
    <ServiceDownBanner service="tmdb" />
    <v-progress-linear v-if="query.isPending.value" indeterminate color="primary" />
    <EmptyState
      v-else-if="!query.data.value?.linked"
      :icon="msExplore"
      :title="t('decouverte.recommended.unlinked')"
      data-test="recommendations-unlinked"
    />
    <EmptyState
      v-else-if="all.length === 0"
      :icon="msExplore"
      :title="t('decouverte.recommended.empty')"
      data-test="recommendations-empty"
    />
    <template v-else>
      <div class="d-flex flex-wrap align-center ga-2 mb-4">
        <template v-if="!smAndDown">
          <DiscoverFilters
            v-model:genre="filters.genre"
            v-model:vote="filters.vote"
            v-model:sort="filters.sort"
            v-model:hide-owned="filters.hideOwned"
            :type="filters.type"
            :genre-items="genreItems"
            :vote-items="voteItems"
            :sort-items="sortItems"
            :anime="false"
            data-test="recommendations-filters"
            @update:type="setType"
          >
            <v-filter-select
              v-model="filters.year"
              :items="yearItems"
              density="compact"
              variant="outlined"
              hide-details
              :label="t('decouverte.explorer.section.year')"
              data-test="recommendations-year"
            />
            <v-filter-select
              v-model="filters.from"
              :items="fromItems"
              density="compact"
              variant="outlined"
              hide-details
              :label="t('decouverte.recommended.from')"
              data-test="recommendations-from"
            />
          </DiscoverFilters>
          <v-btn v-if="filterCount > 0" variant="text" @click="reset">{{
            t('decouverte.filters.reset')
          }}</v-btn>
        </template>
        <template v-else>
          <v-badge :content="filterCount" :model-value="filterCount > 0" color="primary">
            <v-btn
              :prepend-icon="msFilterList"
              variant="outlined"
              data-test="recommendations-filters-open"
              @click="filtersOpen = true"
              >{{ t('decouverte.filters.drawer_title') }}</v-btn
            >
          </v-badge>
          <v-btn v-if="filterCount > 0" variant="text" @click="reset">{{
            t('decouverte.filters.reset')
          }}</v-btn>
        </template>
        <v-spacer />
        <span class="text-body-small text-muted mono" data-test="recommendations-count">{{
          t('decouverte.recommended.count', { count: cards.length })
        }}</span>
      </div>

      <EmptyState
        v-if="cards.length === 0"
        :icon="msExplore"
        :title="t('decouverte.search.no_filter_results')"
        data-test="recommendations-no-results"
      />
      <div class="recommendations-grid" data-test="recommendations-grid">
        <MediaCard
          v-for="card in cards"
          :key="`${card.type}-${card.id}`"
          :card="card"
          :because="card.because"
          @open="openCard"
        />
      </div>
    </template>

    <VBottomSheet v-if="smAndDown" v-model="filtersOpen">
      <v-card>
        <DialogTitle :title="t('decouverte.filters.drawer_title')" @close="filtersOpen = false" />
        <v-card-text>
          <DiscoverFilters
            v-model:genre="filters.genre"
            v-model:vote="filters.vote"
            v-model:sort="filters.sort"
            v-model:hide-owned="filters.hideOwned"
            :type="filters.type"
            :genre-items="genreItems"
            :vote-items="voteItems"
            :sort-items="sortItems"
            :anime="false"
            stacked
            @update:type="setType"
          >
            <v-filter-select
              v-model="filters.year"
              :items="yearItems"
              density="compact"
              variant="outlined"
              hide-details
              :label="t('decouverte.explorer.section.year')"
              data-test="recommendations-year"
            />
            <v-filter-select
              v-model="filters.from"
              :items="fromItems"
              density="compact"
              variant="outlined"
              hide-details
              :label="t('decouverte.recommended.from')"
              data-test="recommendations-from"
            />
          </DiscoverFilters>
        </v-card-text>
        <v-card-actions>
          <v-btn variant="text" @click="reset">{{ t('decouverte.filters.reset') }}</v-btn>
          <v-spacer />
          <v-btn color="primary" variant="flat" @click="filtersOpen = false">{{
            t('decouverte.filters.apply')
          }}</v-btn>
        </v-card-actions>
      </v-card>
    </VBottomSheet>
    <TmdbDetailDialog v-model="detail" />
  </v-container>
</template>

<style scoped>
.recommendations-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 16px;
}
</style>
