<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglet « Auteurs » de Chaptarr (lot 36, `/livres/auteurs`) : grille des
// auteurs (portrait, livres présents / connus, nombre de livres), filtrée par
// une recherche locale. Une carte ouvre la fiche de l'auteur.
import { isAuthorMonitored, type BookAuthor } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import { ApiError } from '../../app/api/client';
import { useTopBarSearch } from '../../app/service-chrome';
import EmptyState from '../../components/EmptyState.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import PosterCard from '../../components/ds/PosterCard.vue';
import { msPerson, msSearch } from '../../components/symbols';
import { bookImageUrl, booksApi, booksKeys } from './books-api';
import ChaptarrNav from './ChaptarrNav.vue';

const { t, locale } = useI18n();
const router = useRouter();
const { mdAndUp, smAndDown } = useDisplay();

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
function open(author: BookAuthor): void {
  void router.push({ name: 'chaptarr-author', params: { id: String(author.id) } });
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
      <v-filter-field
        v-if="mdAndUp"
        v-model="search"
        :prepend-inner-icon="msSearch"
        :placeholder="t('books.authors.search')"
        :aria-label="t('books.authors.search')"
        variant="outlined"
        clearable
        class="authors-search mb-4"
        data-test="authors-search"
      />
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
      <div v-else class="authors-grid" data-test="authors-grid">
        <PosterCard
          v-for="author in items"
          :key="author.id"
          :title="author.name"
          :subtitle="t('books.library.books_count', { count: author.bookCount })"
          :image="bookImageUrl('author', author.id, author.poster, 250)"
          :status="status(author)"
          :progress="
            author.bookCount > 0
              ? Math.round((author.bookFileCount / author.bookCount) * 100)
              : null
          "
          data-test="author-card"
          @open="open(author)"
        />
      </div>
    </template>
  </v-container>
</template>

<style scoped>
.authors-search {
  max-width: 420px;
}
/* Grille de la bibliothèque Films (design/cinema/DESIGN.md §4 bis) : deux
   colonnes sur mobile. */
.authors-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 22px 18px;
}
@media (max-width: 599px) {
  .authors-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px 12px;
  }
}
</style>
