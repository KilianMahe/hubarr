<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Activité média en cours (#603) : lectures en cours fusionnées et
// dédoublonnées de toutes les sources que le compte lit (Tracearr, Tautulli,
// Plex, Emby, Jellyfin), comme l'onglet « En cours » de la page Activité, et
// dernières lectures de l'historique fusionné. Onglets « En cours » / « Vus
// récemment » (le premier par défaut s'il y a des lectures, le choix est gardé
// entre deux relectures), relu à la cadence des lectures (onglet visible).
// Une lecture en cours ouvre son détail, une lecture passée celui de
// l'historique, comme sur la page Activité. Les deux listes s'ajustent à la
// case (`v-fit`) sans défiler.
import type { HubPlay, HubSession } from '@hubarr/shared';
import { msPlayCircleFill } from '../../../components/symbols';
import { useQuery } from '@tanstack/vue-query';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import ActivityPanel from '../../activity/ActivityPanel.vue';
import PlayDetailDialog from '../../activity/PlayDetailDialog.vue';
import SessionDetailDialog from '../../activity/SessionDetailDialog.vue';
import { hubActivity } from '../../activity/activity-hub';
import { LIVE_POLL_MS, dashboardApi, relativeDate } from '../dashboard-api';
import { isMobileSmall, isOneRow, useWidgetSize } from '../widget-size';
import DashCard from './DashCard.vue';
import { vFit } from '../../../app/fit';
import { ACTIVITY_ROUTES } from '../../activity/activity-nav';
import { useLiveQuery } from '../../../app/live';

const { t } = useI18n();
const query = useQuery({
  queryKey: ['dashboard', 'activity'],
  queryFn: ({ signal }) => dashboardApi.activity(signal),
  // Plusieurs sources : pas de sujet unique, relecture à la cadence des lectures.
  refetchInterval: useLiveQuery({
    topic: null,
    queryKey: ['dashboard', 'activity'],
    fallbackMs: LIVE_POLL_MS,
    family: 'playback',
  }),
  retry: false,
});
// Case d’une rangée (PC, ou S et M sur mobile) : lectures en cours seules,
// sans onglets ni ligne de résumé, affiche réduite ; en S, le seul nombre
// de lectures et de transcodages (ticket #587).
const size = useWidgetSize();
const compact = computed(() => isOneRow(size.value));
const small = computed(() => isMobileSmall(size.value));
const tab = ref<'now' | 'recent' | null>(null);
watch(
  () => query.data.value,
  (data) => {
    if (data && tab.value === null) tab.value = data.now.streamCount > 0 ? 'now' : 'recent';
  },
);
const activity = computed(() => hubActivity(query.data.value?.now));
const ago = (seconds: number) => {
  const rel = relativeDate(new Date(seconds * 1000).toISOString(), new Date());
  return rel ? t(rel.key, rel.count === undefined ? {} : { count: rel.count }) : '';
};
const playTitle = (item: HubPlay) =>
  item.showTitle
    ? `${item.showTitle}${item.episodeCode ? ` · ${item.episodeCode}` : ''}`
    : (item.title ?? t('dashboard.plex.unknown_title'));
const playSubtitle = (item: HubPlay) =>
  [item.userName, ago(item.stoppedAt ?? item.startedAt)].filter(Boolean).join(' · ');
const detail = ref<HubSession | null>(null);
const play = ref<HubPlay | null>(null);
</script>

<template>
  <DashCard
    v-if="query.data.value?.available !== false"
    :title="t('dashboard.plex.title')"
    :icon="msPlayCircleFill"
    :to="{ name: ACTIVITY_ROUTES.now.name }"
    :link-label="t('dashboard.plex.open_cta')"
    data-test="card-activity"
  >
    <v-tabs v-if="!compact" v-model="tab" density="compact" class="flex-shrink-0 mb-2">
      <v-tab value="now">{{ t('dashboard.plex.tab.now') }}</v-tab>
      <v-tab value="recent">{{ t('dashboard.plex.tab.recent') }}</v-tab>
    </v-tabs>
    <ActivityPanel
      v-if="tab !== 'recent' || compact"
      compact
      :dense="compact"
      :tile="small"
      :activity="activity"
      empty-key="dashboard.plex.empty"
      @open="(s) => (detail = s as HubSession)"
    />
    <template v-else>
      <p
        v-if="(query.data.value?.history.length ?? 0) === 0"
        class="dash-card__empty text-body-medium text-muted"
      >
        {{ t('dashboard.plex.recent.empty') }}
      </p>
      <!-- Ajustée à la case comme les lectures en cours : la carte ne défile
           jamais, les onglets gardent leur hauteur. -->
      <v-list v-else v-fit.floor density="compact" class="bg-transparent pa-0">
        <v-list-item
          v-for="item in query.data.value?.history ?? []"
          :key="item.id"
          :title="playTitle(item)"
          :subtitle="playSubtitle(item)"
          class="px-0"
          data-test="activity-recent-row"
          @click="play = item"
        >
          <template #prepend>
            <v-avatar rounded="sm" size="40" color="surface-alt"
              ><v-img v-if="item.poster" :src="item.poster" cover
            /></v-avatar>
          </template>
        </v-list-item>
      </v-list>
    </template>
    <SessionDetailDialog
      :session="detail"
      :terminable="detail?.terminateId !== null && detail?.terminateId !== undefined"
      :terminate-id="detail?.terminateId ?? null"
      :rating-source="detail?.ratingSource ?? null"
      @close="detail = null"
    />
    <PlayDetailDialog :play="play" @close="play = null" />
  </DashCard>
</template>
