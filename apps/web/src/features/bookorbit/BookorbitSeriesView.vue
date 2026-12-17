<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Fiche d'une série BookOrbit (#508, `/livres/bookorbit/series/:id`), composée
// comme celle d'une série Chaptarr (design/cinema/DESIGN.md §4 bis) :
// bandeau (couverture du premier livre, livres lus sur le total, auteurs),
// puis livres de la série dans son ordre. Fil d'Ariane vers BookOrbit ; onglet Séries actif.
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
import { msBookmark, msCheckCircle, msError, msMenuBook } from '../../components/symbols';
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
          :title="t('books.series.books')"
          :icon="msMenuBook"
          class="detail-page__wide"
          data-test="bookorbit-series-books"
        >
          <BookorbitBookList :books="series.books" show-index />
          <p v-if="series.total > series.books.length" class="text-body-small text-muted mt-2">
            {{ t('books.bookorbit.partial', { shown: series.books.length, total: series.total }) }}
          </p>
        </DetailCard>
      </div>
    </DetailLayout>
  </div>
</template>
