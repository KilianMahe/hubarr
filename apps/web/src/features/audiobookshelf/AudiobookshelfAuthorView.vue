<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Fiche d'un auteur Audiobookshelf (#618, `/livres/audiobookshelf/auteurs/:id`),
// composée comme celle d'un auteur BookOrbit (design/cinema/DESIGN.md §4 bis) :
// bandeau (portrait proxifié, sinon couverture d'un de ses livres, nombre de
// livres audio), présentation, puis ses livres audio, le plus récemment
// ajouté d'abord. Fil d'Ariane vers Audiobookshelf ; onglet Auteurs actif.
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { ApiError } from '../../app/api/client';
import { historyState } from '../../app/router/history-state';
import EmptyState from '../../components/EmptyState.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import DetailCard from '../../components/ds/DetailCard.vue';
import DetailLayout from '../../components/ds/DetailLayout.vue';
import MetaLine from '../../components/ds/MetaLine.vue';
import { msError, msHeadphones } from '../../components/symbols';
import AudiobookshelfBookList from './AudiobookshelfBookList.vue';
import {
  audiobookshelfAuthorImage,
  audiobookshelfCover,
  useAudiobookshelfAuthor,
} from './audiobookshelf-api';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const id = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''));
const detail = useAudiobookshelfAuthor(id);
const author = computed(() => detail.data.value);
const notFound = computed(
  () => detail.error.value instanceof ApiError && detail.error.value.status === 404,
);

const title = computed(() => author.value?.name ?? '');
// Portrait de l'auteur, sinon la couverture d'un de ses livres.
const poster = computed(() => {
  if (author.value === undefined) return null;
  const portrait = audiobookshelfAuthorImage(author.value);
  if (portrait !== null) return portrait;
  const cover = author.value.books.find((book) => book.hasCover);
  return cover ? audiobookshelfCover(cover) : null;
});

function goBack(): void {
  const list = router.resolve({ name: 'audiobookshelf' });
  const back = (historyState(router) as { back?: unknown } | null)?.back;
  if (typeof back === 'string' && back.startsWith(list.path)) router.back();
  else void router.push({ name: 'audiobookshelf-authors' });
}
</script>

<template>
  <div class="detail-page" data-test="audiobookshelf-author-detail">
    <ServiceDownBanner service="audiobookshelf" />
    <DetailLayout
      :title="title"
      :poster="poster"
      square
      title-test="audiobookshelf-author-title"
      back-test="audiobookshelf-author-back"
      tone="book"
      service="audiobookshelf"
      @back="goBack"
    >
      <template v-if="author" #meta>
        <MetaLine
          :muted="false"
          class="detail-meta detail-soft"
          data-test="audiobookshelf-author-meta"
        >
          <span class="num">{{
            t('books.audiobookshelf.books_count', { count: author.total })
          }}</span>
        </MetaLine>
      </template>

      <EmptyState
        v-if="notFound"
        :icon="msError"
        :title="t('books.audiobookshelf.errors.author_not_found')"
      />
      <EmptyState
        v-else-if="detail.isError.value && !author"
        :icon="msError"
        :title="t('error.generic.message')"
      >
        <v-btn variant="tonal" @click="detail.refetch()">{{ t('common.action.retry') }}</v-btn>
      </EmptyState>
      <div v-else-if="!author" class="d-flex justify-center pa-8">
        <v-progress-circular indeterminate color="primary" />
      </div>
      <div v-else class="detail-page__cards">
        <DetailCard
          v-if="author.description"
          :title="t('books.bookorbit.author.about')"
          class="detail-page__wide"
        >
          <p class="text-body-medium detail-overview detail-overview--clamped abs-description">
            {{ author.description }}
          </p>
        </DetailCard>
        <DetailCard
          :title="t('books.bookorbit.author.books')"
          :icon="msHeadphones"
          class="detail-page__wide"
          data-test="audiobookshelf-author-books"
        >
          <AudiobookshelfBookList :books="author.books" />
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
