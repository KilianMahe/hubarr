<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglet Livres de BookOrbit (#508, `/livres/bookorbit`) : bibliothèque
// BookOrbit lue avec la clé du service (livres et livres audio du compte de
// la clé). Composé comme la bibliothèque de Chaptarr (design/cinema/DESIGN.md
// §4 bis, sur `PC-Films`) : en-tête et onglets, barre d'outils (recherche, état de lecture en puces, type en
// segmenté, bibliothèque, tri ; critères dans l'URL), mode d'affichage (grille,
// mur, étendu, tableau, #558 ; préférence du compte, `auto` : grille) et
// pagination côté serveur. Lecture seule : aucune action sur BookOrbit.
import {
  BOOKORBIT_KIND_FILTERS,
  BOOKORBIT_SORTS,
  BOOKORBIT_STATUS_FILTERS,
  type BookorbitBooksQuery,
  type BookorbitKindFilter,
  type BookorbitLibraryBook,
  type BookorbitSort,
  type BookorbitStatusFilter,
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
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import ViewModeMenu from '../../components/ds/ViewModeMenu.vue';
import type { FilterChipOption } from '../../components/ds/types';
import { msMenuBook, msSearch } from '../../components/symbols';
import { bookViewOptions, initialBookViewMode } from '../books/view-modes';
import BookorbitBookCard from './BookorbitBookCard.vue';
import BookorbitBookListItem from './BookorbitBookListItem.vue';
import BookorbitBookTable from './BookorbitBookTable.vue';
import BookorbitNav from './BookorbitNav.vue';
import { useBookorbitBooks, useBookorbitLibraries } from './bookorbit-api';
import {
  bookorbitBookRoute,
  bookorbitApiParams,
  bookorbitQueryOf,
  bookorbitRouteQuery,
} from './library';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const { mdAndUp, smAndDown } = useDisplay();
const session = useSessionStore();

// Mode d'affichage : préférence du compte à chaque ouverture (`auto` : grille,
// sur mobile aussi) ; un changement ne vaut que pour la visite.
const viewMode = ref(initialBookViewMode(session.userPreferences.bookorbitView, 'grid'));
const viewOptions = computed(() => bookViewOptions(t));

const query = computed(() => bookorbitQueryOf(route.query));
const books = useBookorbitBooks(() => bookorbitApiParams(query.value));
const libraries = useBookorbitLibraries();

const data = computed(() => books.data.value);
const totalPages = computed(() =>
  data.value === undefined ? 1 : Math.max(1, Math.ceil(data.value.total / data.value.perPage)),
);
const unreachable = computed(
  () => books.error.value instanceof ApiError && books.error.value.status === 503,
);

// Chiffres de la bibliothèque choisie (ou de toutes) : compteurs du type et
// total « filtrés sur N » de la pagination.
const scope = computed(() => {
  const rows = (libraries.data.value?.libraries ?? []).filter(
    (row) => query.value.library === undefined || row.id === query.value.library,
  );
  if (libraries.data.value === undefined) return null;
  return {
    books: rows.reduce((sum, row) => sum + row.books, 0),
    ebooks: rows.reduce((sum, row) => sum + row.ebooks, 0),
    audiobooks: rows.reduce((sum, row) => sum + row.audiobooks, 0),
  };
});

// ── Critères (l'URL est la source de vérité) ────────────────────────────────

function navigate(change: Partial<BookorbitBooksQuery>, replace = false): void {
  const next: BookorbitBooksQuery = { ...query.value, page: 1, ...change };
  const location = { query: bookorbitRouteQuery(next) };
  void (replace ? router.replace(location) : router.push(location));
}

const statusOptions = computed((): FilterChipOption<BookorbitStatusFilter>[] =>
  BOOKORBIT_STATUS_FILTERS.map((value) => ({
    value,
    label: t(`books.bookorbit.filters.${value}`),
    ...(value === 'all' ? { count: scope.value?.books ?? null } : {}),
  })),
);
const kindItems = computed(() =>
  BOOKORBIT_KIND_FILTERS.map((value) => {
    const count =
      scope.value === null
        ? null
        : value === 'all'
          ? scope.value.books
          : value === 'ebook'
            ? scope.value.ebooks
            : scope.value.audiobooks;
    const label = t(`books.media_filter.${value}`);
    return {
      value,
      label: count === null ? label : `${label} · ${String(count)}`,
      dataTest: `bookorbit-kind-${value}`,
    };
  }),
);
const libraryItems = computed(() => [
  { value: 0, title: t('books.bookorbit.library.all') },
  ...(libraries.data.value?.libraries ?? []).map((row) => ({ value: row.id, title: row.name })),
]);
const sortItems = computed(() =>
  BOOKORBIT_SORTS.map((value) => ({ value, title: t(`books.bookorbit.sort.${value}`) })),
);

function onLibrary(value: number | null): void {
  const { library: _library, ...rest } = query.value;
  const next = value === null || value === 0 ? rest : { ...rest, library: value };
  void router.push({ query: bookorbitRouteQuery({ ...next, page: 1 }) });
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
    ? { value: search.value, placeholder: t('books.bookorbit.search'), onInput: onSearch }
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

function openBook(book: Pick<BookorbitLibraryBook, 'id'>): void {
  void router.push(bookorbitBookRoute(book.id));
}
</script>

<template>
  <v-container fluid class="hb-page" data-test="bookorbit-page">
    <ServiceDownBanner service="bookorbit" />
    <BookorbitNav />

    <PullToRefresh :loading="pulling" @refresh="pullRefresh">
      <EmptyState
        v-if="books.isError.value && data === undefined && !unreachable"
        :title="t('error.generic.message')"
      >
        <v-btn variant="tonal" @click="books.refetch()">{{ t('common.action.retry') }}</v-btn>
      </EmptyState>

      <template v-if="data !== undefined">
        <!-- Barre d'outils (design/cinema/DESIGN.md §4 bis, comme la bibliothèque
             de Chaptarr) : recherche, état en puces, type en segmenté,
             bibliothèque et tri à droite ; sur mobile, la recherche est dans la
             barre du haut. -->
        <div class="bookorbit-toolbar mb-4">
          <v-filter-field
            v-if="mdAndUp"
            :model-value="search"
            :prepend-inner-icon="msSearch"
            :placeholder="t('books.bookorbit.search')"
            :aria-label="t('books.bookorbit.search')"
            variant="outlined"
            clearable
            class="bookorbit-toolbar__search"
            data-test="bookorbit-search"
            @update:model-value="onSearch"
          />
          <FilterChips
            :model-value="query.status"
            :options="statusOptions"
            :label="t('books.bookorbit.filters.label')"
            test-prefix="bookorbit-status"
            class="bookorbit-toolbar__filters"
            @update:model-value="(status: BookorbitStatusFilter) => navigate({ status })"
          />
          <SegmentedControl
            :model-value="query.kind"
            :options="kindItems"
            :aria-label="t('books.media_filter.label')"
            :block="!mdAndUp"
            class="bookorbit-toolbar__kind"
            data-test="bookorbit-kind"
            @update:model-value="(kind: BookorbitKindFilter) => navigate({ kind })"
          />
          <v-filter-select
            v-if="libraryItems.length > 2"
            :model-value="query.library ?? 0"
            :items="libraryItems"
            :label="t('books.bookorbit.library.label')"
            variant="outlined"
            class="bookorbit-toolbar__select"
            data-test="bookorbit-library"
            @update:model-value="onLibrary"
          />
          <v-filter-select
            :model-value="query.sort"
            :items="sortItems"
            :label="t('books.bookorbit.sort.label')"
            variant="outlined"
            class="bookorbit-toolbar__select bookorbit-toolbar__sort"
            data-test="bookorbit-sort"
            @update:model-value="(sort: BookorbitSort) => navigate({ sort })"
          />
          <span class="bookorbit-toolbar__break" aria-hidden="true" />
          <ViewModeMenu
            v-model="viewMode"
            :options="viewOptions"
            :label="t('common.view_mode')"
            test-id="bookorbit-view"
            class="bookorbit-toolbar__view"
          />
        </div>

        <LibraryPagination
          :page="data.page"
          :total-pages="totalPages"
          :total="data.total"
          :library-total="scope?.books ?? data.total"
          :per-page="data.perPage"
          i18n-prefix="books.pagination"
          @update:page="(page: number) => navigate({ page })"
        />

        <EmptyState
          v-if="data.items.length === 0"
          :icon="msMenuBook"
          :title="
            t(
              scope !== null && scope.books === 0
                ? 'books.bookorbit.empty'
                : 'books.library.no_match',
            )
          "
          data-test="bookorbit-empty"
        />
        <div
          v-else
          class="bookorbit-content"
          :class="{ 'bookorbit-content--loading': books.isPlaceholderData.value }"
          data-test="bookorbit-content"
          :data-view="viewMode"
        >
          <div
            v-if="viewMode === 'grid' || viewMode === 'wall'"
            class="hb-library-grid"
            :class="{ 'hb-library-grid--wall': viewMode === 'wall' }"
            data-test="bookorbit-grid"
          >
            <BookorbitBookCard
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
            data-test="bookorbit-list"
          >
            <BookorbitBookListItem
              v-for="book in data.items"
              :key="book.id"
              :book="book"
              @open="openBook(book)"
            />
          </v-card>
          <BookorbitBookTable v-else :books="data.items" @open="openBook" />
        </div>

        <LibraryPagination
          v-if="totalPages > 1"
          :page="data.page"
          :total-pages="totalPages"
          :total="data.total"
          :library-total="scope?.books ?? data.total"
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

<style scoped>
.bookorbit-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.bookorbit-toolbar__search {
  flex: 1 1 260px;
  max-width: 420px;
}
.bookorbit-toolbar__filters {
  flex: 0 1 auto;
  min-width: 0;
}
.bookorbit-toolbar__select {
  flex: 0 0 200px;
}
.bookorbit-toolbar__sort {
  margin-left: auto;
}
.bookorbit-toolbar__view {
  flex: 0 0 auto;
}
.bookorbit-content {
  transition: opacity 0.15s;
}
.bookorbit-content--loading {
  opacity: 0.6;
}
/* Sous 1800 px, les puces passent sur leur propre rangée (saut de ligne
   `__break`), avec le mode d'affichage au bout. */
.bookorbit-toolbar__break {
  display: none;
}
@media (max-width: 1799px) {
  .bookorbit-toolbar__break {
    display: block;
    flex: 0 0 100%;
    order: 1;
    height: 0;
    /* Rangée vide : pas d'écart en plus. */
    margin-bottom: -12px;
  }
  .bookorbit-toolbar__filters {
    flex: 1 1 0;
    order: 2;
  }
  .bookorbit-toolbar__view {
    order: 3;
  }
}
/* Sur mobile, le tri et le mode d'affichage partagent une rangée, les puces
   passent dessous. */
@media (max-width: 959px) {
  .bookorbit-toolbar__break {
    display: none;
  }
  .bookorbit-toolbar__filters {
    order: 1;
  }
  .bookorbit-toolbar__view {
    order: 0;
  }
  .bookorbit-toolbar__filters,
  .bookorbit-toolbar__kind,
  .bookorbit-toolbar__select {
    flex: 1 1 100%;
  }
  .bookorbit-toolbar__sort {
    flex: 1 1 0;
    min-width: 0;
    margin-left: 0;
  }
}
</style>
