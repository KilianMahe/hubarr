<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Fiche d'une série Audiobookshelf (#618, `/livres/audiobookshelf/series/:id`),
// composée comme celle d'une série BookOrbit (design/cinema/DESIGN.md §4 bis) :
// bandeau (couverture du premier tome, livres terminés sur le total,
// auteurs), présentation, puis livres audio de la série dans l'ordre des
// tomes. Fil d'Ariane vers Audiobookshelf ; onglet Séries actif.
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
import { msCheckCircle, msError, msHeadphones } from '../../components/symbols';
import AudiobookshelfBookList from './AudiobookshelfBookList.vue';
import { audiobookshelfCover, useAudiobookshelfSeries } from './audiobookshelf-api';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const id = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''));
const detail = useAudiobookshelfSeries(id);
const series = computed(() => detail.data.value);
const notFound = computed(
  () => detail.error.value instanceof ApiError && detail.error.value.status === 404,
);

const title = computed(() => series.value?.name ?? '');
const poster = computed(() => {
  const cover = series.value?.books.find((book) => book.hasCover);
  return cover ? audiobookshelfCover(cover) : null;
});
const complete = computed(
  () =>
    series.value !== undefined &&
    series.value.total > 0 &&
    series.value.finishedCount >= series.value.total,
);

function goBack(): void {
  const list = router.resolve({ name: 'audiobookshelf' });
  const back = (historyState(router) as { back?: unknown } | null)?.back;
  if (typeof back === 'string' && back.startsWith(list.path)) router.back();
  else void router.push({ name: 'audiobookshelf-series' });
}
</script>

<template>
  <div class="detail-page" data-test="audiobookshelf-series-detail">
    <ServiceDownBanner service="audiobookshelf" />
    <DetailLayout
      :title="title"
      :poster="poster"
      square
      title-test="audiobookshelf-series-title"
      back-test="audiobookshelf-series-back"
      tone="book"
      service="audiobookshelf"
      @back="goBack"
    >
      <template v-if="series" #status>
        <DetailState
          :color="complete ? 'success' : 'info'"
          :icon="complete ? msCheckCircle : msHeadphones"
          :title="
            t('books.audiobookshelf.series.finished_count', {
              finished: series.finishedCount,
              total: series.total,
            })
          "
        />
      </template>
      <template v-if="series" #meta>
        <MetaLine
          :muted="false"
          class="detail-meta detail-soft"
          data-test="audiobookshelf-series-meta"
        >
          <span class="num">{{
            t('books.audiobookshelf.books_count', { count: series.total })
          }}</span>
          <span v-if="series.authors.length > 0">{{ series.authors.join(', ') }}</span>
        </MetaLine>
      </template>

      <EmptyState
        v-if="notFound"
        :icon="msError"
        :title="t('books.audiobookshelf.errors.series_not_found')"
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
          v-if="series.description"
          :title="t('books.series.about')"
          class="detail-page__wide"
        >
          <p class="text-body-medium detail-overview detail-overview--clamped abs-description">
            {{ series.description }}
          </p>
        </DetailCard>
        <DetailCard
          :title="t('books.series.books')"
          :icon="msHeadphones"
          class="detail-page__wide"
          data-test="audiobookshelf-series-books"
        >
          <AudiobookshelfBookList :books="series.books" show-index />
        </DetailCard>
      </div>
    </DetailLayout>
  </div>
</template>

<style scoped>
.abs-description {
  white-space: pre-line;
}
</style>
