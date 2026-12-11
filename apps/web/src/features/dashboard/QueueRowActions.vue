<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Actions d'une ligne de file d'attente Radarr ou Sonarr (tableau de bord,
// pages « File d'attente ») : « Actualiser et scanner » le film ou la série
// (commande `RefreshMovie` / `RefreshSeries`, qui relit aussi le disque) et
// « Gérer l'import » (dialogue `QueueItemDialog`, ouvert par le parent : un
// seul dialogue par liste). Masquées sans droit d'écriture sur l'instance ;
// la gestion est mise en avant sur une ligne à problème. Le lien vers la page
// de la release sur l'indexeur (#407) reste visible en lecture seule.
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useServiceAccess, vWrite } from '../../app/access';
import { useNotifyStore } from '../../app/stores/notify';
import ReleasePageButton from '../../components/ReleasePageButton.vue';
import { msBuild, msRefresh } from '../../components/symbols';
import { moviesApi } from '../movies/movies-api';
import { seriesApi } from '../series/series-api';
import type { DashboardQueueRow } from './dashboard-queue';

const props = defineProps<{ row: DashboardQueueRow }>();
const emit = defineEmits<{ manage: [row: DashboardQueueRow] }>();
const { t } = useI18n();
const notify = useNotifyStore();
const { canWrite } = useServiceAccess(
  () => props.row.service,
  () => props.row.slug,
);

const refreshing = ref(false);
async function refreshAndScan(): Promise<void> {
  const mediaId = props.row.mediaId;
  if (mediaId === null) return;
  const name = `${t('dashboard.queue.actions.refresh_scan')} · ${props.row.title}`;
  refreshing.value = true;
  try {
    await (props.row.service === 'radarr' ? moviesApi : seriesApi).refresh(props.row.slug, mediaId);
    notify.success('server.command_started', { name });
  } catch {
    notify.error('server.command_error', { name });
  } finally {
    refreshing.value = false;
  }
}
</script>

<template>
  <div class="d-inline-flex align-center" data-test="queue-row-actions">
    <ReleasePageButton
      v-if="row.item.infoUrl"
      :url="row.item.infoUrl"
      :name="row.title"
      data-test="queue-release-page"
    />
    <div v-write="canWrite" class="d-inline-flex align-center">
      <v-btn
        v-if="row.mediaId !== null"
        :icon="msRefresh"
        size="small"
        variant="text"
        :loading="refreshing"
        :title="t('dashboard.queue.actions.refresh_scan_title', { title: row.title })"
        :aria-label="t('dashboard.queue.actions.refresh_scan_title', { title: row.title })"
        data-test="queue-refresh-scan"
        @click.stop.prevent="refreshAndScan"
      />
      <v-btn
        v-if="row.item.id !== null"
        :icon="msBuild"
        size="small"
        variant="text"
        :color="row.manageable ? 'warning' : undefined"
        :title="t('dashboard.queue.manage.open', { title: row.title })"
        :aria-label="t('dashboard.queue.manage.open', { title: row.title })"
        data-test="queue-row-manage"
        @click.stop.prevent="emit('manage', row)"
      />
    </div>
  </div>
</template>
