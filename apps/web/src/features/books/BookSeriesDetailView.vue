<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Fiche d'une série Chaptarr (#500, `/livres/series/:id`) : bandeau
// (couverture du premier livre, livres présents, type de média, titres connus
// de la série), présentation, puis livres de la série présents dans la
// bibliothèque, dans l'ordre de la série : position, couverture, titre,
// auteur, année, état. Un livre ouvre sa fiche. Composition de la fiche
// auteur (design/cinema/DESIGN.md §4 bis), fil d'Ariane vers l'onglet Séries.
import type { BookSeriesEntry } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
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
import StatusChip from '../../components/ds/StatusChip.vue';
import { msCheckCircle, msError, msMenuBook } from '../../components/symbols';
import { bookImageUrl, booksApi, booksKeys } from './books-api';
import { BOOK_STATE_COLORS, bookState, seriesStatus, yearOf } from './books';
import MediaTypeChip from './MediaTypeChip.vue';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const id = computed(() => Number(route.params.id) || 0);
const now = Date.now();

const detail = useQuery({
  queryKey: computed(() => booksKeys.series(id.value)),
  queryFn: ({ signal }) => booksApi.series(id.value, signal),
  enabled: computed(() => id.value > 0),
  retry: false,
});
const series = computed(() => detail.data.value?.series);
const entries = computed(() => detail.data.value?.books ?? []);
const notFound = computed(
  () => detail.error.value instanceof ApiError && detail.error.value.status === 404,
);

const title = computed(() => series.value?.title ?? '');
const poster = computed(() => {
  const cover = series.value?.cover;
  return cover ? bookImageUrl('book', cover.bookId, cover.file, 500) : null;
});
const status = computed(() => (series.value ? seriesStatus(series.value) : null));
const meta = computed(() => {
  const current = series.value;
  if (!current) return [];
  return [
    t('books.library.books_count', { count: current.bookCount }),
    current.workCount > 0 ? t('books.series.works_count', { count: current.workCount }) : null,
  ].filter((part): part is string => part !== null);
});
const parent = computed(() => ({
  label: t('books.nav.series'),
  to: { name: 'chaptarr-series' },
}));

function goBack(): void {
  const list = router.resolve({ name: 'chaptarr-series' });
  const back = (historyState(router) as { back?: unknown } | null)?.back;
  if (typeof back === 'string' && back.startsWith(list.path)) router.back();
  else void router.push(list);
}

function bookTo(entry: BookSeriesEntry) {
  return { name: 'chaptarr-book', params: { id: String(entry.book.id) } };
}
</script>

<template>
  <div class="detail-page" data-test="series-detail">
    <ServiceDownBanner service="chaptarr" />
    <DetailLayout
      :title="title"
      :poster="poster"
      :parent="parent"
      title-test="series-title"
      back-test="series-back"
      tone="book"
      service="chaptarr"
      @back="goBack"
    >
      <template v-if="series && status" #status>
        <DetailState
          :color="status.color"
          :icon="status.complete ? msCheckCircle : msError"
          :title="
            t('books.series.files_count', { files: series.bookFileCount, total: series.bookCount })
          "
          :subtitle="t(status.labelKey)"
        />
      </template>
      <template v-if="series" #meta>
        <MetaLine :muted="false" class="detail-meta detail-soft" data-test="series-meta">
          <span v-for="part in meta" :key="part" class="num">{{ part }}</span>
        </MetaLine>
        <div v-if="series.mediaType" class="d-flex flex-wrap ga-2 mb-2">
          <MediaTypeChip :media-type="series.mediaType" />
        </div>
      </template>

      <EmptyState v-if="notFound" :icon="msError" :title="t('books.errors.series_not_found')" />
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
          v-if="series.description"
          :title="t('books.series.about')"
          class="detail-page__wide"
        >
          <p class="text-body-medium detail-overview detail-overview--clamped">
            {{ series.description }}
          </p>
        </DetailCard>
        <DetailCard
          :title="t('books.series.books')"
          :icon="msMenuBook"
          class="detail-page__wide"
          data-test="series-books"
        >
          <EmptyState v-if="entries.length === 0" inline :title="t('books.series.no_books')" />
          <!-- Une ligne par livre (liste en carte, comme la fiche auteur) :
               position, couverture, titre, auteur, année, état ; la ligne
               ouvre le livre. -->
          <ul v-else class="hb-list-card hb-list-card--flush">
            <li
              v-for="entry in entries"
              :key="entry.book.id"
              class="hb-list-card__row hb-list-card__row--clickable"
              data-test="series-book-row"
              @click="router.push(bookTo(entry))"
            >
              <span class="hb-list-card__thumb hb-list-card__thumb--cover" aria-hidden="true">
                <v-img
                  v-if="entry.book.cover"
                  :src="bookImageUrl('book', entry.book.id, entry.book.cover, 250) ?? ''"
                  cover
                />
                <v-icon v-else :icon="msMenuBook" size="22" />
              </span>
              <div class="hb-list-card__main">
                <div class="hb-list-card__title">
                  <RouterLink :to="bookTo(entry)" class="hb-list-card__link" @click.stop>{{
                    entry.book.title
                  }}</RouterLink>
                </div>
                <div class="hb-list-card__line hb-list-card__line--wrap mt-1">
                  <span v-if="entry.position" class="num" data-test="series-book-position">{{
                    t('books.series.position', { position: entry.position })
                  }}</span>
                  <span v-if="entry.book.authorName">{{ entry.book.authorName }}</span>
                  <span v-if="yearOf(entry.book.releaseDate)" class="num">{{
                    yearOf(entry.book.releaseDate)
                  }}</span>
                  <StatusChip
                    :label="t(`books.state.${bookState(entry.book, now)}`)"
                    :color="BOOK_STATE_COLORS[bookState(entry.book, now)]"
                  />
                </div>
              </div>
            </li>
          </ul>
        </DetailCard>
      </div>
    </DetailLayout>
  </div>
</template>
