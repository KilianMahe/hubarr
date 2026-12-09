<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Derniers ajouts d'un serveur média (Plex, Emby, Jellyfin), rangée
// d'affiches de l'onglet « En cours » de la page Activité, et, pour Plex, ses
// bibliothèques. Un ajout ouvre l'aperçu rapide de sa fiche TMDB quand le
// serveur la connaît.
import { SERVICE_SETTINGS } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import PosterTile from '../dashboard/cards/PosterTile.vue';
import { relativeDate } from '../dashboard/dashboard-api';
import MediaRow from '../discover/MediaRow.vue';
import LibrariesCard from './LibrariesCard.vue';
import { MEDIA_SERVER_CAPABILITIES, mediaServerApi, type MediaServerId } from './activity-api';
import { openMediaServerItem } from './quick-look';

const props = defineProps<{ service: MediaServerId }>();
const { t } = useI18n();
const client = computed(() => mediaServerApi(props.service));
const capabilities = computed(() => MEDIA_SERVER_CAPABILITIES[props.service]);

const latest = useQuery({
  queryKey: computed(() => [props.service, 'latest']),
  queryFn: ({ signal }) => client.value.latest(signal),
  staleTime: 60_000,
  retry: false,
});
const libraries = useQuery({
  queryKey: computed(() => [props.service, 'libraries']),
  queryFn: ({ signal }) => client.value.libraries(signal),
  enabled: computed(() => capabilities.value.libraries),
  staleTime: 5 * 60_000,
  retry: false,
});
const ago = (iso: string | null) => {
  const rel = relativeDate(iso, new Date());
  return rel ? t(rel.key, rel.count === undefined ? {} : { count: rel.count }) : '';
};
const title = computed(() =>
  t('activity.hub.latest', { server: SERVICE_SETTINGS[props.service].label }),
);
</script>

<template>
  <MediaRow
    v-if="latest.isPending.value || (latest.data.value ?? []).length > 0"
    :title="title"
    :loading="latest.isPending.value"
    class="mb-6"
    :data-test="`${service}-latest`"
  >
    <PosterTile
      v-for="item in latest.data.value ?? []"
      :key="item.id"
      :title="item.seriesName ?? item.title ?? ''"
      :subtitle="item.seriesName ? `${item.title ?? ''} · ${ago(item.addedAt)}` : ago(item.addedAt)"
      :poster="item.poster"
      :tv="item.mediaType === 'episode' || item.mediaType === 'season'"
      :data-test="`${service}-latest-item`"
      @open="openMediaServerItem(service, item.id)"
    />
  </MediaRow>
  <v-row v-if="capabilities.libraries" class="mb-4">
    <v-col cols="12" md="6" lg="5">
      <LibrariesCard
        :libraries="libraries.data.value ?? (libraries.isPending.value ? undefined : [])"
        :data-test="`${service}-libraries`"
      />
    </v-col>
  </v-row>
</template>
