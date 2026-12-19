<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts" generic="Id extends number | string">
// Contenu des onglets Auteurs et Séries d'une bibliothèque de lecture
// (BookOrbit, #508 ; Audiobookshelf, #618), composé comme les onglets Auteurs
// et Séries de Chaptarr (design/cinema/DESIGN.md §4 bis) : recherche (barre du
// haut sur mobile), tri, mode d'affichage (grille, mur, lignes, tableau ;
// préférence du compte pour le service), pagination côté serveur, état vide,
// puis la liste (`BookGroupList`). Les critères viennent de
// `useGroupsCriteria` (URL source de vérité) ; une entrée ouvre sa fiche.
// L'emplacement `filters` reçoit les filtres propres à une liste (type de
// livre des séries BookOrbit, #626), après la recherche.
import type { BookGroupSort, BookViewMode } from '@hubarr/shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import EmptyState from '../../components/EmptyState.vue';
import LibraryPagination from '../../components/LibraryPagination.vue';
import ViewModeMenu from '../../components/ds/ViewModeMenu.vue';
import { msPerson, msSearch, msShelves } from '../../components/symbols';
import BookGroupList from './BookGroupList.vue';
import type { useGroupsCriteria } from './groups-criteria';
import { bookViewOptions, initialBookViewMode, type BookGroupItem } from './view-modes';

const props = defineProps<{
  /** Préfixe des `data-test` (`<service>-groups-…`, `<service>-author-…`). */
  service: string;
  kind: 'authors' | 'series';
  criteria: ReturnType<typeof useGroupsCriteria>;
  page: { page: number; total: number; perPage: number };
  items: readonly BookGroupItem<Id>[];
  /** Page suivante en cours de lecture (données précédentes affichées). */
  loading: boolean;
  /** Préférence de mode d'affichage du compte pour ce service. */
  viewPreference: BookViewMode | 'auto';
  /** Affiches carrées (portraits, couvertures de livres audio). */
  square?: boolean;
}>();
const emit = defineEmits<{ open: [id: Id] }>();
const { t } = useI18n();
const { mdAndUp } = useDisplay();

// Mode d'affichage : préférence du compte à chaque ouverture (`auto` : grille) ;
// un changement ne vaut que pour la visite.
const viewMode = ref(initialBookViewMode(props.viewPreference, 'grid'));
const viewOptions = computed(() => bookViewOptions(t));

// Clés i18n de Chaptarr, génériques (« Rechercher un auteur… »).
const keys = computed(() => (props.kind === 'authors' ? 'books.authors' : 'books.series'));
const totalPages = computed(() => Math.max(1, Math.ceil(props.page.total / props.page.perPage)));
const query = computed(() => props.criteria.query.value);
</script>

<template>
  <div class="hb-book-toolbar hb-book-toolbar--groups mb-4">
    <v-filter-field
      v-if="mdAndUp"
      :model-value="criteria.search.value"
      :prepend-inner-icon="msSearch"
      :placeholder="t(`${keys}.search`)"
      :aria-label="t(`${keys}.search`)"
      variant="outlined"
      clearable
      class="hb-book-toolbar__search"
      :data-test="`${service}-groups-search`"
      @update:model-value="criteria.onSearch"
    />
    <slot name="filters" />
    <v-filter-select
      :model-value="query.sort"
      :items="criteria.sortItems.value"
      :label="t('books.sort.label')"
      variant="outlined"
      class="hb-book-toolbar__select hb-book-toolbar__sort"
      :data-test="`${service}-groups-sort`"
      @update:model-value="(sort: BookGroupSort) => criteria.navigate({ sort })"
    />
    <ViewModeMenu
      v-model="viewMode"
      :options="viewOptions"
      :label="t('common.view_mode')"
      :test-id="`${service}-groups-view`"
    />
  </div>

  <LibraryPagination
    :page="page.page"
    :total-pages="totalPages"
    :total="page.total"
    :library-total="page.total"
    :per-page="page.perPage"
    i18n-prefix="books.pagination"
    @update:page="(target: number) => criteria.navigate({ page: target })"
  />

  <EmptyState
    v-if="items.length === 0"
    :icon="kind === 'authors' ? msPerson : msShelves"
    :title="t(query.q === '' && query.kind === 'all' ? `${keys}.empty` : `${keys}.no_match`)"
    :data-test="`${service}-groups-empty`"
  />
  <div
    v-else
    class="hb-book-content"
    :class="{ 'hb-book-content--loading': loading }"
    :data-test="`${service}-groups-content`"
    :data-view="viewMode"
  >
    <BookGroupList
      :items="items"
      :mode="viewMode"
      :square="square"
      :test-id="kind === 'authors' ? `${service}-author` : `${service}-series`"
      @open="(id: Id) => emit('open', id)"
    />
  </div>

  <LibraryPagination
    v-if="totalPages > 1"
    class="mt-6"
    :page="page.page"
    :total-pages="totalPages"
    :total="page.total"
    :library-total="page.total"
    :per-page="page.perPage"
    i18n-prefix="books.pagination"
    @update:page="(target: number) => criteria.navigate({ page: target })"
  />
</template>
