<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Écoutes en cours de « Mon Audiobookshelf » (#619), lues avec la clé
// personnelle du compte : les cinq écoutées le plus récemment, puis toutes
// (20 au plus) ; pour chacune la couverture carrée, l'auteur, l'avancement
// et la dernière écoute. Une ligne ouvre la fiche du livre quand le compte
// peut lire Audiobookshelf. Même carte que les livres en cours de BookOrbit.
import type { AudiobookshelfBook } from '@hubarr/shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import MediaListItem from '../../components/ds/MediaListItem.vue';
import ProgressRow from '../../components/ds/ProgressRow.vue';
import { msHeadphones } from '../../components/symbols';
import { relativeDate } from '../dashboard/dashboard-api';
import { myAudiobookshelfCover, useListeningInProgress } from './listening-stats';
import { NIGHTSTAND_PREVIEW, visibleBooks } from './reading-books';

defineProps<{ canOpen: boolean }>();
const emit = defineEmits<{ open: [id: string] }>();
const { t } = useI18n();
const query = useListeningInProgress();
const expanded = ref(false);
const books = computed(() => query.data.value?.books ?? []);
const shown = computed(() => visibleBooks(books.value, expanded.value));

function lastListened(book: AudiobookshelfBook): string | null {
  if (book.listenedAt === null) return null;
  const relative = relativeDate(book.listenedAt, new Date());
  return relative === null ? null : t(relative.key, { count: relative.count ?? 0 });
}
</script>

<template>
  <v-card variant="flat" border class="h-100" data-test="activity-listening-in-progress">
    <v-card-title class="d-flex align-center text-title-small">
      <span class="flex-grow-1">{{
        t('activity.reading.nightstand.title', { medium: 'listening' })
      }}</span>
      <span v-if="query.data.value" class="text-body-small text-muted num">{{ books.length }}</span>
    </v-card-title>
    <v-progress-linear v-if="query.isPending.value" indeterminate color="service" />
    <v-alert
      v-else-if="query.isError.value"
      type="error"
      variant="tonal"
      density="compact"
      class="ma-4"
      data-test="listening-in-progress-error"
      >{{ t('activity.listening.error') }}</v-alert
    >
    <p
      v-else-if="books.length === 0"
      class="text-center text-muted py-6 ma-0"
      data-test="listening-in-progress-empty"
    >
      {{ t('activity.reading.nightstand.empty') }}
    </p>
    <template v-else>
      <MediaListItem
        v-for="book in shown"
        :key="book.id"
        :title="book.title"
        :image="myAudiobookshelfCover(book)"
        square
        :passive="!canOpen"
        :data-book="book.id"
        data-test="listening-in-progress-book"
        @open="emit('open', book.id)"
      >
        <template v-if="!book.hasCover" #thumb>
          <div class="d-flex align-center justify-center fill-height">
            <v-icon :icon="msHeadphones" size="20" />
          </div>
        </template>
        <template v-if="book.author" #meta>
          <span>{{ book.author }}</span>
        </template>
        <ProgressRow :value="book.progress ?? 0" color="primary" class="mt-1">
          <span v-if="lastListened(book)">{{ lastListened(book) }}</span>
        </ProgressRow>
      </MediaListItem>
      <div v-if="books.length > NIGHTSTAND_PREVIEW" class="pa-3 pt-1">
        <v-btn
          variant="tonal"
          block
          data-test="listening-in-progress-toggle"
          @click="expanded = !expanded"
          >{{
            expanded
              ? t('activity.reading.nightstand.show_less')
              : t('activity.reading.nightstand.show_all', { count: books.length })
          }}</v-btn
        >
      </div>
    </template>
  </v-card>
</template>
