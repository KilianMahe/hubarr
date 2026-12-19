<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Livres audio récents (#617) : derniers livres audio ajoutés à Audiobookshelf
// (bibliothèques de l'utilisateur de la clé), couverture proxifiée et auteur.
// Une vignette ouvre la fiche du livre dans Hubarr (#618) : aucune URL
// Audiobookshelf n'est exposée au navigateur. Masqué sans livre.
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { msHeadphones } from '../../../components/symbols';
import {
  audiobookshelfCover,
  useAudiobookshelfRecent,
} from '../../audiobookshelf/audiobookshelf-api';
import { audiobookshelfBookRoute } from '../../audiobookshelf/library';
import PosterRow from './PosterRow.vue';
import PosterTile from './PosterTile.vue';

const { t } = useI18n();
const router = useRouter();
const query = useAudiobookshelfRecent();
</script>

<template>
  <PosterRow
    v-if="query.isPending.value || (query.data.value?.books.length ?? 0) > 0"
    :title="t('dashboard.audiobookshelf.recent_title')"
    :loading="query.isPending.value"
    data-test="card-audiobookshelf-recent"
  >
    <PosterTile
      v-for="book in query.data.value?.books ?? []"
      :key="book.id"
      :title="book.title"
      :subtitle="book.author ?? t('dashboard.audiobookshelf.unknown_author')"
      :poster="audiobookshelfCover(book)"
      :tv="false"
      :icon="msHeadphones"
      data-test="audiobookshelf-recent-item"
      @open="router.push(audiobookshelfBookRoute(book.id))"
    />
  </PosterRow>
</template>
