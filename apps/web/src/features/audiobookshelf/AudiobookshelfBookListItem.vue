<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Ligne d'un livre audio de l'onglet Livres d'Audiobookshelf (vue étendue,
// #618), sur `MediaListItem` comme celle de BookOrbit : couverture, titre,
// auteurs · narrateurs · série · durée, état d'écoute et avancement. Lecture
// seule : un clic ouvre la fiche.
import type { AudiobookshelfLibraryBook } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import MediaListItem from '../../components/ds/MediaListItem.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import { formatBookDuration } from '../books/books';
import { audiobookshelfCover } from './audiobookshelf-api';
import { listenStatusChip } from './library';

const props = defineProps<{ book: AudiobookshelfLibraryBook }>();
const emit = defineEmits<{ open: [] }>();
const { t } = useI18n();

const chip = computed(() => listenStatusChip(props.book.status));
const duration = computed(() => formatBookDuration(Math.round(props.book.durationSeconds / 60)));
</script>

<template>
  <MediaListItem
    :title="book.title"
    :image="audiobookshelfCover(book)"
    square
    data-test="audiobookshelf-book-row"
    @open="emit('open')"
  >
    <template #meta>
      <span v-if="book.author">{{ book.author }}</span>
      <span v-if="book.narrator">{{ t('books.book.narrator', { name: book.narrator }) }}</span>
      <span v-if="book.series">{{ book.series }}</span>
      <span v-if="duration" class="num">{{ duration }}</span>
    </template>
    <template #chips>
      <StatusChip
        v-if="chip"
        :label="t(`books.audiobookshelf.status.${chip.status}`)"
        :color="chip.color"
      />
      <span v-if="book.status === 'in_progress' && book.progress !== null" class="num text-muted">{{
        `${String(Math.round(book.progress))} %`
      }}</span>
    </template>
  </MediaListItem>
</template>
