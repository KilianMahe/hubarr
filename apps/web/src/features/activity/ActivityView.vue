<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Page « Activité » unique (refonte Cinéma, lot 9 Activité, `B2-Activite`) :
// un en-tête, le filtre par serveur des onglets communs et un onglet par
// route (`activity-nav.ts`). Les onglets communs (Résumé, En cours,
// Statistiques, Historique) fusionnent les sources que le compte peut lire ;
// les onglets propres à une application (Mon Plex / Mon Emby / Mon Jellyfin,
// Utilisateurs, Comparaison, Tautulli) gardent leurs composants ; « Mon
// BookOrbit » montre les statistiques de lecture de BookOrbit (#527), « Mon
// Audiobookshelf » celles d'écoute d'Audiobookshelf (#619). Un onglet
// fermé au compte le ramène au premier qu'il peut voir (« Mon Plex » pour un
// compte au niveau `personal`, « En cours » sans historique). « Utilisateurs »
// n'est ouvert qu'au droit d'écriture sur la source (#418). Une lecture en
// cours ouvre son détail (arrêt par Tracearr), une lecture passée le sien.
// Une source injoignable a sa bannière en tête (jeton Plex refusé : invitation
// à se reconnecter), comme sur les anciennes pages de chaque service.
import type { HubPlay, HubSession, ServiceId } from '@hubarr/shared';
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { isConfigured } from '../../app/services';
import { useSessionStore } from '../../app/stores/session';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import ActivityHeader from './ActivityHeader.vue';
import ActivityHistory from './ActivityHistory.vue';
import ActivityListening from './ActivityListening.vue';
import ActivityNow from './ActivityNow.vue';
import ActivityReading from './ActivityReading.vue';
import ActivityStats from './ActivityStats.vue';
import ActivitySummary from './ActivitySummary.vue';
import PlayDetailDialog from './PlayDetailDialog.vue';
import SessionDetailDialog from './SessionDetailDialog.vue';
import TautulliStats from './TautulliStats.vue';
import TracearrComparison from './TracearrComparison.vue';
import TracearrUsers from './TracearrUsers.vue';
import WatchProgressRows from './WatchProgressRows.vue';
import WatchProgressUsers from './WatchProgressUsers.vue';
import { useActivityHub, useActivityServer } from './activity-hub';
import {
  ACTIVITY_ROUTES,
  ACTIVITY_SOURCE_IDS,
  MEDIA_SERVERS,
  MERGED_SECTIONS,
  activitySectionOf,
  activitySections,
  serverUsersVisible,
  tracearrUsersVisible,
  type ActivitySection,
} from './activity-nav';
import { openMediaServerItem } from './quick-look';

const route = useRoute();
const router = useRouter();
const session = useSessionStore();

const viewer = computed(() => ({
  services: session.services,
  isAdmin: session.isAdmin,
  can: session.can,
}));
const sections = computed(() => activitySections(viewer.value));
const routed = computed(() => activitySectionOf(route.name));
const section = computed<ActivitySection>(() =>
  routed.value !== null && sections.value.includes(routed.value)
    ? routed.value
    : (sections.value[0] ?? 'now'),
);
// Onglet fermé au compte : le premier qu'il peut voir (seulement sur une route de cette page).
watch(
  [routed, section],
  ([from, to]) => {
    if (from !== null && from !== to)
      void router.replace({ name: ACTIVITY_ROUTES[to].name, query: route.query });
  },
  { immediate: true },
);

const merged = computed(() => MERGED_SECTIONS.includes(section.value));
const hub = useActivityHub(merged);
const servers = computed(() => (merged.value ? hub.data.value?.servers : undefined));
const { server } = useActivityServer();
// Serveur filtré qui n'existe plus : tous.
watch(
  () => hub.data.value?.servers,
  (list) => {
    if (list !== undefined && server.value !== '' && !list.some((s) => s.key === server.value))
      server.value = '';
  },
);
const mine = computed(() =>
  section.value.startsWith('mine-')
    ? (MEDIA_SERVERS.find((id) => section.value === `mine-${id}`) ?? null)
    : null,
);
// Onglet « Utilisateurs » : droit d'écriture sur la source (#418).
const userServers = computed(() => serverUsersVisible(viewer.value));
/** Sources du compte (bannière de panne) ; BookOrbit et Audiobookshelf sur leur seul onglet. */
const readableSources = computed(() => {
  const sources: readonly ServiceId[] =
    section.value === 'mine-bookorbit'
      ? ['bookorbit']
      : section.value === 'mine-audiobookshelf'
        ? ['audiobookshelf']
        : ACTIVITY_SOURCE_IDS;
  return sources.filter(
    (id) => isConfigured(session.services, id) && session.can(id, null, 'personal'),
  );
});
const tracearrUsers = computed(() => tracearrUsersVisible(viewer.value));

const detail = ref<HubSession | null>(null);
const play = ref<HubPlay | null>(null);
</script>

<template>
  <v-container fluid class="hb-page" data-test="activity-page" :data-section="section">
    <ActivityHeader v-model:server="server" :section="section" :servers="servers" />
    <ServiceDownBanner v-for="id in readableSources" :key="id" :service="id" />

    <ActivitySummary
      v-if="section === 'summary'"
      @session="(s) => (detail = s)"
      @play="(p) => (play = p)"
    />
    <ActivityNow v-else-if="section === 'now'" :servers="servers" @session="(s) => (detail = s)" />
    <ActivityStats v-else-if="section === 'stats'" />
    <ActivityHistory v-else-if="section === 'history'" @play="(p) => (play = p)" />
    <WatchProgressRows
      v-else-if="mine !== null"
      :key="mine"
      :service="mine"
      @open="(id) => mine !== null && openMediaServerItem(mine, id)"
    />
    <template v-else-if="section === 'users'">
      <TracearrUsers v-if="tracearrUsers" />
      <WatchProgressUsers v-for="id in userServers" :key="id" :service="id" />
    </template>
    <TracearrComparison v-else-if="section === 'compare'" />
    <TautulliStats v-else-if="section === 'tautulli'" />
    <ActivityReading v-else-if="section === 'mine-bookorbit'" />
    <ActivityListening v-else-if="section === 'mine-audiobookshelf'" />

    <SessionDetailDialog
      :session="detail"
      :terminable="detail?.terminateId !== null && detail?.terminateId !== undefined"
      :terminate-id="detail?.terminateId ?? null"
      :rating-source="detail?.ratingSource ?? null"
      @close="detail = null"
    />
    <PlayDetailDialog :play="play" @close="play = null" />
  </v-container>
</template>
