<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// « Recommandé pour vous » (lot 31) : recommandations TMDB d'après les derniers
// titres regardés par le compte (Tracearr, Plex, Emby, Jellyfin), mêmes
// données que la rangée de Découvrir (20 premières, « Tout voir » mène à la
// page « Recommandé pour vous »), dans la rangée d'affiches commune
// (`PosterRow`, ticket #375). Ajout ou demande au survol de
// l'affiche selon les droits ; masqué sans source reliée ou sans résultat.
import { useQuery } from '@tanstack/vue-query';
import type { TmdbCard } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { openQuickLook } from '../../../app/overlays';
import { discoverApi } from '../../discover/discover-api';
import MediaCard from '../../discover/MediaCard.vue';
import PosterRow from './PosterRow.vue';
import { RECOMMENDATIONS_ROW } from '../../discover/recommendations';

const { t } = useI18n();
const query = useQuery({
  queryKey: ['discover', 'watched'],
  queryFn: ({ signal }) => discoverApi.watched(signal),
  staleTime: 600_000,
  retry: false,
});
const cards = computed(() => (query.data.value?.results ?? []).slice(0, RECOMMENDATIONS_ROW));
const open = (card: TmdbCard) => {
  openQuickLook({ kind: 'tmdb', type: card.type, id: card.id });
};
</script>

<template>
  <PosterRow
    v-if="query.isPending.value || query.data.value?.results.length"
    :title="t('dashboard.recommended.title')"
    :to="{ name: 'tmdb-recommendations' }"
    :link-label="t('decouverte.recommended.view_all')"
    :loading="query.isPending.value"
    data-test="card-recommended"
  >
    <MediaCard
      v-for="card in cards"
      :key="`${card.type}-${card.id}`"
      :card="card"
      :because="card.because"
      width="140"
      @open="open"
    />
  </PosterRow>
</template>
