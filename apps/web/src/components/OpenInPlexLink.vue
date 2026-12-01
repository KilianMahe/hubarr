<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// « Ouvrir dans Plex » sur les fiches films et séries (lot 6) : lien vers
// l'application web de Plex, affiché seulement si Plex est lisible par le
// compte et que le titre est dans ses bibliothèques (TMDB, TVDB ou IMDb).
import { useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { isConfigured } from '../app/services';
import { useSessionStore } from '../app/stores/session';
import { plexApi } from '../features/activity/activity-api';

const props = defineProps<{
  type: 'movie' | 'show';
  tmdbId?: number | null | undefined;
  tvdbId?: number | null | undefined;
  imdbId?: string | null | undefined;
}>();
const { t } = useI18n();
const session = useSessionStore();

const positive = (id: number | null | undefined) =>
  id !== null && id !== undefined && id > 0 ? id : undefined;
const query = computed(() => {
  const imdb = props.imdbId ?? '';
  return {
    type: props.type,
    tmdbId: positive(props.tmdbId),
    tvdbId: positive(props.tvdbId),
    imdbId: /^tt\d+$/.test(imdb) ? imdb : undefined,
  };
});
const enabled = computed(
  () =>
    isConfigured(session.services, 'plex') &&
    (query.value.tmdbId !== undefined ||
      query.value.tvdbId !== undefined ||
      query.value.imdbId !== undefined),
);
const located = useQuery({
  queryKey: computed(() => ['plex', 'locate', query.value]),
  queryFn: ({ signal }) => plexApi.locate(query.value, signal),
  enabled,
  staleTime: 5 * 60_000,
  retry: false,
});
const url = computed(() => (enabled.value ? (located.data.value?.url ?? null) : null));
</script>

<template>
  <a
    v-if="url"
    :href="url"
    target="_blank"
    rel="noopener"
    class="detail-link"
    :title="t('media.open_in_plex')"
    :aria-label="t('media.open_in_plex')"
    data-test="open-in-plex"
    >Plex</a
  >
</template>
