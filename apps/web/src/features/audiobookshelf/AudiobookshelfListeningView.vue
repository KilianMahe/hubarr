<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglet Écoute d'Audiobookshelf (#618, `/livres/audiobookshelf/ecoute`) :
// rayons d'affiches de l'utilisateur de la clé, comme l'onglet Lecture de
// BookOrbit : écoutes en cours (avec l'avancement), puis tome suivant des
// séries commencées. Un rayon vide est masqué ; sans aucun rayon, un état
// vide. Une affiche ouvre la fiche du livre.
import type { AudiobookshelfLibraryBook } from '@hubarr/shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { ApiError } from '../../app/api/client';
import EmptyState from '../../components/EmptyState.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import PullToRefresh from '../../components/ds/PullToRefresh.vue';
import { msHeadphones } from '../../components/symbols';
import PosterRow from '../dashboard/cards/PosterRow.vue';
import PosterTile from '../dashboard/cards/PosterTile.vue';
import AudiobookshelfNav from './AudiobookshelfNav.vue';
import { audiobookshelfCover, useAudiobookshelfShelves } from './audiobookshelf-api';
import { audiobookshelfBookRoute } from './library';

const { t } = useI18n();
const router = useRouter();
const shelves = useAudiobookshelfShelves();

const unreachable = computed(
  () => shelves.error.value instanceof ApiError && shelves.error.value.status === 503,
);
const rows = computed(() => {
  const value = shelves.data.value;
  return [
    {
      key: 'listening',
      title: t('books.audiobookshelf.shelves.listening'),
      books: value?.listening ?? [],
    },
    {
      key: 'continue-series',
      title: t('books.audiobookshelf.shelves.continue_series'),
      books: value?.continueSeries ?? [],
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

function openBook(book: Pick<AudiobookshelfLibraryBook, 'id'>): void {
  void router.push(audiobookshelfBookRoute(book.id));
}
</script>

<template>
  <v-container fluid class="hb-page" data-test="audiobookshelf-listening-page">
    <ServiceDownBanner service="audiobookshelf" />
    <AudiobookshelfNav />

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
        :icon="msHeadphones"
        :title="t('books.audiobookshelf.shelves.empty')"
        data-test="audiobookshelf-shelves-empty"
      />
      <div v-else-if="shelves.data.value" class="abs-shelves">
        <PosterRow
          v-for="row in rows"
          :key="row.key"
          :title="row.title"
          :data-test="`listening-shelf-${row.key}`"
        >
          <PosterTile
            v-for="book in row.books"
            :key="book.id"
            :title="book.title"
            :subtitle="book.author ?? t('dashboard.audiobookshelf.unknown_author')"
            :detail="row.key === 'continue-series' ? book.series : null"
            :poster="audiobookshelfCover(book)"
            :tv="false"
            :icon="msHeadphones"
            :progress="row.key === 'listening' ? book.progress : null"
            data-test="listening-shelf-item"
            @open="openBook(book)"
          />
        </PosterRow>
      </div>
    </PullToRefresh>
  </v-container>
</template>

<style scoped>
.abs-shelves {
  display: grid;
  gap: 24px;
}
</style>
