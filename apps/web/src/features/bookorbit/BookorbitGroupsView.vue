<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglets Auteurs et Séries de BookOrbit (#508, `/livres/bookorbit/auteurs`,
// `/livres/bookorbit/series`), une seule vue selon `kind`, sur
// `BookGroupsBrowser` (recherche, tri, mode d'affichage, pagination côté
// serveur ; critères dans l'URL). Un auteur montre son portrait (sinon la
// couverture d'un de ses livres) et son nombre de livres ; une série la
// couverture de son premier tome, ses auteurs et ses livres lus. Une affiche
// ouvre la fiche. Les séries se filtrent par type de livre en puces (#626,
// `?kind=` dans l'URL) ; le compte « lus / total » suit alors ce type.
import { BOOKORBIT_KIND_FILTERS, type BookorbitKindFilter } from '@hubarr/shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { ApiError } from '../../app/api/client';
import { useSessionStore } from '../../app/stores/session';
import EmptyState from '../../components/EmptyState.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import FilterChips from '../../components/ds/FilterChips.vue';
import PullToRefresh from '../../components/ds/PullToRefresh.vue';
import type { FilterChipOption } from '../../components/ds/types';
import BookGroupsBrowser from '../books/BookGroupsBrowser.vue';
import { useGroupsCriteria } from '../books/groups-criteria';
import type { BookGroupItem } from '../books/view-modes';
import BookorbitNav from './BookorbitNav.vue';
import {
  bookorbitAuthorImage,
  bookorbitCoverById,
  useBookorbitAuthors,
  useBookorbitSeriesList,
} from './bookorbit-api';
import { bookorbitAuthorRoute, bookorbitSeriesRoute } from './library';

const props = defineProps<{ kind: 'authors' | 'series' }>();
const { t } = useI18n();
const router = useRouter();
const session = useSessionStore();

const criteria = useGroupsCriteria(
  () => (props.kind === 'authors' ? 'books.authors.search' : 'books.series.search'),
  { kind: () => props.kind === 'series' },
);
const kindOptions = computed((): FilterChipOption<BookorbitKindFilter>[] =>
  BOOKORBIT_KIND_FILTERS.map((value) => ({ value, label: t(`books.media_filter.${value}`) })),
);
// Une seule des deux listes est lue, selon l'onglet.
const authors = useBookorbitAuthors(criteria.params, () => props.kind === 'authors');
const series = useBookorbitSeriesList(criteria.params, () => props.kind === 'series');
const list = computed(() => (props.kind === 'authors' ? authors : series));
const data = computed(() => list.value.data.value);
const unreachable = computed(
  () => list.value.error.value instanceof ApiError && list.value.error.value.status === 503,
);

const cards = computed((): BookGroupItem[] =>
  props.kind === 'authors'
    ? (authors.data.value?.items ?? []).map((row) => ({
        id: row.id,
        title: row.name,
        subtitle: t('books.library.books_count', { count: row.books }),
        image: bookorbitAuthorImage(row) ?? bookorbitCoverById(row.coverBookId),
        authors: null,
        books: row.books,
        status: null,
        progress: null,
        progressLabel: null,
        mediaType: null,
      }))
    : (series.data.value?.items ?? []).map((row) => {
        const read = t('books.bookorbit.series.read_count', {
          read: row.readCount,
          total: row.books,
        });
        const authorsText = row.authors.join(', ');
        return {
          id: row.id,
          title: row.name,
          subtitle: [authorsText, read].filter((part) => part !== '').join(' · '),
          image: bookorbitCoverById(row.coverBookId),
          authors: authorsText === '' ? null : authorsText,
          books: row.books,
          status: null,
          progress: row.books > 0 ? Math.round((row.readCount / row.books) * 100) : null,
          progressLabel: read,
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

function open(id: number): void {
  void router.push(props.kind === 'authors' ? bookorbitAuthorRoute(id) : bookorbitSeriesRoute(id));
}
</script>

<template>
  <v-container fluid class="hb-page" :data-test="`bookorbit-${kind}-page`">
    <ServiceDownBanner service="bookorbit" />
    <BookorbitNav />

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
        service="bookorbit"
        :kind="kind"
        :criteria="criteria"
        :page="data"
        :items="cards"
        :loading="list.isPlaceholderData.value"
        :view-preference="session.userPreferences.bookorbitView"
        :square="kind === 'authors'"
        @open="open"
      >
        <template v-if="kind === 'series'" #filters>
          <FilterChips
            :model-value="criteria.query.value.kind"
            :options="kindOptions"
            :label="t('books.media_filter.label')"
            test-prefix="bookorbit-series-kind"
            class="hb-book-toolbar__filters"
            @update:model-value="(value: BookorbitKindFilter) => criteria.navigate({ kind: value })"
          />
        </template>
      </BookGroupsBrowser>
    </PullToRefresh>
  </v-container>
</template>
