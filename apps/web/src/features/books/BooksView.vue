<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Bibliothèque de Chaptarr (page Livres, lot 36) : livres et livres audio dans
// une seule liste, filtrable par type de média (Tous, Livres, Livres audio),
// par état en puces, recherche et tri (dans l'URL), grille de couvertures,
// pagination côté serveur, ajout d'un livre (bouton sur grand écran, FAB
// `?action=add` sur mobile). Une carte ouvre la fiche (`/livres/:id`).
import {
  BOOK_MEDIA_FILTERS,
  BOOK_SORTS,
  type BookFilter,
  type BookMediaFilter,
  type BookSort,
} from '@hubarr/shared';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import { vWrite } from '../../app/access';
import { ApiError } from '../../app/api/client';
import { notifyError } from '../../app/api/error-toast';
import { useFormat } from '../../app/format';
import { useFabQueryAction, useTopBarSearch } from '../../app/service-chrome';
import { useNotifyStore } from '../../app/stores/notify';
import EmptyState from '../../components/EmptyState.vue';
import LibraryPagination from '../../components/LibraryPagination.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import FilterChips from '../../components/ds/FilterChips.vue';
import PullToRefresh from '../../components/ds/PullToRefresh.vue';
import type { FilterChipOption } from '../../components/ds/types';
import { msAdd, msMenuBook, msSearch } from '../../components/symbols';
import BookAddDialog from './BookAddDialog.vue';
import BookCard from './BookCard.vue';
import { booksApi, booksKeys } from './books-api';
import { booksApiParams, booksQueryOf, booksRouteQuery, type BooksRouteQuery } from './books';
import ChaptarrNav from './ChaptarrNav.vue';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const queryClient = useQueryClient();
const notify = useNotifyStore();
const format = useFormat();
const { mdAndUp, smAndDown } = useDisplay();
const now = Date.now();

const query = computed(() => booksQueryOf(route.query));
const apiParams = computed(() => booksApiParams(query.value));

const library = useQuery({
  queryKey: computed(() => booksKeys.library(apiParams.value.toString())),
  queryFn: ({ signal }) => booksApi.library(apiParams.value, signal),
  placeholderData: keepPreviousData,
  retry: false,
});
const data = computed(() => library.data.value);
const totalPages = computed(() =>
  data.value === undefined ? 1 : Math.max(1, Math.ceil(data.value.total / data.value.perPage)),
);
const unreachable = computed(
  () => library.error.value instanceof ApiError && library.error.value.status === 503,
);
const subtitle = computed(() => {
  const stats = data.value?.stats;
  if (stats === undefined) return null;
  return `${t('books.library.books_count', { count: stats.books })} · ${format.bytes(stats.sizeOnDisk)}`;
});

// ── Critères (l'URL est la source de vérité) ────────────────────────────────

function navigate(change: Partial<BooksRouteQuery>, replace = false): void {
  const next = { ...query.value, page: 1, ...change };
  const location = { query: booksRouteQuery(next) };
  void (replace ? router.replace(location) : router.push(location));
}

const filterOptions = computed((): FilterChipOption<BookFilter>[] => {
  const stats = data.value?.stats;
  return [
    { value: 'all', label: t('books.filters.all'), count: stats?.books ?? null },
    { value: 'monitored', label: t('books.filters.monitored'), count: stats?.monitored ?? null },
    {
      value: 'unmonitored',
      label: t('books.filters.unmonitored'),
      count: stats === undefined ? null : stats.books - stats.monitored,
    },
    { value: 'missing', label: t('books.filters.missing') },
    { value: 'downloaded', label: t('books.filters.downloaded'), count: stats?.downloaded ?? null },
  ];
});
const mediaItems = computed(() =>
  BOOK_MEDIA_FILTERS.map((value) => {
    const stats = data.value?.stats;
    const count =
      stats === undefined
        ? null
        : value === 'all'
          ? stats.books
          : value === 'ebook'
            ? stats.ebooks
            : stats.audiobooks;
    return { value, label: t(`books.media_filter.${value}`), count };
  }),
);
const sortItems = computed(() =>
  BOOK_SORTS.map((value) => ({ value, title: t(`books.sort.${value}`) })),
);

// Recherche différée : une navigation 300 ms après la dernière frappe.
const search = ref(query.value.search);
let searchTimer: ReturnType<typeof setTimeout> | undefined;
watch(
  () => query.value.search,
  (value) => {
    if (value !== search.value.trim()) search.value = value;
  },
);
function onSearch(value: string | null): void {
  search.value = value ?? '';
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    if (search.value.trim() !== query.value.search) navigate({ search: search.value.trim() }, true);
  }, 300);
}
onBeforeUnmount(() => {
  clearTimeout(searchTimer);
});
// Sur mobile, la recherche est dans la barre du haut.
useTopBarSearch(() =>
  smAndDown.value
    ? { value: search.value, placeholder: t('books.library.search'), onInput: onSearch }
    : null,
);

// ── Actions ─────────────────────────────────────────────────────────────────

const addOpen = ref(false);
useFabQueryAction('add', () => (addOpen.value = true));

const pulling = ref(false);
async function pullRefresh(): Promise<void> {
  pulling.value = true;
  try {
    await library.refetch();
  } finally {
    pulling.value = false;
  }
}

function openBook(id: number): void {
  void router.push({ name: 'chaptarr-book', params: { id: String(id) } });
}

