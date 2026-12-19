<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// En-tête des pages Audiobookshelf de la famille Livres (#618), sur
// `BookServiceNav` comme BookOrbit : onglets livres, écoute, auteurs et
// séries ; méta : livres audio et durée totale des bibliothèques visibles par
// la clé.
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import BookServiceNav from '../books/BookServiceNav.vue';
import { formatBookDuration } from '../books/books';
import { AUDIOBOOKSHELF_PAGES, AUDIOBOOKSHELF_PARENT_OF } from './audiobookshelf-pages';
import { useAudiobookshelfLibraries } from './audiobookshelf-api';

const { t } = useI18n();
const libraries = useAudiobookshelfLibraries();
const summary = computed(() => {
  const rows = libraries.data.value?.libraries;
  if (rows === undefined) return null;
  const books = rows.reduce((sum, row) => sum + row.books, 0);
  const seconds = rows.reduce((sum, row) => sum + row.durationSeconds, 0);
  const duration = formatBookDuration(Math.round(seconds / 60));
  return [t('books.audiobookshelf.books_count', { count: books }), duration]
    .filter((part) => part !== null)
    .join(' · ');
});
</script>

<template>
  <BookServiceNav
    service="audiobookshelf"
    :pages="AUDIOBOOKSHELF_PAGES"
    :parent-of="AUDIOBOOKSHELF_PARENT_OF"
    :summary="summary"
  />
</template>
