<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Page Emby (plan des écarts D2), troisième source du sélecteur d'activité :
// lectures en cours (sujet temps réel `activity.emby`, sinon relues toutes
// les 10 s) et derniers ajouts. Une lecture ouvre son détail ; un ajout,
// l'aperçu rapide de sa fiche TMDB quand Emby la connaît.
import { activitySchema, quickLookSchema, type ActivitySession } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { api } from '../../app/api/client';
import { useLiveQuery } from '../../app/live';
import { openQuickLook } from '../../app/overlays';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import PosterTile from '../dashboard/cards/PosterTile.vue';
import { relativeDate } from '../dashboard/dashboard-api';
import MediaRow from '../discover/MediaRow.vue';
import ActivityHeader from './ActivityHeader.vue';
import ActivityPanel from './ActivityPanel.vue';
import SessionDetailDialog from './SessionDetailDialog.vue';
import { NOW_PLAYING_POLL_MS, embyApi } from './activity-api';

const { t } = useI18n();
const activity = useQuery({
  queryKey: ['emby', 'activity'],
  queryFn: ({ signal }) => embyApi.activity(signal),
  refetchInterval: useLiveQuery({
    topic: 'activity.emby',
    queryKey: ['emby', 'activity'],
    mode: 'set',
    map: (data) => activitySchema.parse(data),
    fallbackMs: NOW_PLAYING_POLL_MS,
  }),
  retry: false,
});
const latest = useQuery({
  queryKey: ['emby', 'latest'],
  queryFn: ({ signal }) => embyApi.latest(signal),
  staleTime: 60_000,
  retry: false,
});
const detail = ref<ActivitySession | null>(null);

const ago = (iso: string | null) => {
  const rel = relativeDate(iso, new Date());
  return rel ? t(rel.key, rel.count === undefined ? {} : { count: rel.count }) : '';
};
/** Aperçu rapide d'un élément Emby (épisode : sa série), s'il a une fiche TMDB. */
async function openItem(id: string): Promise<void> {
  try {
    const look = await api.get(`/api/emby/quicklook/${id}`, quickLookSchema);
    if (look.type !== null && look.id !== null) {
      openQuickLook({ kind: 'tmdb', type: look.type, id: look.id });
    }
  } catch {
    // Fiche introuvable : rien à ouvrir.
  }
}
</script>

<template>
  <v-container fluid data-test="emby-page">
    <ServiceDownBanner service="emby" />
    <ActivityHeader current="emby" />
    <ActivityPanel
      :activity="activity.data.value"
      service="emby"
      empty-key="dashboard.emby.empty"
      :title="t('activity.now_playing')"
      class="mb-8"
      @open="(session) => (detail = session)"
    />
    <MediaRow
      v-if="latest.isPending.value || (latest.data.value ?? []).length > 0"
      :title="t('activity.emby.latest')"
      :loading="latest.isPending.value"
      data-test="emby-latest"
    >
      <PosterTile
        v-for="item in latest.data.value ?? []"
        :key="item.id"
        :title="item.seriesName ?? item.title ?? ''"
        :subtitle="
          item.seriesName ? `${item.title ?? ''} · ${ago(item.addedAt)}` : ago(item.addedAt)
        "
        :poster="item.poster"
        :tv="item.mediaType === 'episode'"
        data-test="emby-latest-item"
        @open="openItem(item.id)"
      />
    </MediaRow>
    <SessionDetailDialog :session="detail" @close="detail = null" />
  </v-container>
</template>
