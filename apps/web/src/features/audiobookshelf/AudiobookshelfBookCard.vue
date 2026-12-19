<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte d'un livre audio de l'onglet Livres d'Audiobookshelf (#618), sur
// `PosterCard` comme celle de BookOrbit : couverture carrée proxifiée par
// Hubarr, état d'écoute en badge, barre d'avancement, auteurs en sous-titre.
// Un clic ouvre la fiche du livre. Mur (`compact`) : couverture seule.
import type { AudiobookshelfLibraryBook } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import PosterCard from '../../components/ds/PosterCard.vue';
import { audiobookshelfCover } from './audiobookshelf-api';
import { listenStatusChip } from './library';

const props = defineProps<{ book: AudiobookshelfLibraryBook; compact?: boolean }>();
const emit = defineEmits<{ open: [] }>();
const { t } = useI18n();

const status = computed(() => {
  const chip = listenStatusChip(props.book.status);
  if (chip === null) return null;
  const label = t(`books.audiobookshelf.status.${chip.status}`);
  return { label, color: chip.color, title: label };
});
</script>

<template>
  <PosterCard
    :title="book.title"
    :subtitle="book.author ?? t('dashboard.audiobookshelf.unknown_author')"
    :image="audiobookshelfCover(book)"
    :status="status"
    :compact="compact"
    square
    :progress="book.status === 'in_progress' ? book.progress : null"
    data-test="audiobookshelf-book-card"
    @open="emit('open')"
  />
</template>
