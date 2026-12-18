<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Lecture en cours sur Emby (`_emby_activity.html.twig`) ou sur Jellyfin
// (lot 28), relue toutes les 10 s (onglet visible). Case d'une rangée
// (`isOneRow`) : rendu dense, sans ligne de résumé ; taille S sur mobile : le
// seul nombre de lectures et de transcodages, avec la flèche vers les lectures
// en cours de la page Activité (ticket #587).
import type { ActivitySession } from '@hubarr/shared';
import { msPlayCircle } from '../../../components/symbols';
import { useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { openQuickLook } from '../../../app/overlays';
import ActivityPanel from '../../activity/ActivityPanel.vue';
import { LIVE_POLL_MS, dashboardApi } from '../dashboard-api';
import { isMobileSmall, isOneRow, useWidgetSize } from '../widget-size';
import DashCard from './DashCard.vue';
import { useLiveQuery } from '../../../app/live';
import { ACTIVITY_ROUTES } from '../../activity/activity-nav';

const props = defineProps<{ service: 'emby' | 'jellyfin' }>();
const { t } = useI18n();
const size = useWidgetSize();
const dense = computed(() => isOneRow(size.value));
const small = computed(() => isMobileSmall(size.value));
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
    :to="small ? { name: ACTIVITY_ROUTES.now.name } : undefined"
    :link-label="small ? t('dashboard.plex.open_cta') : undefined"
    :data-test="`card-${service}`"
  >
    <ActivityPanel
      compact
      :dense="dense"
      :tile="small"
      :activity="query.data.value?.activity ?? undefined"
      :service="service"
      :empty-key="`dashboard.${service}.empty`"
      @open="openSession"
    />
  </DashCard>
</template>
