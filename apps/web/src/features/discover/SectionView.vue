<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// « Tout voir » d'une rangée de Découvrir (plan des écarts D1) : la section
// TMDB entière (`/decouverte/section/:section`), en grille, page par page
// (« Charger plus »), avec l'état en bibliothèque des titres.
import { discoverSectionSchema, type TmdbCard } from '@hubarr/shared';
import { useInfiniteQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import EmptyState from '../../components/EmptyState.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import { msExplore } from '../../components/symbols';
import DiscoverHeader from './DiscoverHeader.vue';
import MediaCard from './MediaCard.vue';
import TmdbDetailDialog from './TmdbDetailDialog.vue';
import { SECTION_TITLES, discoverApi } from './discover-api';
import { useRouteDetail } from './useRouteDetail';

const { t } = useI18n();
const route = useRoute();
const detail = useRouteDetail();
const openCard = (card: TmdbCard) => {
  detail.value = { type: card.type, id: card.id };
};
const section = computed(() => {
  const parsed = discoverSectionSchema.safeParse(route.params.section);
  return parsed.success ? parsed.data : 'trending';
});
const pages = useInfiniteQuery({
  queryKey: computed(() => ['discover', 'section', section.value] as const),
  queryFn: ({ pageParam, signal }) => discoverApi.section(section.value, pageParam, signal),
  initialPageParam: 1,
  getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  staleTime: 300_000,
  retry: false,
});
const cards = computed(() => {
  const seen = new Set<string>();
  return (pages.data.value?.pages ?? [])
    .flatMap((page) => page.results)
    .filter((card) => {
      const key = `${card.type}-${card.id}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
});
</script>

<template>
  <v-container fluid class="py-4" data-test="section-view">
    <DiscoverHeader :title="t(SECTION_TITLES[section])" />
    <ServiceDownBanner service="tmdb" />
    <v-progress-linear v-if="pages.isPending.value" indeterminate color="primary" />
    <EmptyState
      v-else-if="cards.length === 0"
      :icon="msExplore"
      :title="t('decouverte.explorer.no_results')"
    />
    <div class="section-grid" data-test="section-grid">
      <MediaCard
        v-for="card in cards"
        :key="`${card.type}-${card.id}`"
        :card="card"
        @open="openCard"
      />
    </div>
    <div v-if="pages.hasNextPage.value" class="text-center mt-4">
      <v-btn
        variant="tonal"
        :loading="pages.isFetchingNextPage.value"
        data-test="section-more"
        @click="pages.fetchNextPage()"
        >{{ t('decouverte.explorer.load_more') }}</v-btn
      >
    </div>
    <TmdbDetailDialog v-model="detail" />
  </v-container>
</template>

<style scoped>
.section-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 16px;
}
</style>
