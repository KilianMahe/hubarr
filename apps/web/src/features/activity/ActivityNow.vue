<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglet « En cours » de la page Activité : lectures en cours fusionnées et
// dédoublonnées du serveur filtré (une carte par lecture, même vue par
// plusieurs sources), relues toutes les 10 s ; puis les derniers ajouts de
// chaque serveur média que le compte peut lire (et les bibliothèques de
// Plex), limités au type du serveur filtré.
import type { ActivityServer, HubSession } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useSessionStore } from '../../app/stores/session';
import { isConfigured } from '../../app/services';
import ActivityPanel from './ActivityPanel.vue';
import MediaServerLatest from './MediaServerLatest.vue';
import SourcesDownAlert from './SourcesDownAlert.vue';
import { hubActivity, useActivityServer, useHubNow } from './activity-hub';
import { MEDIA_SERVERS } from './activity-nav';

const props = defineProps<{ servers: readonly ActivityServer[] | undefined }>();
const emit = defineEmits<{ session: [session: HubSession] }>();
const { t } = useI18n();
const session = useSessionStore();
const { server } = useActivityServer();

const now = useHubNow(true);
const activity = computed(() => hubActivity(now.data.value));
const kind = computed(
  () => (props.servers ?? []).find((item) => item.key === server.value)?.kind ?? null,
);
const mediaServers = computed(() =>
  MEDIA_SERVERS.filter(
    (id) =>
      isConfigured(session.services, id) &&
      session.can(id, null, 'read') &&
      (server.value === '' || kind.value === null || kind.value === id),
  ),
);
</script>

<template>
  <div data-test="activity-now">
    <SourcesDownAlert :states="now.data.value?.sources" />
    <ActivityPanel
      :activity="activity"
      service="tracearr"
      empty-key="activity.hub.now_empty"
      :title="t('activity.now_playing')"
      class="mb-8"
      @open="(s) => emit('session', s as HubSession)"
    />
    <MediaServerLatest v-for="id in mediaServers" :key="id" :service="id" />
  </div>
</template>
