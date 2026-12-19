<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Fiche d'une série BookOrbit (#508, `/livres/bookorbit/series/:id`), composée
// comme celle d'une série Chaptarr (design/cinema/DESIGN.md §4 bis) :
// bandeau (couverture du premier livre, livres lus sur le total, auteurs),
// puis livres de la série dans son ordre. Une série mixte sépare ses livres et
// ses livres audio en deux cartes, chacune avec ses lus (#625). Fil d'Ariane
// vers BookOrbit ; onglet Séries actif.
import type { BookorbitLibraryBook } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { ApiError } from '../../app/api/client';
import { historyState } from '../../app/router/history-state';
import EmptyState from '../../components/EmptyState.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import DetailCard from '../../components/ds/DetailCard.vue';
import DetailLayout from '../../components/ds/DetailLayout.vue';
import DetailState from '../../components/ds/DetailState.vue';
import MetaLine from '../../components/ds/MetaLine.vue';
import {
  msBookmark,
  msCheckCircle,
  msError,
  msHeadphones,
  msMenuBook,
} from '../../components/symbols';
import BookorbitBookList from './BookorbitBookList.vue';
import { bookorbitCover, useBookorbitSeries } from './bookorbit-api';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const id = computed(() => Number(route.params.id) || 0);
const detail = useBookorbitSeries(id);
const series = computed(() => detail.data.value);
const notFound = computed(
  () => detail.error.value instanceof ApiError && detail.error.value.status === 404,
);

const title = computed(() => series.value?.name ?? '');
const poster = computed(() => {
  const cover = series.value?.books.find((book) => book.hasCover);
  return cover ? bookorbitCover(cover) : null;
});
const complete = computed(
  () =>
    series.value !== undefined &&
    series.value.total > 0 &&
    series.value.readCount >= series.value.total,
);

/** Carte de livres de la fiche : toute la série, ou un seul type dans une série mixte. */
interface BookSection {
  key: 'all' | 'ebook' | 'audiobook';
  title: string;
  icon: string;
  books: BookorbitLibraryBook[];
  /** Lus sur le total de la carte, seulement dans une série mixte chargée en entier. */
  readCount: string | null;
  test: string;
}

const partial = computed(
  () => series.value !== undefined && series.value.total > series.value.books.length,
);
const sections = computed<BookSection[]>(() => {
  const books = series.value?.books ?? [];
  const ebooks = books.filter((book) => book.kind === 'ebook');
  const audiobooks = books.filter((book) => book.kind === 'audiobook');
  if (ebooks.length === 0 || audiobooks.length === 0) {
    return [
      {
        key: 'all',
        title: t('books.series.books'),
        icon: msMenuBook,
        books,
        readCount: null,
        test: 'bookorbit-series-books',
      },
    ];
  }
  const readCount = (list: BookorbitLibraryBook[]): string | null =>
    partial.value
      ? null
      : t('books.bookorbit.series.read_count', {
          read: list.filter((book) => book.readStatus === 'read').length,
          total: list.length,
        });
  return [
    {
      key: 'ebook',
      title: t('books.bookorbit.series.ebooks'),
      icon: msMenuBook,
      books: ebooks,
      readCount: readCount(ebooks),
      test: 'bookorbit-series-ebooks',
    },
    {
      key: 'audiobook',
      title: t('books.bookorbit.series.audiobooks'),
      icon: msHeadphones,
      books: audiobooks,
      readCount: readCount(audiobooks),
      test: 'bookorbit-series-audiobooks',
    },
  ];
});

function goBack(): void {
  const list = router.resolve({ name: 'bookorbit' });
  const back = (historyState(router) as { back?: unknown } | null)?.back;
  if (typeof back === 'string' && back.startsWith(list.path)) router.back();
  else void router.push(list);
}
</script>

<template>
  <div class="detail-page" data-test="bookorbit-series-detail">
    <ServiceDownBanner service="bookorbit" />
    <DetailLayout
      :title="title"
      :poster="poster"
      title-test="bookorbit-series-title"
      back-test="bookorbit-series-back"
      tone="book"
      service="bookorbit"
      @back="goBack"
    >
      <template v-if="series" #status>
        <DetailState
          :color="complete ? 'success' : 'info'"
          :icon="complete ? msCheckCircle : msBookmark"
          :title="
            t('books.bookorbit.series.read_count', { read: series.readCount, total: series.total })
          "
        />
      </template>
      <template v-if="series" #meta>
        <MetaLine :muted="false" class="detail-meta detail-soft" data-test="bookorbit-series-meta">
          <span class="num">{{ t('books.library.books_count', { count: series.total }) }}</span>
          <span v-if="series.authors.length > 0">{{ series.authors.join(', ') }}</span>
        </MetaLine>
      </template>

      <EmptyState
        v-if="notFound"
        :icon="msError"
        :title="t('books.bookorbit.errors.series_not_found')"
      />
      <EmptyState
        v-else-if="detail.isError.value && !series"
        :icon="msError"
        :title="t('error.generic.message')"
      >
        <v-btn variant="tonal" @click="detail.refetch()">{{ t('common.action.retry') }}</v-btn>
      </EmptyState>
      <div v-else-if="!series" class="d-flex justify-center pa-8">
        <v-progress-circular indeterminate color="primary" />
      </div>
      <div v-else class="detail-page__cards">
        <DetailCard
          v-for="(section, index) in sections"
          :key="section.key"
          :title="section.title"
          :icon="section.icon"
          class="detail-page__wide"
          :data-test="section.test"
        >
          <template v-if="section.readCount" #actions>
            <span
              class="num text-body-small text-muted"
              data-test="bookorbit-series-section-read"
              >{{ section.readCount }}</span
            >
          </template>
          <BookorbitBookList :books="section.books" show-index />
          <p
            v-if="partial && index === sections.length - 1"
            class="text-body-small text-muted mt-2"
          >
            {{ t('books.bookorbit.partial', { shown: series.books.length, total: series.total }) }}
          </p>
        </DetailCard>
      </div>
    </DetailLayout>
  </div>
</template>
