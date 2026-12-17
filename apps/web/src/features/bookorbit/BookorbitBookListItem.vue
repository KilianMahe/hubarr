<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Ligne d'un livre de l'onglet Livres de BookOrbit (vue étendue, #558), sur
// `MediaListItem` comme celle d'un livre de Chaptarr : couverture, titre,
// auteurs · année · série, puces de type et d'état de lecture, avancement.
// Lecture seule : un clic ouvre la fiche.
import type { BookorbitLibraryBook } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import MediaListItem from '../../components/ds/MediaListItem.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import MediaTypeChip from '../books/MediaTypeChip.vue';
import { bookorbitAuthors, bookorbitCover } from './bookorbit-api';
import { readStatusChip } from './library';

const props = defineProps<{ book: BookorbitLibraryBook }>();
const emit = defineEmits<{ open: [] }>();
const { t } = useI18n();

const chip = computed(() => readStatusChip(props.book.readStatus));
const series = computed(() => {
  const { seriesName, seriesIndex } = props.book;
  if (seriesName === null) return null;
  return seriesIndex === null ? seriesName : `${seriesName} #${seriesIndex}`;
});
</script>

<template>
  <MediaListItem
    :title="book.title"
    :image="bookorbitCover(book)"
    data-test="bookorbit-book-row"
    @open="emit('open')"
  >
    <template #meta>
      <span v-if="bookorbitAuthors(book)">{{ bookorbitAuthors(book) }}</span>
      <span v-if="book.publishedYear !== null" class="num">{{ book.publishedYear }}</span>
      <span v-if="series">{{ series }}</span>
    </template>
    <template #chips>
      <MediaTypeChip :media-type="book.kind" />
      <StatusChip
        v-if="chip"
        :label="t(`books.bookorbit.status.${chip.status}`)"
        :color="chip.color"
      />
      <span v-if="book.progress !== null && book.progress > 0" class="num text-muted">{{
        `${String(Math.round(book.progress))} %`
      }}</span>
    </template>
  </MediaListItem>
</template>
