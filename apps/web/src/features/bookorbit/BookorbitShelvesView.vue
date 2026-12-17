<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglet Lecture de BookOrbit (#508, `/livres/bookorbit/lecture`) : rayons
// d'affiches du compte de la clé, comme les widgets de l'accueil : en cours
// (avec l'avancement), suite d'une série, à lire. Un rayon vide est masqué ;
// sans aucun rayon, un état vide. Une affiche ouvre la fiche du livre.
import type { BookorbitLibraryBook } from '@hubarr/shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { ApiError } from '../../app/api/client';
import EmptyState from '../../components/EmptyState.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import PullToRefresh from '../../components/ds/PullToRefresh.vue';
import { msBookmark, msHeadphones, msMenuBook } from '../../components/symbols';
import PosterRow from '../dashboard/cards/PosterRow.vue';
import PosterTile from '../dashboard/cards/PosterTile.vue';
import BookorbitNav from './BookorbitNav.vue';
import { bookorbitAuthors, bookorbitCover, useBookorbitShelves } from './bookorbit-api';
import { bookorbitBookRoute } from './library';

const { t } = useI18n();
const router = useRouter();
const shelves = useBookorbitShelves();

const unreachable = computed(
  () => shelves.error.value instanceof ApiError && shelves.error.value.status === 503,
);
const rows = computed(() => {
  const value = shelves.data.value;
  return [
    { key: 'reading', title: t('books.bookorbit.shelves.reading'), books: value?.reading ?? [] },
    { key: 'up-next', title: t('books.bookorbit.shelves.up_next'), books: value?.upNext ?? [] },
    {
      key: 'want-to-read',
      title: t('books.bookorbit.shelves.want_to_read'),
      books: value?.wantToRead ?? [],
    },
  ].filter((row) => row.books.length > 0);
});

const pulling = ref(false);
async function pullRefresh(): Promise<void> {
  pulling.value = true;
  try {
    await shelves.refetch();
  } finally {
    pulling.value = false;
  }
}

function openBook(book: Pick<BookorbitLibraryBook, 'id'>): void {
  void router.push(bookorbitBookRoute(book.id));
}
</script>

<template>
  <v-container fluid class="hb-page" data-test="bookorbit-reading-page">
    <ServiceDownBanner service="bookorbit" />
    <BookorbitNav />

    <PullToRefresh :loading="pulling" @refresh="pullRefresh">
      <v-progress-linear v-if="shelves.isPending.value" indeterminate color="primary" />
      <EmptyState
        v-else-if="shelves.isError.value && !unreachable"
        :title="t('error.generic.message')"
      >
        <v-btn variant="tonal" @click="shelves.refetch()">{{ t('common.action.retry') }}</v-btn>
      </EmptyState>
      <EmptyState
        v-else-if="shelves.data.value && rows.length === 0"
        :icon="msBookmark"
        :title="t('books.bookorbit.shelves.empty')"
        data-test="bookorbit-shelves-empty"
      />
      <div v-else-if="shelves.data.value" class="bookorbit-shelves">
        <!-- Affiches de rangée (comme les widgets de l'accueil), cliquables. -->
        <PosterRow
          v-for="row in rows"
          :key="row.key"
          :title="row.title"
          :data-test="`reading-shelf-${row.key}`"
        >
          <PosterTile
            v-for="book in row.books"
            :key="book.id"
            :title="book.title"
            :subtitle="bookorbitAuthors(book) ?? t('dashboard.bookorbit.unknown_author')"
            :detail="t(`dashboard.bookorbit.kind.${book.kind}`)"
            :poster="bookorbitCover(book)"
            :tv="false"
            :icon="book.kind === 'audiobook' ? msHeadphones : msMenuBook"
            :progress="row.key === 'reading' ? book.progress : null"
            data-test="reading-shelf-item"
            @open="openBook(book)"
          />
        </PosterRow>
      </div>
    </PullToRefresh>
  </v-container>
</template>

<style scoped>
.bookorbit-shelves {
  display: grid;
  gap: 24px;
}
</style>
