<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglets Auteurs et Séries d'Audiobookshelf (#618,
// `/livres/audiobookshelf/auteurs`, `/livres/audiobookshelf/series`), une
// seule vue selon `kind`, sur `BookGroupsBrowser` comme BookOrbit
// (recherche, tri, mode d'affichage, pagination ; critères dans l'URL). Un
// auteur montre son portrait et son nombre de livres audio ; une série la
// couverture de son premier tome, ses auteurs et ses livres terminés. Une
// affiche ouvre la fiche.
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { ApiError } from '../../app/api/client';
import { useSessionStore } from '../../app/stores/session';
import EmptyState from '../../components/EmptyState.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import PullToRefresh from '../../components/ds/PullToRefresh.vue';
import BookGroupsBrowser from '../books/BookGroupsBrowser.vue';
import { useGroupsCriteria } from '../books/groups-criteria';
import type { BookGroupItem } from '../books/view-modes';
import AudiobookshelfNav from './AudiobookshelfNav.vue';
import {
  audiobookshelfAuthorImage,
  audiobookshelfCoverById,
  useAudiobookshelfAuthors,
  useAudiobookshelfSeriesList,
} from './audiobookshelf-api';
import { audiobookshelfAuthorRoute, audiobookshelfSeriesRoute } from './library';

const props = defineProps<{ kind: 'authors' | 'series' }>();
const { t } = useI18n();
const router = useRouter();
const session = useSessionStore();

const criteria = useGroupsCriteria(() =>
  props.kind === 'authors' ? 'books.authors.search' : 'books.series.search',
);
// Une seule des deux listes est lue, selon l'onglet.
const authors = useAudiobookshelfAuthors(criteria.params, () => props.kind === 'authors');
const series = useAudiobookshelfSeriesList(criteria.params, () => props.kind === 'series');
const list = computed(() => (props.kind === 'authors' ? authors : series));
const data = computed(() => list.value.data.value);
const unreachable = computed(
  () => list.value.error.value instanceof ApiError && list.value.error.value.status === 503,
);

const cards = computed((): BookGroupItem<string>[] =>
  props.kind === 'authors'
    ? (authors.data.value?.items ?? []).map((row) => ({
        id: row.id,
        title: row.name,
        subtitle: t('books.audiobookshelf.books_count', { count: row.books }),
        image: audiobookshelfAuthorImage(row),
        authors: null,
        books: row.books,
        status: null,
        progress: null,
        progressLabel: null,
        mediaType: null,
      }))
    : (series.data.value?.items ?? []).map((row) => {
        const finished = t('books.audiobookshelf.series.finished_count', {
          finished: row.finishedCount,
          total: row.books,
        });
        const authorsText = row.authors.join(', ');
        return {
          id: row.id,
          title: row.name,
          subtitle: [authorsText, finished].filter((part) => part !== '').join(' · '),
          image: audiobookshelfCoverById(row.coverBookId),
          authors: authorsText === '' ? null : authorsText,
          books: row.books,
          status: null,
          progress: row.books > 0 ? Math.round((row.finishedCount / row.books) * 100) : null,
          progressLabel: finished,
          mediaType: null,
        };
      }),
);

const pulling = ref(false);
async function pullRefresh(): Promise<void> {
  pulling.value = true;
  try {
    await list.value.refetch();
  } finally {
    pulling.value = false;
  }
}

function open(id: string): void {
  void router.push(
    props.kind === 'authors' ? audiobookshelfAuthorRoute(id) : audiobookshelfSeriesRoute(id),
  );
}
</script>

<template>
  <v-container fluid class="hb-page" :data-test="`audiobookshelf-${kind}-page`">
    <ServiceDownBanner service="audiobookshelf" />
    <AudiobookshelfNav />

    <PullToRefresh :loading="pulling" @refresh="pullRefresh">
      <v-progress-linear v-if="list.isPending.value" indeterminate color="primary" />
      <EmptyState
        v-else-if="list.isError.value && data === undefined && !unreachable"
        :title="t('error.generic.message')"
      >
        <v-btn variant="tonal" @click="list.refetch()">{{ t('common.action.retry') }}</v-btn>
      </EmptyState>

      <BookGroupsBrowser
        v-if="data !== undefined"
        service="audiobookshelf"
        :kind="kind"
        :criteria="criteria"
        :page="data"
        :items="cards"
        :loading="list.isPlaceholderData.value"
        :view-preference="session.userPreferences.audiobookshelfView"
        square
        @open="open"
      />
    </PullToRefresh>
  </v-container>
</template>
