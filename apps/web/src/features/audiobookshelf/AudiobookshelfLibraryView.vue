<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglet Livres d'Audiobookshelf (#618, `/livres/audiobookshelf`) : livres
// audio des bibliothèques visibles par la clé du service, composé comme
// l'onglet Livres de BookOrbit (design/cinema/DESIGN.md §4 bis) : en-tête et
// onglets, barre d'outils (recherche, état d'écoute en puces, bibliothèque,
// tri ; critères dans l'URL), mode d'affichage (grille, mur, étendu, tableau ;
// préférence du compte, `auto` : grille) et pagination côté serveur. Lecture
// seule : aucune action sur Audiobookshelf.
import {
  AUDIOBOOKSHELF_SORTS,
  AUDIOBOOKSHELF_STATUS_FILTERS,
  type AudiobookshelfBooksQuery,
  type AudiobookshelfLibraryBook,
  type AudiobookshelfSort,
  type AudiobookshelfStatusFilter,
} from '@hubarr/shared';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import { ApiError } from '../../app/api/client';
import { useTopBarSearch } from '../../app/service-chrome';
import { useSessionStore } from '../../app/stores/session';
import EmptyState from '../../components/EmptyState.vue';
import LibraryPagination from '../../components/LibraryPagination.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import FilterChips from '../../components/ds/FilterChips.vue';
import PullToRefresh from '../../components/ds/PullToRefresh.vue';
import ViewModeMenu from '../../components/ds/ViewModeMenu.vue';
import type { FilterChipOption } from '../../components/ds/types';
import { msHeadphones, msSearch } from '../../components/symbols';
import { bookViewOptions, initialBookViewMode } from '../books/view-modes';
import AudiobookshelfBookCard from './AudiobookshelfBookCard.vue';
import AudiobookshelfBookListItem from './AudiobookshelfBookListItem.vue';
import AudiobookshelfBookTable from './AudiobookshelfBookTable.vue';
import AudiobookshelfNav from './AudiobookshelfNav.vue';
import { useAudiobookshelfBooks, useAudiobookshelfLibraries } from './audiobookshelf-api';
import {
  audiobookshelfApiParams,
  audiobookshelfBookRoute,
  audiobookshelfQueryOf,
  audiobookshelfRouteQuery,
} from './library';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const { mdAndUp, smAndDown } = useDisplay();
const session = useSessionStore();

// Mode d'affichage : préférence du compte à chaque ouverture (`auto` : grille,
// sur mobile aussi) ; un changement ne vaut que pour la visite.
const viewMode = ref(initialBookViewMode(session.userPreferences.audiobookshelfView, 'grid'));
const viewOptions = computed(() => bookViewOptions(t));

const query = computed(() => audiobookshelfQueryOf(route.query));
const books = useAudiobookshelfBooks(() => audiobookshelfApiParams(query.value));
const libraries = useAudiobookshelfLibraries();

const data = computed(() => books.data.value);
const totalPages = computed(() =>
  data.value === undefined ? 1 : Math.max(1, Math.ceil(data.value.total / data.value.perPage)),
);
const unreachable = computed(
  () => books.error.value instanceof ApiError && books.error.value.status === 503,
);

// Livres de la bibliothèque choisie (ou de toutes) : total « filtrés sur N ».
const scope = computed(() => {
  if (libraries.data.value === undefined) return null;
  return libraries.data.value.libraries
    .filter((row) => query.value.library === undefined || row.id === query.value.library)
    .reduce((sum, row) => sum + row.books, 0);
});

// ── Critères (l'URL est la source de vérité) ────────────────────────────────

function navigate(change: Partial<AudiobookshelfBooksQuery>, replace = false): void {
  const next: AudiobookshelfBooksQuery = { ...query.value, page: 1, ...change };
  const location = { query: audiobookshelfRouteQuery(next) };
  void (replace ? router.replace(location) : router.push(location));
}

const statusOptions = computed((): FilterChipOption<AudiobookshelfStatusFilter>[] =>
  AUDIOBOOKSHELF_STATUS_FILTERS.map((value) => ({
    value,
    label: t(`books.audiobookshelf.filters.${value}`),
    ...(value === 'all' ? { count: scope.value } : {}),
  })),
);
const libraryItems = computed(() => [
  { value: '', title: t('books.source_library.all') },
  ...(libraries.data.value?.libraries ?? []).map((row) => ({ value: row.id, title: row.name })),
]);
const sortItems = computed(() =>
  AUDIOBOOKSHELF_SORTS.map((value) => ({
    value,
    title: t(`books.audiobookshelf.sort.${value}`),
  })),
);

function onLibrary(value: string | null): void {
  const { library: _library, ...rest } = query.value;
  const next = value === null || value === '' ? rest : { ...rest, library: value };
  void router.push({ query: audiobookshelfRouteQuery({ ...next, page: 1 }) });
}

// Recherche différée : une navigation 300 ms après la dernière frappe.
const search = ref(query.value.q);
let searchTimer: ReturnType<typeof setTimeout> | undefined;
watch(
  () => query.value.q,
  (value) => {
    if (value !== search.value.trim()) search.value = value;
  },
);
function onSearch(value: string | null): void {
  search.value = value ?? '';
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    if (search.value.trim() !== query.value.q) navigate({ q: search.value.trim() }, true);
  }, 300);
}
onBeforeUnmount(() => {
  clearTimeout(searchTimer);
});
// Sur mobile, la recherche est dans la barre du haut.
useTopBarSearch(() =>
  smAndDown.value
    ? { value: search.value, placeholder: t('books.audiobookshelf.search'), onInput: onSearch }
    : null,
);

