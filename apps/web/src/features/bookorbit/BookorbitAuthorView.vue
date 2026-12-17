<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Fiche d'un auteur BookOrbit (#508, `/livres/bookorbit/auteurs/:id`), composée
// comme celle d'un auteur Chaptarr (design/cinema/DESIGN.md §4 bis) :
// bandeau (portrait, sinon couverture d'un de ses livres, nombre de livres),
// présentation, puis ses livres, le plus récemment ajouté d'abord. Fil
// d'Ariane vers BookOrbit ; onglet Auteurs actif.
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
import { msError, msMenuBook } from '../../components/symbols';
import BookorbitBookList from './BookorbitBookList.vue';
import { bookorbitAuthorImage, bookorbitCover, useBookorbitAuthor } from './bookorbit-api';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const id = computed(() => Number(route.params.id) || 0);
const detail = useBookorbitAuthor(id);
const author = computed(() => detail.data.value);
const notFound = computed(
  () => detail.error.value instanceof ApiError && detail.error.value.status === 404,
);

const title = computed(() => author.value?.name ?? '');
// Portrait de l'auteur, sinon la couverture d'un de ses livres.
const poster = computed(() => {
  if (author.value === undefined) return null;
  const portrait = bookorbitAuthorImage(author.value);
  if (portrait !== null) return portrait;
  const cover = author.value.books.find((book) => book.hasCover);
  return cover ? bookorbitCover(cover) : null;
});

function goBack(): void {
  const list = router.resolve({ name: 'bookorbit' });
  const back = (historyState(router) as { back?: unknown } | null)?.back;
  if (typeof back === 'string' && back.startsWith(list.path)) router.back();
  else void router.push(list);
}
</script>

<template>
  <div class="detail-page" data-test="bookorbit-author-detail">
    <ServiceDownBanner service="bookorbit" />
    <DetailLayout
      :title="title"
      :poster="poster"
      title-test="bookorbit-author-title"
      back-test="bookorbit-author-back"
      tone="book"
      service="bookorbit"
      @back="goBack"
    >
      <template v-if="author" #meta>
        <MetaLine :muted="false" class="detail-meta detail-soft" data-test="bookorbit-author-meta">
          <span class="num">{{ t('books.library.books_count', { count: author.total }) }}</span>
        </MetaLine>
      </template>

      <EmptyState
        v-if="notFound"
        :icon="msError"
        :title="t('books.bookorbit.errors.author_not_found')"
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
          <p
            class="text-body-medium detail-overview detail-overview--clamped bookorbit-description"
          >
            {{ author.description }}
          </p>
        </DetailCard>
        <DetailCard
          :title="t('books.bookorbit.author.books')"
          :icon="msMenuBook"
          class="detail-page__wide"
          data-test="bookorbit-author-books"
        >
          <BookorbitBookList :books="author.books" />
          <p v-if="author.total > author.books.length" class="text-body-small text-muted mt-2">
            {{ t('books.bookorbit.partial', { shown: author.books.length, total: author.total }) }}
          </p>
        </DetailCard>
      </div>
    </DetailLayout>
  </div>
</template>

<style scoped>
.bookorbit-description {
  white-space: pre-line;
}
</style>
