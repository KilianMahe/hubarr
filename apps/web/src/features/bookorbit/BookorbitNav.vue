<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// En-tête des pages BookOrbit de la famille Livres (#508), sur `BookServiceNav`
// : onglets livres, lecture, auteurs, séries et découvrir ; méta : livres et taille des
// bibliothèques visibles par la clé.
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';
import BookServiceNav from '../books/BookServiceNav.vue';
import { useBookorbitLibraries } from './bookorbit-api';
import { BOOKORBIT_PAGES, BOOKORBIT_PARENT_OF } from './bookorbit-pages';

const { t } = useI18n();
const format = useFormat();
const libraries = useBookorbitLibraries();
const summary = computed(() => {
  const rows = libraries.data.value?.libraries;
  if (rows === undefined) return null;
  const books = rows.reduce((sum, row) => sum + row.books, 0);
  const size = rows.reduce((sum, row) => sum + row.sizeBytes, 0);
  return `${t('books.library.books_count', { count: books })} · ${format.bytes(size)}`;
});
</script>

<template>
  <BookServiceNav
    service="bookorbit"
    :pages="BOOKORBIT_PAGES"
    :parent-of="BOOKORBIT_PARENT_OF"
    :summary="summary"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </BookServiceNav>
</template>
