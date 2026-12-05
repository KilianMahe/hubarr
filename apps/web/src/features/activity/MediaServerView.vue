<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Pages Emby (plan des écarts D2), Jellyfin (lot 28) et Plex (lot 6), sources du sélecteur
// d'activité, à onglets sur le modèle de Tracearr (lot 26.2,
// `media-server-nav.ts`). Résumé (Plex) : résumé du visionnage partagé avec
// Tracearr et Tautulli, puis les dernières lectures. En cours : lectures en
// cours (sujet temps réel `activity.<service>`, sinon relues toutes les
// 10 s), derniers ajouts et, pour Plex, les bibliothèques. Mon Plex / Mon
// Emby (lot 26.3) : suivi de lecture du compte connecté (lot 8.2), seul
// onglet d'un compte au niveau `personal` ; un autre onglet le ramène là. Statistiques et Historique (Plex) : leurs
// composants. Une lecture ouvre son détail ; un ajout, l'aperçu rapide de sa
// fiche TMDB quand le serveur la connaît. Le suivi de tous les utilisateurs a
// sa propre page, onglet réservé aux admins (`WatchProgressUsersView`).
import { activitySchema, type ActivitySession } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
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
import WatchSummary from './WatchSummary.vue';
import MediaServerHistory from './MediaServerHistory.vue';
import MediaServerStats from './MediaServerStats.vue';
import {
  MEDIA_SERVER_SECTIONS,
  mediaServerRoutes,
  mediaServerSectionLabelKey,
  mediaServerSectionOf,
  mediaServerSections,
} from './media-server-nav';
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
const route = useRoute();
const router = useRouter();
// Le routeur garde la même instance entre /emby, /jellyfin et /plex : tout suit `service`.
const service = computed(() => props.service);
const sections = computed(() =>
  mediaServerSections(service.value, {
    isAdmin: session.isAdmin,
    canRead: session.can(service.value, null, 'read'),
  }),
);
const routed = computed(() => mediaServerSectionOf(service.value, route.name));
// Onglet fermé au compte (niveau `personal` sur `/plex`) : « Mon Plex ».
const section = computed(() =>
  sections.value.includes(routed.value) ? routed.value : (sections.value[0] ?? 'mine'),
);
// Seulement sur une route de cette page : pas pendant qu'on la quitte.
const onPage = computed(() => {
  const routes = mediaServerRoutes(service.value);
  return MEDIA_SERVER_SECTIONS.some((item) => item !== 'users' && routes[item].name === route.name);
});
watch(
  [onPage, routed, section],
  ([own, from, to]) => {
    if (own && from !== to)
      void router.replace({ name: mediaServerRoutes(service.value)[to].name, query: route.query });
  },
  { immediate: true },
);
const onNow = computed(() => section.value === 'now');
const client = computed(() => mediaServerApi(service.value));
const capabilities = computed(() => MEDIA_SERVER_CAPABILITIES[service.value]);
const emptyKey = computed(() =>
  service.value === 'plex' ? 'activity.plex.empty' : `dashboard.${service.value}.empty`,
);

const activityKey = computed(() => [service.value, 'activity']);
const activity = useQuery({
  queryKey: activityKey,
  queryFn: ({ signal }) => client.value.activity(signal),
  enabled: onNow,
  refetchInterval: useLiveQuery({
    topic: () => `activity.${service.value}`,
    queryKey: activityKey,
    mode: 'set',
    map: (data) => activitySchema.parse(data),
    fallbackMs: NOW_PLAYING_POLL_MS,
    family: 'playback',
  }),
  retry: false,
});
const latest = useQuery({
  queryKey: computed(() => [service.value, 'latest']),
  queryFn: ({ signal }) => client.value.latest(signal),
  enabled: onNow,
  staleTime: 60_000,
  retry: false,
});
const libraries = useQuery({
  queryKey: computed(() => [service.value, 'libraries']),
  queryFn: ({ signal }) => client.value.libraries(signal),
  enabled: computed(() => onNow.value && capabilities.value.libraries),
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
  <v-container fluid :data-test="`${service}-page`" :data-section="section">
    <ServiceDownBanner :service="service" />
    <ActivityHeader :current="service" />
    <SectionTabs
      v-if="sections.length > 1"
      :section="section"
      :sections="sections"
      :routes="mediaServerRoutes(service)"
      label-prefix="media_server.nav"
      :label-key="(item) => mediaServerSectionLabelKey(service, item)"
      :data-test="`${service}-nav`"
    />
    <template v-if="section === 'summary'">
      <WatchSummary service="plex" />
      <p class="text-body-small text-muted mt-n2 mb-4" data-test="plex-summary-note">
        {{ t('media_server.estimated') }}
      </p>
      <MediaServerHistory :limit="5" />
    </template>
    <MediaServerStats v-else-if="section === 'stats'" />
    <MediaServerHistory v-else-if="section === 'history'" />
    <WatchProgressRows v-else-if="section === 'mine'" :service="service" @open="openItem" />
    <template v-else>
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
    </template>
    <SessionDetailDialog :session="detail" @close="detail = null" />
  </v-container>
</template>
