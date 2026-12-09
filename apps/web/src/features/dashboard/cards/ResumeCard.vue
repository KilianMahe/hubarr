<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Reprendre / À suivre (lot 9.2) : titres commencés puis prochains épisodes
// du compte connecté sur Plex, Emby (lot 8.2) et Jellyfin (lot 28), une rangée par serveur
// relié. Rien sans compte relié ; un titre ouvre l'aperçu rapide de sa fiche.
import { WATCH_PROGRESS_SERVICES } from '@hubarr/shared';
import { useQueries } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useSessionStore } from '../../../app/stores/session';
import { mediaServerApi, type MediaServerId } from '../../activity/activity-api';
import { ACTIVITY_ROUTES } from '../../activity/activity-nav';
import { openMediaServerItem } from '../../activity/quick-look';
import { progressSubtitle, progressTitle } from '../../activity/watch-progress';
import MediaRow from '../../discover/MediaRow.vue';
import { resumeItems } from '../dashboard-api';
import PosterTile from './PosterTile.vue';

const { t } = useI18n();
const session = useSessionStore();
const SERVERS: readonly MediaServerId[] = WATCH_PROGRESS_SERVICES;
// Le niveau `personal` (lot 26.3) suffit : c'est le suivi du compte.
const readable = computed(() =>
  SERVERS.filter((service) => session.can(service, null, 'personal')),
);
const queries = useQueries({
  queries: computed(() =>
    readable.value.map((service) => ({
      // Même clé que la page du serveur : une seule lecture pour les deux.
      queryKey: [service, 'progress', 'me'],
      queryFn: ({ signal }: { signal: AbortSignal }) => mediaServerApi(service).myProgress(signal),
      staleTime: 60_000,
      retry: false,
    })),
  ),
});
const loading = computed(() => queries.value.some((query) => query.isPending));
const rows = computed(() =>
  readable.value
    .map((service, i) => ({ service, items: resumeItems(queries.value[i]?.data) }))
    .filter((row) => row.items.length > 0),
);
const title = (service: MediaServerId) =>
  rows.value.length > 1
    ? t('dashboard.resume.title_service', { service: t(`dashboard.resume.service_${service}`) })
    : t('dashboard.resume.title');
</script>

<template>
  <div v-if="loading || rows.length > 0" class="resume-rows" data-test="card-resume">
    <MediaRow v-if="rows.length === 0" :title="t('dashboard.resume.title')" loading />
    <MediaRow
      v-for="row in rows"
      :key="row.service"
      :title="title(row.service)"
      :to="{ name: ACTIVITY_ROUTES[`mine-${row.service}`].name }"
      :link-label="t('dashboard.resume.cta')"
    >
      <PosterTile
        v-for="item in row.items"
        :key="item.id"
        :title="progressTitle(item)"
        :subtitle="progressSubtitle(item)"
        :poster="item.poster"
        :tv="item.mediaType === 'episode'"
        :progress="item.progressPercent"
        data-test="resume-item"
        @open="openMediaServerItem(row.service, item.id)"
      />
    </MediaRow>
  </div>
</template>

<style scoped>
/* Les rangées (Plex, Emby, Jellyfin) se partagent la hauteur du widget. */
.resume-rows {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.resume-rows > * {
  flex: 1 1 auto;
  min-height: 0;
}
</style>
