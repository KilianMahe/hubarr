<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglet « Collections » de Découvrir (plan des écarts D1) : collections TMDB
// des films de vos bibliothèques (les plus fournies d'abord) et des films
// tendance, avec le nombre de films possédés. Une collection s'ouvre sur ses
// films, leur état en bibliothèque et l'ajout rapide. La recherche d'une
// collection reste dans l'Explorateur.
import type { DiscoverCollection, TmdbCard } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import EmptyState from '../../components/EmptyState.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import { msMovie } from '../../components/symbols';
import PosterTile from '../dashboard/cards/PosterTile.vue';
import CollectionSheet from './CollectionSheet.vue';
import DiscoverHeader from './DiscoverHeader.vue';
import MediaRow from './MediaRow.vue';
import TmdbDetailDialog from './TmdbDetailDialog.vue';
import { discoverApi } from './discover-api';
import { useRouteDetail } from './useRouteDetail';

const { t } = useI18n();
const detail = useRouteDetail();
const openCard = (card: TmdbCard) => {
  detail.value = { type: card.type, id: card.id };
};
const collections = useQuery({
  queryKey: ['discover', 'collections'],
  queryFn: ({ signal }) => discoverApi.collections(signal),
  staleTime: 600_000,
  retry: false,
});
const collectionId = ref<number | null>(null);
const rows = computed(() => {
  const data = collections.data.value;
  if (!data) return [];
  return [
    { key: 'owned', title: t('decouverte.collections.owned'), items: data.owned },
    { key: 'trending', title: t('decouverte.collections.trending'), items: data.trending },
  ].filter((row) => row.items.length > 0);
});
const progress = (item: DiscoverCollection) =>
  t('decouverte.collections.progress', { owned: item.owned, total: item.total });
</script>

<template>
  <v-container fluid class="py-4" data-test="collections-view">
    <DiscoverHeader
      :title="t('decouverte.collections.title')"
      :subtitle="t('decouverte.collections.subtitle')"
    />
    <ServiceDownBanner service="tmdb" />
    <v-progress-linear v-if="collections.isPending.value" indeterminate color="primary" />
    <v-alert
      v-else-if="collections.isError.value"
      type="error"
      variant="tonal"
      density="compact"
      data-test="collections-error"
      >{{ t('decouverte.collections.error') }}</v-alert
    >
    <EmptyState
      v-else-if="rows.length === 0"
      :icon="msMovie"
      :title="t('decouverte.collections.empty')"
    />
    <MediaRow
      v-for="row in rows"
      :key="row.key"
      :title="row.title"
      :data-test="`collections-${row.key}`"
    >
      <PosterTile
        v-for="item in row.items"
        :key="item.id"
        :title="item.name"
        :subtitle="progress(item)"
        :poster="item.poster"
        :tv="false"
        data-test="collection-tile"
        @open="collectionId = item.id"
      />
    </MediaRow>
    <TmdbDetailDialog v-model="detail" />
    <CollectionSheet v-model="collectionId" @open="openCard" />
  </v-container>
</template>
