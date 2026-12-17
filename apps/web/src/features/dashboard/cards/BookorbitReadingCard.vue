<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Lecture en cours (#507) : livres et livres audio commencés sur BookOrbit
// (compte propriétaire de la clé), le plus récemment lu d'abord, avec la barre
// d'avancement. Une vignette ouvre la fiche du livre BookOrbit (#508), « Tout
// voir » l'onglet Lecture de BookOrbit. Masqué quand rien n'est en cours.
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { msHeadphones, msMenuBook } from '../../../components/symbols';
import {
  bookorbitAuthors,
  bookorbitCover,
  useBookorbitReading,
} from '../../bookorbit/bookorbit-api';
import { bookorbitBookRoute } from '../../bookorbit/library';
import PosterRow from './PosterRow.vue';
import PosterTile from './PosterTile.vue';

const { t } = useI18n();
const router = useRouter();
const query = useBookorbitReading();
</script>

<template>
  <PosterRow
    v-if="query.isPending.value || (query.data.value?.books.length ?? 0) > 0"
    :title="t('dashboard.bookorbit.reading_title')"
    :to="{ name: 'bookorbit-reading' }"
    :link-label="t('common.action.view_all')"
    :loading="query.isPending.value"
    data-test="card-bookorbit-reading"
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
      :progress="book.progress"
      data-test="bookorbit-reading-item"
      @open="router.push(bookorbitBookRoute(book.id))"
    />
  </PosterRow>
</template>
