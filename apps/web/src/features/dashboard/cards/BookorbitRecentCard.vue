<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Livres récents (#507) : derniers livres ajoutés à BookOrbit, couverture
// proxifiée, auteurs et type (ebook, livre audio). Une vignette ouvre la fiche
// du livre BookOrbit de la famille Livres (#508), « Tout voir »
// l'onglet. Masqué sans livre.
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { msHeadphones, msMenuBook } from '../../../components/symbols';
import {
  bookorbitAuthors,
  bookorbitCover,
  useBookorbitRecent,
} from '../../bookorbit/bookorbit-api';
import { bookorbitBookRoute } from '../../bookorbit/library';
import PosterRow from './PosterRow.vue';
import PosterTile from './PosterTile.vue';

const { t } = useI18n();
const router = useRouter();
const query = useBookorbitRecent();
</script>

<template>
  <PosterRow
    v-if="query.isPending.value || (query.data.value?.books.length ?? 0) > 0"
    :title="t('dashboard.bookorbit.recent_title')"
    :to="{ name: 'bookorbit' }"
    :link-label="t('common.action.view_all')"
    :loading="query.isPending.value"
    data-test="card-bookorbit-recent"
  >
    <PosterTile
      v-for="book in query.data.value?.books ?? []"
      :key="book.id"
      :title="book.title"
      :subtitle="bookorbitAuthors(book) ?? t('dashboard.bookorbit.unknown_author')"
      :detail="t(`dashboard.bookorbit.kind.${book.kind}`)"
      :poster="bookorbitCover(book)"
      :tv="false"
      :icon="book.kind === 'audiobook' ? msHeadphones : msMenuBook"
      data-test="bookorbit-recent-item"
      @open="router.push(bookorbitBookRoute(book.id))"
    />
  </PosterRow>
</template>
