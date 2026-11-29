<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Filtres de la recherche de la découverte : type (segmenté), genre, note
// minimale, tri, « Masquer ce que j'ai ». En ligne sous la recherche sur
// grand écran ; empilés dans une feuille du bas sur mobile (`stacked`).
import type { SmartSearchParams } from './discover-api';
import { useI18n } from 'vue-i18n';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';

type SearchType = 'all' | 'movie' | 'tv' | 'anime';
type SortValue = NonNullable<SmartSearchParams['sort']>;

const type = defineModel<SearchType>('type', { required: true });
const genre = defineModel<number>('genre', { required: true });
const vote = defineModel<number>('vote', { required: true });
const sort = defineModel<SortValue>('sort', { required: true });
const hideOwned = defineModel<boolean>('hideOwned', { required: true });
defineProps<{
  genreItems: { value: number; title: string }[];
  voteItems: { value: number; title: string }[];
  sortItems: { value: SortValue; title: string }[];
  stacked?: boolean;
}>();
const { t } = useI18n();
</script>

<template>
  <div class="discover-filters" :class="{ 'discover-filters--stacked': stacked }">
    <SegmentedControl
      v-model="type"
      :block="stacked"
      :aria-label="t('decouverte.filters.type')"
      :options="[
        { value: 'all', label: t('decouverte.filters.all') },
        { value: 'movie', label: t('decouverte.filters.movies') },
        { value: 'tv', label: t('decouverte.filters.series') },
        { value: 'anime', label: t('decouverte.filters.anime'), dataTest: 'discover-type-anime' },
      ]"
    />
    <v-filter-select
      v-model="genre"
      :items="genreItems"
      density="compact"
      variant="outlined"
      hide-details
      class="discover-filters__field"
      :label="t('decouverte.filters.genre')"
    />
    <v-filter-select
      v-model="vote"
      :items="voteItems"
      density="compact"
      variant="outlined"
      hide-details
      class="discover-filters__field discover-filters__field--narrow"
      :label="t('decouverte.srch.rating')"
    />
    <v-filter-select
      v-model="sort"
      :items="sortItems"
      density="compact"
      variant="outlined"
      hide-details
      class="discover-filters__field"
      :label="t('decouverte.filters.sort')"
    />
    <v-switch
      v-model="hideOwned"
      :label="t('decouverte.srch.hide_owned')"
      density="compact"
      hide-details
      color="primary"
      data-test="discover-hide-owned"
    />
  </div>
</template>

<style scoped>
.discover-filters {
  display: flex;
  flex: 1 1 auto;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.discover-filters__field {
  flex: 0 1 200px;
  min-width: 140px;
}
.discover-filters__field--narrow {
  flex-basis: 160px;
}
.discover-filters--stacked {
  flex-direction: column;
  align-items: stretch;
  gap: 14px;
}
.discover-filters--stacked .discover-filters__field {
  flex: none;
}
</style>
