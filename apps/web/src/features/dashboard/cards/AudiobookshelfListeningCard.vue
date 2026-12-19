<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Écoute en cours (#617) : livres audio commencés sur Audiobookshelf
// (utilisateur de la clé), le plus récemment écouté d'abord, avec la barre
// d'avancement. Une vignette ouvre la fiche du livre dans Hubarr (#618).
// Masqué quand rien n'est en cours.
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { msHeadphones } from '../../../components/symbols';
import {
  audiobookshelfCover,
  useAudiobookshelfListening,
} from '../../audiobookshelf/audiobookshelf-api';
import { audiobookshelfBookRoute } from '../../audiobookshelf/library';
import PosterRow from './PosterRow.vue';
import PosterTile from './PosterTile.vue';

const { t } = useI18n();
const router = useRouter();
const query = useAudiobookshelfListening();
</script>

<template>
  <PosterRow
    v-if="query.isPending.value || (query.data.value?.books.length ?? 0) > 0"
    :title="t('dashboard.audiobookshelf.listening_title')"
    :loading="query.isPending.value"
    data-test="card-audiobookshelf-listening"
  >
    <PosterTile
      v-for="book in query.data.value?.books ?? []"
      :key="book.id"
      :title="book.title"
      :subtitle="book.author ?? t('dashboard.audiobookshelf.unknown_author')"
      :poster="audiobookshelfCover(book)"
      :tv="false"
      :icon="msHeadphones"
      :progress="book.progress"
      data-test="audiobookshelf-listening-item"
      @open="router.push(audiobookshelfBookRoute(book.id))"
    />
  </PosterRow>
</template>
