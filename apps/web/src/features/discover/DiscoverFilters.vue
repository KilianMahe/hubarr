<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Filtres de la recherche de la découverte : type (segmenté), genre, note
// minimale, tri, « Masquer ce que j'ai ». En ligne sous la recherche sur
// grand écran ; empilés dans une feuille du bas sur mobile (`stacked`).
// Repris par la page « Recommandé pour vous » (lot 31) : sans « Animés »
// (`anime: false`), avec des filtres de plus dans l'emplacement par défaut
// (chacun de la largeur d'un champ).
// Cinéma (design/cinema/DESIGN.md §4, `PC-Decouvrir`) : segmenté de 52 px,
// selects à libellé flottant de 48 px en pilule (Genre, Note, Tri ; demande
// du test du lot 8, à la place du rayon 14 de la planche),
// interrupteur ; même composant dans la feuille du bas sur mobile.
import type { SmartSearchParams } from './discover-api';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';

type SearchType = 'all' | 'movie' | 'tv' | 'anime';
type SortValue = NonNullable<SmartSearchParams['sort']>;

const type = defineModel<SearchType>('type', { required: true });
const genre = defineModel<number>('genre', { required: true });
const vote = defineModel<number>('vote', { required: true });
const sort = defineModel<SortValue>('sort', { required: true });
const hideOwned = defineModel<boolean>('hideOwned', { required: true });
const props = withDefaults(
  defineProps<{
    genreItems: { value: number; title: string }[];
    voteItems: { value: number; title: string }[];
    sortItems: { value: SortValue; title: string }[];
    stacked?: boolean;
    /** Type « Animés » proposé. */
    anime?: boolean;
  }>(),
  { stacked: false, anime: true },
);
const { t } = useI18n();
const typeOptions = computed(() => [
  { value: 'all' as const, label: t('decouverte.filters.all') },
  { value: 'movie' as const, label: t('decouverte.filters.movies') },
  { value: 'tv' as const, label: t('decouverte.filters.series') },
  ...(props.anime
    ? [
        {
          value: 'anime' as const,
          label: t('decouverte.filters.anime'),
          dataTest: 'discover-type-anime',
        },
      ]
    : []),
]);
</script>

<template>
  <div class="discover-filters" :class="{ 'discover-filters--stacked': stacked }">
    <SegmentedControl
      v-model="type"
      size="large"
      :block="stacked"
      :aria-label="t('decouverte.filters.type')"
      :options="typeOptions"
    />
    <v-filter-select
      v-model="genre"
      :items="genreItems"
      variant="outlined"
      class="discover-filters__field"
      :label="t('decouverte.filters.genre')"
    />
    <slot />
    <v-filter-select
      v-model="vote"
      :items="voteItems"
      variant="outlined"
      class="discover-filters__field discover-filters__field--narrow"
      :label="t('decouverte.srch.rating')"
    />
    <v-filter-select
      v-model="sort"
      :items="sortItems"
      variant="outlined"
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
  gap: 12px;
}
.discover-filters__field,
.discover-filters > :slotted(*) {
  flex: 0 1 190px;
  min-width: 150px;
}
.discover-filters__field--narrow {
  flex-basis: 200px;
}
.discover-filters > .v-switch {
  flex: none;
}
.discover-filters--stacked {
  flex-direction: column;
  align-items: stretch;
  gap: 14px;
}
.discover-filters--stacked .discover-filters__field,
.discover-filters--stacked > :slotted(*) {
  flex: none;
}
</style>
