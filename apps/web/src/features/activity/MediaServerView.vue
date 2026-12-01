<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Pages Emby (plan des écarts D2) et Plex (lot 6), sources du sélecteur
// d'activité : lectures en cours (sujet temps réel `activity.<service>`,
// sinon relues toutes les 10 s), derniers ajouts et, pour Plex, les
// bibliothèques. Une lecture ouvre son détail ; un ajout, l'aperçu rapide de
// sa fiche TMDB quand le serveur la connaît. Suivi de lecture du compte
// connecté en haut de la page (lot 8.2) ; celui de tous les utilisateurs a sa
// propre page, onglet réservé aux admins (`WatchProgressUsersView`).
import { activitySchema, type ActivitySession } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useLiveQuery } from '../../app/live';
import { useSessionStore } from '../../app/stores/session';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import PosterTile from '../dashboard/cards/PosterTile.vue';
import { relativeDate } from '../dashboard/dashboard-api';
import MediaRow from '../discover/MediaRow.vue';
import ActivityHeader from './ActivityHeader.vue';
import ActivityPanel from './ActivityPanel.vue';
import LibrariesCard from './LibrariesCard.vue';
import SessionDetailDialog from './SessionDetailDialog.vue';
import SectionTabs from './SectionTabs.vue';
import WatchProgressRows from './WatchProgressRows.vue';
import { MEDIA_SERVER_SECTIONS, mediaServerRoutes } from './media-server-nav';
import { openMediaServerItem } from './quick-look';
import {
  MEDIA_SERVER_CAPABILITIES,
  NOW_PLAYING_POLL_MS,
  mediaServerApi,
  type MediaServerId,
} from './activity-api';

const props = defineProps<{ service: MediaServerId }>();
const { t } = useI18n();
const session = useSessionStore();
// Le routeur garde la même instance entre /emby et /plex : tout suit `service`.
const service = computed(() => props.service);
const client = computed(() => mediaServerApi(service.value));
const capabilities = computed(() => MEDIA_SERVER_CAPABILITIES[service.value]);
const emptyKey = computed(() =>
  service.value === 'emby' ? 'dashboard.emby.empty' : 'activity.plex.empty',
);

const activityKey = computed(() => [service.value, 'activity']);
const activity = useQuery({
  queryKey: activityKey,
  queryFn: ({ signal }) => client.value.activity(signal),
  refetchInterval: useLiveQuery({
    topic: () => `activity.${service.value}`,
    queryKey: activityKey,
    mode: 'set',
    map: (data) => activitySchema.parse(data),
    fallbackMs: NOW_PLAYING_POLL_MS,
  }),
  retry: false,
});
const latest = useQuery({
  queryKey: computed(() => [service.value, 'latest']),
  queryFn: ({ signal }) => client.value.latest(signal),
  staleTime: 60_000,
  retry: false,
});
const libraries = useQuery({
  queryKey: computed(() => [service.value, 'libraries']),
  queryFn: ({ signal }) => client.value.libraries(signal),
  enabled: computed(() => capabilities.value.libraries),
  staleTime: 5 * 60_000,
  retry: false,
});
const detail = ref<ActivitySession | null>(null);

const ago = (iso: string | null) => {
  const rel = relativeDate(iso, new Date());
  return rel ? t(rel.key, rel.count === undefined ? {} : { count: rel.count }) : '';
};
const openItem = (id: string) => openMediaServerItem(service.value, id);
</script>

<template>
  <v-container fluid :data-test="`${service}-page`">
    <ServiceDownBanner :service="service" />
    <ActivityHeader :current="service" />
    <SectionTabs
      v-if="session.isAdmin"
      section="activity"
      :sections="MEDIA_SERVER_SECTIONS"
      :routes="mediaServerRoutes(service)"
      label-prefix="watch_progress.nav"
    />
    <WatchProgressRows :service="service" @open="openItem" />
    <ActivityPanel
      :activity="activity.data.value"
      :service="service"
      :empty-key="emptyKey"
      :title="t('activity.now_playing')"
      class="mb-8"
      @open="(session) => (detail = session)"
    />
    <MediaRow
      v-if="latest.isPending.value || (latest.data.value ?? []).length > 0"
      :title="t('activity.latest')"
      :loading="latest.isPending.value"
      :data-test="`${service}-latest`"
    >
      <PosterTile
        v-for="item in latest.data.value ?? []"
        :key="item.id"
        :title="item.seriesName ?? item.title ?? ''"
        :subtitle="
          item.seriesName ? `${item.title ?? ''} · ${ago(item.addedAt)}` : ago(item.addedAt)
        "
        :poster="item.poster"
        :tv="item.mediaType === 'episode' || item.mediaType === 'season'"
        :data-test="`${service}-latest-item`"
        @open="openItem(item.id)"
      />
    </MediaRow>
    <v-row v-if="capabilities.libraries" class="mt-4">
      <v-col cols="12" md="6" lg="5">
        <LibrariesCard
          :libraries="libraries.data.value ?? (libraries.isPending.value ? undefined : [])"
          :data-test="`${service}-libraries`"
        />
      </v-col>
    </v-row>
    <SessionDetailDialog :session="detail" @close="detail = null" />
  </v-container>
</template>
