<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Langues de sous-titres d'un film dans sa fiche (route n° 22) : présentes et
// manquantes (malentendants, forcés signalés), recherche manuelle. Rien hors
// Bazarr, ni pour un film qu'il ne suit pas.
import { msSearch } from '../../components/symbols';
import { useQuery } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import SubtitleLangs from './SubtitleLangs.vue';
import SubtitleSearchDialog from './SubtitleSearchDialog.vue';
import { bazarrApi, bazarrKeys, useBazarrAvailable } from './bazarr-api';

const props = defineProps<{ radarrId: number }>();
const { t } = useI18n();
const available = useBazarrAvailable();
const subtitles = useQuery({
  queryKey: computed(() => bazarrKeys.movieSubtitles(props.radarrId)),
  queryFn: ({ signal }) => bazarrApi.movieSubtitles(props.radarrId, signal),
  enabled: available,
  staleTime: 30_000,
  retry: false,
});
const searchOpen = ref(false);
</script>

<template>
  <div
    v-if="subtitles.data.value?.tracked"
    class="d-flex flex-wrap align-center ga-1 mb-3"
    data-test="movie-subtitles"
  >
    <span class="text-body-small text-muted me-1">{{ t('bazarr.detail.subtitles') }}</span>
    <SubtitleLangs :langs="subtitles.data.value" />
    <v-btn
      size="x-small"
      variant="text"
      color="service-text"
      :prepend-icon="msSearch"
      data-test="movie-subtitles-search"
      @click="searchOpen = true"
      >{{ t('bazarr.detail.search') }}</v-btn
    >
    <SubtitleSearchDialog
      v-model="searchOpen"
      kind="movie"
      :item-id="radarrId"
      @downloaded="subtitles.refetch()"
    />
  </div>
</template>
