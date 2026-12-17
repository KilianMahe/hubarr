<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglet « Auteurs » de Chaptarr (lot 36, `/livres/auteurs`) : auteurs
// (portrait, livres présents / connus, nombre de livres) en grille, mur, lignes
// ou tableau (#558, préférence du compte), filtrés par une recherche locale.
// Une entrée ouvre la fiche de l'auteur.
import { isAuthorMonitored, type BookAuthor } from '@hubarr/shared';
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
import { msPerson, msSearch } from '../../components/symbols';
import { bookImageUrl, booksApi, booksKeys } from './books-api';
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

const authors = useQuery({
  queryKey: booksKeys.authors(),
  queryFn: ({ signal }) => booksApi.authors(signal),
  retry: false,
});
const unreachable = computed(
  () => authors.error.value instanceof ApiError && authors.error.value.status === 503,
);

const search = ref('');
useTopBarSearch(() =>
  smAndDown.value
    ? {
        value: search.value,
        placeholder: t('books.authors.search'),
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
  const all = authors.data.value?.items ?? [];
  const term = normalize(search.value.trim());
  return [...all]
    .filter((author) => term === '' || normalize(author.name).includes(term))
    .sort((a, b) => a.sortName.localeCompare(b.sortName, locale.value));
});

function status(author: BookAuthor) {
  const complete = author.bookFileCount >= author.bookCount;
  const color = !isAuthorMonitored(author) ? 'muted' : complete ? 'success' : 'error';
  const label = t(
    !isAuthorMonitored(author)
      ? 'books.state.unmonitored'
      : complete
        ? 'books.author.complete'
        : 'books.author.incomplete',
  );
  return { label: `${author.bookFileCount}/${author.bookCount}`, color, title: label };
}
const groups = computed((): BookGroupItem[] =>
  items.value.map((author) => ({
    id: author.id,
    title: author.name,
    subtitle: t('books.library.books_count', { count: author.bookCount }),
    image: bookImageUrl('author', author.id, author.poster, 250),
    authors: null,
    books: author.bookCount,
    status: status(author),
    progress:
      author.bookCount > 0 ? Math.round((author.bookFileCount / author.bookCount) * 100) : null,
    progressLabel: null,
    mediaType: null,
  })),
);
function open(id: number): void {
  void router.push({ name: 'chaptarr-author', params: { id: String(id) } });
}
</script>

<template>
  <v-container fluid class="hb-page" data-test="chaptarr-authors-page">
    <ServiceDownBanner service="chaptarr" />
    <ChaptarrNav
      :subtitle="
        authors.data.value
          ? t('books.authors.count', { count: authors.data.value.items.length })
          : null
      "
    />
    <v-progress-linear v-if="authors.isPending.value" indeterminate color="primary" />
    <EmptyState
      v-else-if="authors.isError.value && !unreachable"
      :title="t('error.generic.message')"
    >
      <v-btn variant="tonal" @click="authors.refetch()">{{ t('common.action.retry') }}</v-btn>
    </EmptyState>
    <template v-else-if="authors.data.value">
      <div class="book-groups-toolbar mb-4">
        <v-filter-field
          v-if="mdAndUp"
          v-model="search"
          :prepend-inner-icon="msSearch"
          :placeholder="t('books.authors.search')"
          :aria-label="t('books.authors.search')"
          variant="outlined"
          clearable
          class="book-groups-toolbar__search"
          data-test="authors-search"
        />
        <ViewModeMenu
          v-model="viewMode"
          :options="viewOptions"
          :label="t('common.view_mode')"
          test-id="authors-view"
        />
      </div>
      <EmptyState
        v-if="items.length === 0"
        :icon="msPerson"
        :title="
          t(
            authors.data.value.items.length === 0
              ? 'books.authors.empty'
              : 'books.authors.no_match',
          )
        "
      />
      <div v-else data-test="authors-content" :data-view="viewMode">
        <BookGroupList :items="groups" :mode="viewMode" test-id="author" @open="open" />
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
