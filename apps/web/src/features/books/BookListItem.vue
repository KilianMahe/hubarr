<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Ligne d'un livre de Chaptarr (vue étendue de la page Livres, #558), sur
// `MediaListItem` comme celle d'un film : couverture, titre, auteur · année ·
// taille, puces d'état et de type de média ; le marque-page bascule le suivi.
import type { Book } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { pageReadOnly } from '../../app/access';
import { useFormat } from '../../app/format';
import MediaListItem from '../../components/ds/MediaListItem.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import { msBookmark, msBookmarkFill } from '../../components/symbols';
import { bookImageUrl } from './books-api';
import { BOOK_STATE_COLORS, bookState, yearOf } from './books';
import MediaTypeChip from './MediaTypeChip.vue';

const props = defineProps<{ book: Book; now: number }>();
const emit = defineEmits<{ open: []; monitor: [] }>();
const { t } = useI18n();
const format = useFormat();

const state = computed(() => bookState(props.book, props.now));
const year = computed(() => yearOf(props.book.releaseDate));
const monitorLabel = computed(() =>
  t(props.book.monitored ? 'books.actions.unmonitor' : 'books.actions.monitor'),
);
</script>

<template>
  <MediaListItem
    :title="book.title"
    :image="bookImageUrl('book', book.id, book.cover, 250)"
    data-test="book-row"
    @open="emit('open')"
  >
    <template #meta>
      <span v-if="book.authorName">{{ book.authorName }}</span>
      <span v-if="year" class="num">{{ year }}</span>
      <span v-if="book.sizeOnDisk > 0" class="num">{{ format.bytes(book.sizeOnDisk) }}</span>
    </template>
    <template #chips>
      <StatusChip :label="t(`books.state.${state}`)" :color="BOOK_STATE_COLORS[state]" />
      <MediaTypeChip :media-type="book.mediaType" />
    </template>
    <template #append>
      <v-btn
        :icon="book.monitored ? msBookmarkFill : msBookmark"
        :color="book.monitored ? 'service-text' : 'muted'"
        variant="text"
        size="small"
        :disabled="pageReadOnly"
        :aria-pressed="book.monitored"
        :aria-label="monitorLabel"
        :title="monitorLabel"
        data-test="book-row-monitor"
        @click="emit('monitor')"
      />
    </template>
  </MediaListItem>
</template>
