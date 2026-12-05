<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte d'un livre (grille de la page Livres, lot 36), sur `PosterCard` :
// point d'état, auteur en sous-titre, type de média (livre ou livre audio)
// en badge sur l'affiche. Un clic ouvre la fiche ; le marque-page bascule le suivi.
import type { Book } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { pageReadOnly } from '../../app/access';
import PosterCard from '../../components/ds/PosterCard.vue';
import { msBookmark, msBookmarkFill } from '../../components/symbols';
import { bookImageUrl } from './books-api';
import { BOOK_STATE_COLORS, bookState } from './books';
import MediaTypeChip from './MediaTypeChip.vue';

const props = defineProps<{ book: Book; now: number }>();
const emit = defineEmits<{ open: []; monitor: [] }>();
const { t } = useI18n();

const state = computed(() => bookState(props.book, props.now));
const status = computed(() => ({
  label: t(`books.state.${state.value}`),
  color: BOOK_STATE_COLORS[state.value],
  title: t(`books.state.${state.value}`),
}));
const image = computed(() => bookImageUrl('book', props.book.id, props.book.cover, 250));
const monitorLabel = computed(() =>
  t(props.book.monitored ? 'books.actions.unmonitor' : 'books.actions.monitor'),
);
</script>

<template>
  <PosterCard
    :title="book.title"
    :subtitle="book.authorName ?? ''"
    :image="image"
    :status="status"
    data-test="book-card"
    @open="emit('open')"
  >
    <template v-if="book.mediaType" #badges>
      <MediaTypeChip :media-type="book.mediaType" class="book-card__media" />
    </template>
    <template #action>
      <component
        :is="pageReadOnly ? 'span' : 'button'"
        class="poster-monitor"
        :type="pageReadOnly ? undefined : 'button'"
        :aria-pressed="pageReadOnly ? undefined : book.monitored"
        :aria-label="monitorLabel"
        :title="monitorLabel"
        data-test="book-card-monitor"
        @click="!pageReadOnly && emit('monitor')"
      >
        <v-icon :icon="book.monitored ? msBookmarkFill : msBookmark" size="20" />
      </component>
    </template>
  </PosterCard>
</template>

<style scoped>
.book-card__media {
  background: rgb(var(--v-theme-surface));
}
</style>