const pulling = ref(false);
async function pullRefresh(): Promise<void> {
  pulling.value = true;
  try {
    await Promise.all([books.refetch(), libraries.refetch()]);
  } finally {
    pulling.value = false;
  }
}

function openBook(book: Pick<AudiobookshelfLibraryBook, 'id'>): void {
  void router.push(audiobookshelfBookRoute(book.id));
}
</script>

<template>
  <v-container fluid class="hb-page" data-test="audiobookshelf-page">
    <ServiceDownBanner service="audiobookshelf" />
    <AudiobookshelfNav />

    <PullToRefresh :loading="pulling" @refresh="pullRefresh">
      <EmptyState
        v-if="books.isError.value && data === undefined && !unreachable"
        :title="t('error.generic.message')"
      >
        <v-btn variant="tonal" @click="books.refetch()">{{ t('common.action.retry') }}</v-btn>
      </EmptyState>

      <template v-if="data !== undefined">
        <!-- Barre d'outils commune aux bibliothèques de lecture (`hb-book-toolbar`) :
             recherche, état d'écoute en puces, bibliothèque et tri à droite ;
             sur mobile, la recherche est dans la barre du haut. -->
        <div class="hb-book-toolbar mb-4">
          <v-filter-field
            v-if="mdAndUp"
            :model-value="search"
            :prepend-inner-icon="msSearch"
            :placeholder="t('books.audiobookshelf.search')"
            :aria-label="t('books.audiobookshelf.search')"
            variant="outlined"
            clearable
            class="hb-book-toolbar__search"
            data-test="audiobookshelf-search"
            @update:model-value="onSearch"
          />
          <FilterChips
            :model-value="query.status"
            :options="statusOptions"
            :label="t('books.audiobookshelf.filters.label')"
            test-prefix="audiobookshelf-status"
            class="hb-book-toolbar__filters"
            @update:model-value="(status: AudiobookshelfStatusFilter) => navigate({ status })"
          />
          <v-filter-select
            v-if="libraryItems.length > 2"
            :model-value="query.library ?? ''"
            :items="libraryItems"
            :label="t('books.source_library.label')"
            variant="outlined"
            class="hb-book-toolbar__select"
            data-test="audiobookshelf-library"
            @update:model-value="onLibrary"
          />
          <v-filter-select
            :model-value="query.sort"
            :items="sortItems"
            :label="t('books.sort.label')"
            variant="outlined"
            class="hb-book-toolbar__select hb-book-toolbar__sort"
            data-test="audiobookshelf-sort"
            @update:model-value="(sort: AudiobookshelfSort) => navigate({ sort })"
          />
          <span class="hb-book-toolbar__break" aria-hidden="true" />
          <ViewModeMenu
            v-model="viewMode"
            :options="viewOptions"
            :label="t('common.view_mode')"
            test-id="audiobookshelf-view"
            class="hb-book-toolbar__view"
          />
        </div>

        <LibraryPagination
          :page="data.page"
          :total-pages="totalPages"
          :total="data.total"
          :library-total="scope ?? data.total"
          :per-page="data.perPage"
          i18n-prefix="books.pagination"
          @update:page="(page: number) => navigate({ page })"
        />

        <EmptyState
          v-if="data.items.length === 0"
          :icon="msHeadphones"
          :title="t(scope === 0 ? 'books.audiobookshelf.empty' : 'books.library.no_match')"
          data-test="audiobookshelf-empty"
        />
        <div
          v-else
          class="hb-book-content"
          :class="{ 'hb-book-content--loading': books.isPlaceholderData.value }"
          data-test="audiobookshelf-content"
          :data-view="viewMode"
        >
          <div
            v-if="viewMode === 'grid' || viewMode === 'wall'"
            class="hb-library-grid"
            :class="{ 'hb-library-grid--wall': viewMode === 'wall' }"
            data-test="audiobookshelf-grid"
          >
            <AudiobookshelfBookCard
              v-for="book in data.items"
              :key="book.id"
              :book="book"
              :compact="viewMode === 'wall'"
              @open="openBook(book)"
            />
          </div>
          <v-card
            v-else-if="viewMode === 'extended'"
            variant="flat"
            class="hb-library-list"
            data-test="audiobookshelf-list"
          >
            <AudiobookshelfBookListItem
              v-for="book in data.items"
              :key="book.id"
              :book="book"
              @open="openBook(book)"
            />
          </v-card>
          <AudiobookshelfBookTable v-else :books="data.items" @open="openBook" />
        </div>

        <LibraryPagination
          v-if="totalPages > 1"
          :page="data.page"
          :total-pages="totalPages"
          :total="data.total"
          :library-total="scope ?? data.total"
          :per-page="data.perPage"
          i18n-prefix="books.pagination"
          @update:page="(page: number) => navigate({ page })"
        />
      </template>
      <div v-else-if="books.isPending.value" class="d-flex justify-center pa-8">
        <v-progress-circular indeterminate color="primary" />
      </div>
    </PullToRefresh>
  </v-container>
</template>