async function toggleMonitor(id: number, monitored: boolean): Promise<void> {
  try {
    await booksApi.monitorBook(id, !monitored);
    await queryClient.invalidateQueries({ queryKey: booksKeys.all() });
  } catch (error) {
    notifyError(notify, error, t, 'books.errors.action');
  }
}

function onAdded(id: number | null): void {
  void queryClient.invalidateQueries({ queryKey: booksKeys.all() });
  if (id !== null) openBook(id);
}
</script>

<template>
  <v-container fluid class="books-view" data-test="chaptarr-page">
    <ServiceDownBanner service="chaptarr" />
    <ChaptarrNav :subtitle="subtitle">
      <v-btn
        v-if="mdAndUp"
        v-write
        :prepend-icon="msAdd"
        color="service"
        variant="flat"
        size="small"
        data-test="books-add"
        @click="addOpen = true"
        >{{ t('books.add.title') }}</v-btn
      >
    </ChaptarrNav>

    <EmptyState
      v-if="library.isError.value && data === undefined && !unreachable"
      :title="t('error.generic.message')"
    >
      <v-btn variant="tonal" @click="library.refetch()">{{ t('common.action.retry') }}</v-btn>
    </EmptyState>

    <template v-if="data !== undefined">
      <FilterChips
        :model-value="query.filter"
        :options="filterOptions"
        :variant="mdAndUp ? 'tabs' : 'chips'"
        :label="t('books.filters.label')"
        test-prefix="books-filter"
        class="mb-3"
        @update:model-value="(filter: BookFilter) => navigate({ filter })"
      />
      <div class="books-toolbar mb-2">
        <v-btn-toggle
          :model-value="query.media"
          mandatory
          density="compact"
          variant="outlined"
          divided
          color="service-text"
          :aria-label="t('books.media_filter.label')"
          class="books-toolbar__media"
          data-test="books-media"
          @update:model-value="(media: BookMediaFilter) => navigate({ media })"
        >
          <v-btn
            v-for="item in mediaItems"
            :key="item.value"
            :value="item.value"
            size="small"
            :data-test="`books-media-${item.value}`"
            >{{ item.label
            }}<span v-if="item.count !== null" class="books-toolbar__count mono">{{
              item.count
            }}</span></v-btn
          >
        </v-btn-toggle>
        <v-text-field
          v-if="mdAndUp"
          :model-value="search"
          :prepend-inner-icon="msSearch"
          :placeholder="t('books.library.search')"
          :aria-label="t('books.library.search')"
          density="compact"
          variant="outlined"
          hide-details
          clearable
          class="books-toolbar__search"
          data-test="books-search"
          @update:model-value="onSearch"
        />
        <v-select
          :model-value="query.sort"
          :items="sortItems"
          :label="t('books.sort.label')"
          density="compact"
          variant="outlined"
          hide-details
          class="books-toolbar__sort"
          data-test="books-sort"
          @update:model-value="(sort: BookSort) => navigate({ sort })"
        />
      </div>

      <LibraryPagination
        :page="data.page"
        :total-pages="totalPages"
        :total="data.total"
        :library-total="data.libraryTotal"
        :per-page="data.perPage"
        i18n-prefix="books.pagination"
        @update:page="(page: number) => navigate({ page })"
      />

      <PullToRefresh :loading="pulling" @refresh="pullRefresh">
        <EmptyState
          v-if="data.items.length === 0"
          :icon="msMenuBook"
          :title="t(data.libraryTotal === 0 ? 'books.library.empty' : 'books.library.no_match')"
        />
        <div
          v-else
          class="books-grid"
          :class="{ 'books-grid--loading': library.isPlaceholderData.value }"
          data-test="books-grid"
        >
          <BookCard
            v-for="book in data.items"
            :key="book.id"
            :book="book"
            :now="now"
            @open="openBook(book.id)"
            @monitor="toggleMonitor(book.id, book.monitored)"
          />
        </div>
      </PullToRefresh>

      <LibraryPagination
        v-if="totalPages > 1"
        :page="data.page"
        :total-pages="totalPages"
        :total="data.total"
        :library-total="data.libraryTotal"
        :per-page="data.perPage"
        i18n-prefix="books.pagination"
        @update:page="(page: number) => navigate({ page })"
      />
    </template>
    <div v-else-if="library.isPending.value" class="d-flex justify-center pa-8">
      <v-progress-circular indeterminate color="service" />
    </div>

    <BookAddDialog v-model="addOpen" @added="onAdded" @show="openBook" />
  </v-container>
</template>

<style scoped>
.books-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.books-toolbar__count {
  margin-inline-start: 6px;
  opacity: 0.7;
}
.books-toolbar__search {
  flex: 1 1 260px;
  max-width: 420px;
}
.books-toolbar__sort {
  flex: 0 0 200px;
  margin-left: auto;
}
.books-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 20px 16px;
  transition: opacity 0.15s;
}
.books-grid--loading {
  opacity: 0.6;
}
@media (max-width: 599px) {
  .books-grid {
    grid-template-columns: repeat(auto-fill, minmax(110px, 1fr));
    gap: 12px 10px;
  }
  .books-toolbar__media {
    flex: 1 1 100%;
  }
  .books-toolbar__sort {
    flex: 1 1 auto;
  }
}
</style>
