<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Suite des séries de « Mon BookOrbit » (#579) : tome suivant de chaque série
// commencée (rayon `up-next-in-series` de BookOrbit, clé personnelle), en
// rangée de couvertures ; une couverture ouvre la fiche du livre quand le
// compte peut lire BookOrbit. Masquée sans livre ; erreur signalée.
import { useI18n } from 'vue-i18n';
import { msHeadphones, msMenuBook } from '../../components/symbols';
import PosterRow from '../dashboard/cards/PosterRow.vue';
import PosterTile from '../dashboard/cards/PosterTile.vue';
import { myBookorbitCover, useUpNext } from './reading-books';

defineProps<{ canOpen: boolean }>();
const emit = defineEmits<{ open: [id: number] }>();
const { t } = useI18n();
const query = useUpNext();
</script>

<template>
  <PosterRow
    v-if="query.isPending.value || query.isError.value || (query.data.value?.books.length ?? 0) > 0"
    :title="t('activity.reading.up_next.title')"
    :loading="query.isPending.value"
    :empty="query.isError.value ? t('activity.reading.error') : null"
    empty-test="reading-up-next-error"
    data-test="activity-reading-up-next"
  >
    <PosterTile
      v-for="book in query.data.value?.books ?? []"
      :key="book.id"
      :title="book.title"
      :subtitle="
        book.seriesIndex === null
          ? (book.seriesName ?? '')
          : t('activity.reading.up_next.volume', {
              series: book.seriesName ?? '',
              index: book.seriesIndex,
            })
      "
      :detail="book.authors.join(', ')"
      :poster="myBookorbitCover(book.id, book.hasCover, book.coverVersion)"
      :tv="false"
      :icon="book.kind === 'audiobook' ? msHeadphones : msMenuBook"
      :passive="!canOpen"
      data-test="reading-up-next-book"
      @open="emit('open', book.id)"
    />
  </PosterRow>
</template>
