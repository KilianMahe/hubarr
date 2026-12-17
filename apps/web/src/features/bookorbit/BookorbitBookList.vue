<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Livres d'une série ou d'un auteur BookOrbit (#508), en liste dans une carte
// comme la fiche d'une série Chaptarr : couverture, titre (lien vers la
// fiche), tome (`showIndex`), année, type, état de lecture, avancement. La
// ligne entière ouvre le livre.
import type { BookorbitLibraryBook } from '@hubarr/shared';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import EmptyState from '../../components/EmptyState.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import { msHeadphones, msMenuBook } from '../../components/symbols';
import MediaTypeChip from '../books/MediaTypeChip.vue';
import { bookorbitCover } from './bookorbit-api';
import { bookorbitBookRoute, readStatusChip } from './library';

defineProps<{
  books: readonly BookorbitLibraryBook[];
  /** Numéro dans la série en tête de ligne. */
  showIndex?: boolean;
}>();
const { t } = useI18n();
const router = useRouter();
</script>

<template>
  <EmptyState v-if="books.length === 0" inline :title="t('books.bookorbit.no_books')" />
  <ul v-else class="hb-list-card hb-list-card--flush">
    <li
      v-for="book in books"
      :key="book.id"
      class="hb-list-card__row hb-list-card__row--clickable"
      data-test="bookorbit-book-row"
      @click="router.push(bookorbitBookRoute(book.id))"
    >
      <span class="hb-list-card__thumb hb-list-card__thumb--cover" aria-hidden="true">
        <v-img v-if="book.hasCover" :src="bookorbitCover(book) ?? ''" cover />
        <v-icon v-else :icon="book.kind === 'audiobook' ? msHeadphones : msMenuBook" size="22" />
      </span>
      <div class="hb-list-card__main">
        <div class="hb-list-card__title">
          <RouterLink :to="bookorbitBookRoute(book.id)" class="hb-list-card__link" @click.stop>{{
            book.title
          }}</RouterLink>
        </div>
        <div class="hb-list-card__line hb-list-card__line--wrap mt-1">
          <span
            v-if="showIndex && book.seriesIndex !== null"
            class="num"
            data-test="bookorbit-book-index"
            >{{ t('books.series.position', { position: book.seriesIndex }) }}</span
          >
          <span v-if="book.publishedYear !== null" class="num">{{ book.publishedYear }}</span>
          <MediaTypeChip :media-type="book.kind" />
          <StatusChip
            v-if="readStatusChip(book.readStatus)"
            :label="t(`books.bookorbit.status.${book.readStatus}`)"
            :color="readStatusChip(book.readStatus)?.color"
          />
          <span v-if="book.progress !== null && book.progress > 0" class="num">{{
            `${String(Math.round(book.progress))} %`
          }}</span>
        </div>
      </div>
    </li>
  </ul>
</template>
