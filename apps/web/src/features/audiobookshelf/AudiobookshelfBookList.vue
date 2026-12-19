<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Livres audio d'une série ou d'un auteur Audiobookshelf (#618), en liste dans
// une carte comme ceux de BookOrbit : couverture, titre (lien vers la fiche),
// tome (`showIndex`), année, durée, état d'écoute, avancement. La ligne
// entière ouvre le livre.
import type { AudiobookshelfLibraryBook } from '@hubarr/shared';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import EmptyState from '../../components/EmptyState.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import { msHeadphones } from '../../components/symbols';
import { formatBookDuration } from '../books/books';
import { audiobookshelfCover } from './audiobookshelf-api';
import { audiobookshelfBookRoute, listenStatusChip } from './library';

defineProps<{
  books: readonly AudiobookshelfLibraryBook[];
  /** Numéro dans la série en tête de ligne. */
  showIndex?: boolean;
}>();
const { t } = useI18n();
const router = useRouter();
const duration = (book: AudiobookshelfLibraryBook) =>
  formatBookDuration(Math.round(book.durationSeconds / 60));
</script>

<template>
  <EmptyState v-if="books.length === 0" inline :title="t('books.audiobookshelf.no_books')" />
  <ul v-else class="hb-list-card hb-list-card--flush">
    <li
      v-for="book in books"
      :key="book.id"
      class="hb-list-card__row hb-list-card__row--clickable"
      data-test="audiobookshelf-book-row"
      @click="router.push(audiobookshelfBookRoute(book.id))"
    >
      <span class="hb-list-card__thumb hb-list-card__thumb--cover" aria-hidden="true">
        <v-img v-if="book.hasCover" :src="audiobookshelfCover(book) ?? ''" cover />
        <v-icon v-else :icon="msHeadphones" size="22" />
      </span>
      <div class="hb-list-card__main">
        <div class="hb-list-card__title">
          <RouterLink
            :to="audiobookshelfBookRoute(book.id)"
            class="hb-list-card__link"
            @click.stop
            >{{ book.title }}</RouterLink
          >
        </div>
        <div class="hb-list-card__line hb-list-card__line--wrap mt-1">
          <span
            v-if="showIndex && book.sequence !== null"
            class="num"
            data-test="audiobookshelf-book-index"
            >{{ t('books.series.position', { position: book.sequence }) }}</span
          >
          <span v-if="book.publishedYear !== null" class="num">{{ book.publishedYear }}</span>
          <span v-if="duration(book)" class="num">{{ duration(book) }}</span>
          <StatusChip
            v-if="listenStatusChip(book.status)"
            :label="t(`books.audiobookshelf.status.${book.status}`)"
            :color="listenStatusChip(book.status)?.color"
          />
          <span v-if="book.status === 'in_progress' && book.progress !== null" class="num">{{
            `${String(Math.round(book.progress))} %`
          }}</span>
        </div>
      </div>
    </li>
  </ul>
</template>
