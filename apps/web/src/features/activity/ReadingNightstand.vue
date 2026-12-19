<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Livres en cours de « Mon BookOrbit » (#579) : les cinq lus le plus
// récemment, puis tous (25 au plus, BookOrbit) ; pour chacun la couverture,
// les auteurs et la série, lecture ou écoute, « Délaissé » après 14 jours sans
// lecture, l'avancement, le temps restant estimé et la dernière lecture. Une
// ligne ouvre la fiche du livre quand le compte peut lire BookOrbit.
import type { BookorbitNightstandBook } from '@hubarr/shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import MediaListItem from '../../components/ds/MediaListItem.vue';
import ProgressRow from '../../components/ds/ProgressRow.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import { msHeadphones, msMenuBook } from '../../components/symbols';
import MediaTypeChip from '../books/MediaTypeChip.vue';
import { relativeDate } from '../dashboard/dashboard-api';
import { durationLabel } from './activity-api';
import { NIGHTSTAND_PREVIEW, myBookorbitCover, useNightstand, visibleBooks } from './reading-books';

defineProps<{ canOpen: boolean }>();
const emit = defineEmits<{ open: [id: number] }>();
const { t } = useI18n();
const query = useNightstand();
const expanded = ref(false);
const books = computed(() => query.data.value?.books ?? []);
const shown = computed(() => visibleBooks(books.value, expanded.value));
const hidden = computed(() => (query.data.value?.total ?? 0) - books.value.length);

function lastRead(book: BookorbitNightstandBook): string | null {
  const relative = relativeDate(book.lastReadAt, new Date());
  return relative === null ? null : t(relative.key, { count: relative.count ?? 0 });
}
</script>

<template>
  <v-card variant="flat" border class="h-100" data-test="activity-reading-nightstand">
    <v-card-title class="d-flex align-center text-title-small">
      <span class="flex-grow-1">{{
        t('activity.reading.nightstand.title', { medium: 'reading' })
      }}</span>
      <span v-if="query.data.value" class="text-body-small text-muted num">{{
        query.data.value.total
      }}</span>
    </v-card-title>
    <v-progress-linear v-if="query.isPending.value" indeterminate color="service" />
    <v-alert
      v-else-if="query.isError.value"
      type="error"
      variant="tonal"
      density="compact"
      class="ma-4"
      data-test="reading-nightstand-error"
      >{{ t('activity.reading.error') }}</v-alert
    >
    <p
      v-else-if="books.length === 0"
      class="text-center text-muted py-6 ma-0"
      data-test="reading-nightstand-empty"
    >
      {{ t('activity.reading.nightstand.empty') }}
    </p>
    <template v-else>
      <MediaListItem
        v-for="book in shown"
        :key="book.id"
        :title="book.title"
        :image="myBookorbitCover(book.id, book.hasCover, book.coverVersion)"
        :square="book.medium === 'listening'"
        :passive="!canOpen"
        :data-book="book.id"
        data-test="reading-nightstand-book"
        @open="emit('open', book.id)"
      >
        <template v-if="!book.hasCover" #thumb>
          <div class="d-flex align-center justify-center fill-height">
            <v-icon :icon="book.medium === 'listening' ? msHeadphones : msMenuBook" size="20" />
          </div>
        </template>
        <template #meta>
          <span v-if="book.authors.length > 0">{{ book.authors.join(', ') }}</span>
          <span v-if="book.seriesName">{{ book.seriesName }}</span>
        </template>
        <template #chips>
          <MediaTypeChip :media-type="book.medium === 'listening' ? 'audiobook' : 'ebook'" />
          <StatusChip
            v-if="book.stalled"
            :label="t('activity.reading.nightstand.stalled')"
            color="warning"
            data-test="reading-nightstand-stalled"
          />
        </template>
        <ProgressRow :value="book.progress" color="primary" class="mt-1">
          <span v-if="book.timeLeftSeconds !== null">{{
            t('activity.reading.nightstand.time_left', {
              duration: durationLabel(book.timeLeftSeconds),
            })
          }}</span>
          <span v-if="lastRead(book)">{{ lastRead(book) }}</span>
        </ProgressRow>
      </MediaListItem>
      <div v-if="books.length > NIGHTSTAND_PREVIEW || hidden > 0" class="pa-3 pt-1">
        <v-btn
          v-if="books.length > NIGHTSTAND_PREVIEW"
          variant="tonal"
          block
          data-test="reading-nightstand-toggle"
          @click="expanded = !expanded"
          >{{
            expanded
              ? t('activity.reading.nightstand.show_less')
              : t('activity.reading.nightstand.show_all', { count: books.length })
          }}</v-btn
        >
        <p
          v-if="expanded && hidden > 0"
          class="text-body-small text-muted text-center mt-2 mb-0"
          data-test="reading-nightstand-hidden"
        >
          {{ t('activity.reading.nightstand.hidden', { count: hidden }) }}
        </p>
      </div>
    </template>
  </v-card>
</template>
