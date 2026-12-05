<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglet « File d'attente » d'une instance Lidarr (lot 35) : albums en
// téléchargement ou en cours d'import (avancement, temps restant, client,
// qualité, messages), relus toutes les 10 s ; une ligne ouvre la fiche de
// l'album ; suppression avec retrait du client et liste de blocage.
import type { MusicQueueItem } from '@hubarr/shared';
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { vWrite } from '../../app/access';
import { notifyError } from '../../app/api/error-toast';
import { useFormat } from '../../app/format';
import { useNotifyStore } from '../../app/stores/notify';
import EmptyState from '../../components/EmptyState.vue';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import ProgressRow from '../../components/ds/ProgressRow.vue';
import { msDelete, msDownload, msWarning } from '../../components/symbols';
import { queueState } from '../movies/queue';
import { useRoutePage } from '../movies/useRoutePage';
import LidarrNav from './LidarrNav.vue';
import { musicApi, musicKeys } from './music-api';

const QUEUE_POLL_MS = 10_000;

const { t } = useI18n();
const { slug } = useRoutePage();
const queryClient = useQueryClient();
const notify = useNotifyStore();
const format = useFormat();

const queue = useQuery({
  queryKey: () => musicKeys.queue(slug.value),
  queryFn: ({ signal }) => musicApi.queue(slug.value, signal),
  refetchInterval: QUEUE_POLL_MS,
  retry: false,
});

function albumTo(item: MusicQueueItem) {
  return item.albumId === null
    ? undefined
    : { name: 'lidarr-album', params: { slug: slug.value, id: String(item.albumId) } };
}
function stateOf(item: MusicQueueItem) {
  return queueState(
    {
      trackedState: item.trackedDownloadState ?? '',
      trackedStatus: item.trackedDownloadStatus ?? '',
      status: item.status,
    },
    false,
  );
}
function warned(item: MusicQueueItem): boolean {
  const state = stateOf(item);
  return state === 'warning' || state === 'error' || state === 'blocked';
}
/** État affiché (libellés de la file Radarr). */
function statusLabel(item: MusicQueueItem): string {
  const state = stateOf(item);
  if (state === 'warning') return t('media.films.queue.status_warning_prefix') + item.status;
  if (state === 'error') return t('media.films.queue.status_error_prefix') + item.status;
  return state === 'other' ? item.status : t(`media.films.queue.status_${state}`);
}

const target = ref<MusicQueueItem | null>(null);
const options = reactive({ removeFromClient: false, blocklist: false });
const removing = ref(false);
function askRemove(item: MusicQueueItem): void {
  Object.assign(options, { removeFromClient: false, blocklist: false });
  target.value = item;
}
async function confirmRemove(): Promise<void> {
  const item = target.value;
  if (item === null) return;
  removing.value = true;
  try {
    await musicApi.queueDelete(slug.value, item.id, { ...options });
    target.value = null;
    await queryClient.invalidateQueries({ queryKey: musicKeys.queue(slug.value) });
  } catch (error) {
    notifyError(notify, error, t, 'music.errors.action');
  } finally {
    removing.value = false;
  }
}
</script>

<template>
  <v-container fluid data-test="lidarr-queue-page">
    <ServiceDownBanner service="lidarr" :instance="slug" />
    <LidarrNav
      :subtitle="
        queue.data.value ? t('music.queue.count', { count: queue.data.value.total }) : null
      "
    />
    <v-progress-linear v-if="queue.isPending.value" indeterminate color="service" />
    <EmptyState
      v-else-if="queue.isError.value"
      :icon="msWarning"
      :title="t('error.generic.message')"
    >
      <v-btn variant="tonal" @click="queue.refetch()">{{ t('common.action.retry') }}</v-btn>
    </EmptyState>
    <EmptyState
      v-else-if="(queue.data.value?.items ?? []).length === 0"
      :icon="msDownload"
      :title="t('music.queue.empty')"
    />
    <v-card v-else variant="flat" border>
      <v-list class="py-0" lines="three">
        <v-list-item
          v-for="item in queue.data.value?.items ?? []"
          :key="item.id"
          :to="albumTo(item)"
          data-test="music-queue-item"
        >
          <v-list-item-title class="font-weight-medium">
            {{ item.albumTitle ?? item.title }}
          </v-list-item-title>
          <v-list-item-subtitle v-if="item.artistName">{{ item.artistName }}</v-list-item-subtitle>
          <ProgressRow
            :value="item.progress"
            :color="warned(item) ? 'warning' : 'service'"
            class="mt-1"
          >
            <span>{{ statusLabel(item) }}</span>
            <span v-if="item.timeleft">{{ item.timeleft }}</span>
            <span
              >{{ format.bytes(item.size - item.sizeleft) }} / {{ format.bytes(item.size) }}</span
            >
            <span v-if="item.downloadClient">{{ item.downloadClient }}</span>
            <span v-if="item.quality">{{ item.quality }}</span>
          </ProgressRow>
          <div
            v-for="message in item.errorMessage
              ? [item.errorMessage, ...item.statusMessages]
              : item.statusMessages"
            :key="message"
            class="text-body-small text-warning mt-1"
          >
            {{ message }}
          </div>
          <template #append>
            <v-btn
              v-write
              :icon="msDelete"
              size="small"
              variant="text"
              color="error"
              :aria-label="t('media.films.queue.action_delete')"
              :title="t('media.films.queue.action_delete')"
              data-test="music-queue-delete"
              @click.prevent.stop="askRemove(item)"
            />
          </template>
        </v-list-item>
      </v-list>
    </v-card>

    <ResponsiveDialog
      :model-value="target !== null"
      :title="t('media.films.queue.action_delete')"
      title-color="error"
      :max-width="480"
      @update:model-value="(value: boolean) => !value && (target = null)"
    >
      <p v-if="target" class="text-body-medium mb-2">
        {{ t('media.films.queue.delete_msg', { title: target.albumTitle ?? target.title }) }}
      </p>
      <v-checkbox
        v-model="options.removeFromClient"
        :label="t('media.films.queue.delete_remove_client')"
        density="compact"
        hide-details
      />
      <v-checkbox
        v-model="options.blocklist"
        :label="t('media.films.queue.delete_blocklist')"
        density="compact"
        hide-details
      />
      <template #actions>
        <v-btn variant="text" @click="target = null">{{
          t('media.films.queue.delete_cancel')
        }}</v-btn>
        <v-btn
          color="error"
          variant="flat"
          :loading="removing"
          data-test="music-queue-delete-confirm"
          @click="confirmRemove"
          >{{ t('media.films.queue.delete_confirm') }}</v-btn
        >
      </template>
    </ResponsiveDialog>
  </v-container>
</template>
