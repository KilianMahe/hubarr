<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte d'un livre de l'onglet Livres de BookOrbit (#508), sur `PosterCard` comme celle de
// Chaptarr (`BookCard`) : couverture proxifiée par Hubarr, état de lecture en
// badge (en cours, lu, à lire…), type de livre en badge sur l'affiche, barre
// d'avancement, auteurs en sous-titre. Un clic ouvre la fiche du livre.
// Mur (`compact`, #558) : couverture seule, point d'état.
import type { BookorbitLibraryBook } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import PosterCard from '../../components/ds/PosterCard.vue';
import MediaTypeChip from '../books/MediaTypeChip.vue';
import { bookorbitAuthors, bookorbitCover } from './bookorbit-api';
import { readStatusChip } from './library';

const props = defineProps<{ book: BookorbitLibraryBook; compact?: boolean }>();
const emit = defineEmits<{ open: [] }>();
const { t } = useI18n();

const status = computed(() => {
  const chip = readStatusChip(props.book.readStatus);
  if (chip === null) return null;
  const label = t(`books.bookorbit.status.${chip.status}`);
  return { label, color: chip.color, title: label };
});
const subtitle = computed(
  () => bookorbitAuthors(props.book) ?? t('dashboard.bookorbit.unknown_author'),
);
</script>

<template>
  <PosterCard
    :title="book.title"
    :subtitle="subtitle"
    :image="bookorbitCover(book)"
    :status="status"
    :compact="compact"
    :progress="book.progress !== null && book.progress > 0 ? book.progress : null"
    data-test="bookorbit-book-card"
    @open="emit('open')"
  >
    <template #badges>
      <MediaTypeChip :media-type="book.kind" overlay />
    </template>
  </PosterCard>
</template>
