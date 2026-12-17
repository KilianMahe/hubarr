<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglet « Séries » de Chaptarr (#500, `/livres/series`) : séries de la
// bibliothèque, une par type de média comme dans Chaptarr (couverture du
// premier livre, livres présents / livres de la série, type de média en
// badge), en grille, mur, lignes ou tableau (#558, préférence du compte),
// filtrées par une recherche locale. Composition de l'onglet Auteurs
// (design/cinema/DESIGN.md §4 bis). Une entrée ouvre la fiche de la série.
import type { BookSeries } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import { ApiError } from '../../app/api/client';
import { useTopBarSearch } from '../../app/service-chrome';
import { useSessionStore } from '../../app/stores/session';
import EmptyState from '../../components/EmptyState.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import ViewModeMenu from '../../components/ds/ViewModeMenu.vue';
import { msSearch, msShelves } from '../../components/symbols';
import { bookImageUrl, booksApi, booksKeys } from './books-api';
import { seriesStatus } from './books';
import BookGroupList from './BookGroupList.vue';
import ChaptarrNav from './ChaptarrNav.vue';
import { bookViewOptions, initialBookViewMode, type BookGroupItem } from './view-modes';

const { t, locale } = useI18n();
const router = useRouter();
const { mdAndUp, smAndDown } = useDisplay();
const session = useSessionStore();

// Mode d'affichage (#558) : préférence de Chaptarr à chaque ouverture (`auto` :
// grille) ; un changement ne vaut que pour la visite.
const viewMode = ref(initialBookViewMode(session.userPreferences.chaptarrView, 'grid'));
const viewOptions = computed(() => bookViewOptions(t));

const series = useQuery({
  queryKey: booksKeys.seriesList(),
  queryFn: ({ signal }) => booksApi.seriesList(signal),
  retry: false,
});
const unreachable = computed(
  () => series.error.value instanceof ApiError && series.error.value.status === 503,
);

const search = ref('');
useTopBarSearch(() =>
  smAndDown.value
    ? {
        value: search.value,
        placeholder: t('books.series.search'),
        onInput: (value: string | null) => (search.value = value ?? ''),
      }
    : null,
);
const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase(locale.value);
const items = computed(() => {
  const all = series.data.value?.items ?? [];
  const term = normalize(search.value.trim());
  return [...all]
    .filter((item) => term === '' || normalize(item.title).includes(term))
    .sort((a, b) => a.title.localeCompare(b.title, locale.value));
});

function status(item: BookSeries) {
  const state = seriesStatus(item);
  return {
    label: `${item.bookFileCount}/${item.bookCount}`,
    color: state.color,
    title: t(state.labelKey),
  };
}
const cover = (item: BookSeries) =>
  item.cover === null ? null : bookImageUrl('book', item.cover.bookId, item.cover.file, 250);
const groups = computed((): BookGroupItem[] =>
  items.value.map((item) => ({
    id: item.id,
    title: item.title,
    subtitle: t('books.library.books_count', { count: item.bookCount }),
    image: cover(item),
    authors: null,
    books: item.bookCount,
    status: status(item),
    progress: item.bookCount > 0 ? Math.round((item.bookFileCount / item.bookCount) * 100) : null,
    progressLabel: null,
    mediaType: item.mediaType,
  })),
);
function open(id: number): void {
  void router.push({ name: 'chaptarr-serie', params: { id: String(id) } });
}
</script>

<template>
  <v-container fluid class="hb-page" data-test="chaptarr-series-page">
    <ServiceDownBanner service="chaptarr" />
    <ChaptarrNav
      :subtitle="
        series.data.value
          ? t('books.series.count', { count: series.data.value.items.length })
          : null
      "
    />
    <v-progress-linear v-if="series.isPending.value" indeterminate color="primary" />
    <EmptyState
      v-else-if="series.isError.value && !unreachable"
      :title="t('error.generic.message')"
    >
      <v-btn variant="tonal" @click="series.refetch()">{{ t('common.action.retry') }}</v-btn>
    </EmptyState>
    <template v-else-if="series.data.value">
      <div class="book-groups-toolbar mb-4">
        <v-filter-field
          v-if="mdAndUp"
          v-model="search"
          :prepend-inner-icon="msSearch"
          :placeholder="t('books.series.search')"
          :aria-label="t('books.series.search')"
          variant="outlined"
          clearable
          class="book-groups-toolbar__search"
          data-test="series-search"
        />
        <ViewModeMenu
          v-model="viewMode"
          :options="viewOptions"
          :label="t('common.view_mode')"
          test-id="series-view"
        />
      </div>
      <EmptyState
        v-if="items.length === 0"
        :icon="msShelves"
        :title="
          t(series.data.value.items.length === 0 ? 'books.series.empty' : 'books.series.no_match')
        "
      />
      <div v-else data-test="series-content" :data-view="viewMode">
        <BookGroupList :items="groups" :mode="viewMode" test-id="series" @open="open" />
      </div>
    </template>
  </v-container>
</template>

<style scoped>
/* Recherche à gauche, mode d'affichage à droite (seul sur mobile, la recherche
   étant dans la barre du haut). */
.book-groups-toolbar {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
}
.book-groups-toolbar__search {
  flex: 1 1 260px;
  max-width: 420px;
  margin-right: auto;
}
</style>
