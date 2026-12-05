<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Lecture en cours sur Emby (`_emby_activity.html.twig`) ou sur Jellyfin
// (lot 28), relue toutes les 10 s (onglet visible).
import type { ActivitySession } from '@hubarr/shared';
import { msPlayCircle } from '../../../components/symbols';
import { useQuery } from '@tanstack/vue-query';
import { useI18n } from 'vue-i18n';
import { openQuickLook } from '../../../app/overlays';
import ActivityPanel from '../../activity/ActivityPanel.vue';
import { LIVE_POLL_MS, dashboardApi } from '../dashboard-api';
import DashCard from './DashCard.vue';
import { useLiveQuery } from '../../../app/live';

const props = defineProps<{ service: 'emby' | 'jellyfin' }>();
const { t } = useI18n();
// Le widget garde son service : pas de changement de clé à suivre.
const queryKey = ['dashboard', props.service] as const;
const query = useQuery({
  queryKey,
  queryFn: ({ signal }) => dashboardApi.mediaServer(props.service, signal),
  refetchInterval: useLiveQuery({
    topic: `activity.${props.service}`,
    queryKey,
    fallbackMs: LIVE_POLL_MS,
    family: 'playback',
  }),
  retry: false,
});
function openSession(item: ActivitySession): void {
  if (item.quickLook?.type && item.quickLook.id) {
    openQuickLook({ kind: 'tmdb', type: item.quickLook.type, id: item.quickLook.id });
  }
}
</script>

<template>
  <DashCard
    v-if="query.data.value?.available !== false"
    :title="t(`dashboard.${service}.title`)"
    :icon="msPlayCircle"
    :data-test="`card-${service}`"
  >
    <ActivityPanel
      compact
      :activity="query.data.value?.activity ?? undefined"
      :service="service"
      :empty-key="`dashboard.${service}.empty`"
      @open="openSession"
    />
  </DashCard>
</template>
