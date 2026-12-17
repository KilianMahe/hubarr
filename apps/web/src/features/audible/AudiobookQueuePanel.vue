<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglet « File d'attente » de la page Audible (#539), d'après les files
// Radarr et Sonarr : téléchargements de la chaîne « Livres audio » en cours,
// finis en attente de l'import dans BookOrbit, en import, et problèmes
// (d'abord). Liste en carte Cinéma (design/cinema/DESIGN.md §4 bis) : par
// ligne, couverture, titre vers la fiche du tome (si le compte le suit),
// série, version et client ; progression, taille, vitesse et temps restant ;
// état en puce ; motif d'un problème. « Retirer » (écriture sur le client)
// ouvre les choix sous la ligne : supprimer aussi les fichiers, retirer, ou
// retirer et chercher une autre version (recherche automatique, #512).
import type { AudiobookQueueItem } from '@hubarr/shared';
import { computed, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { notifyError } from '../../app/api/error-toast';
import { useFormat } from '../../app/format';
import { serviceLabel } from '../../app/services';
import { useNotifyStore } from '../../app/stores/notify';
import { useSessionStore } from '../../app/stores/session';
import EmptyState from '../../components/EmptyState.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import SubPageHead from '../../components/ds/SubPageHead.vue';
import { msDelete, msDownload, msHeadphones, msWarningFill } from '../../components/symbols';
import { formatEta } from '../usenet/usenet';
import { audibleImageUrl } from './audible-api';
import {
  AUDIOBOOK_QUEUE_COLORS,
  isQueueProblem,
  queueBookLocation,
  queueReasonKey,
  useAudiobookQueue,
  useAudiobookQueueRemove,
} from './audiobook-queue';

const { t } = useI18n();
const format = useFormat();
const notify = useNotifyStore();
const session = useSessionStore();

const queue = useAudiobookQueue();
const items = computed(() => queue.data.value?.items ?? []);
const unreachable = computed(() => queue.data.value?.unreachable ?? []);
const canSearch = computed(() => queue.data.value?.canSearch ?? false);

function subtitle(item: AudiobookQueueItem): string {
  const series =
    item.series === null
      ? null
      : item.series.sequence === null
        ? item.series.name
        : t('audiobooks.queue.series', { name: item.series.name, sequence: item.series.sequence });
  return [series, item.release].filter((part) => part !== null).join(' · ');
}

/** Taille, vitesse et temps restant d'un transfert en cours. */
function transferLine(item: AudiobookQueueItem): string {
  const parts = [serviceLabel(item.client), format.bytes(item.size)];
  if (item.speed !== null && item.speed > 0) parts.push(format.speed(item.speed));
  if (item.eta !== null && item.eta > 0)
    parts.push(t('audiobooks.queue.eta', { eta: formatEta(item.eta) }));
  return parts.join(' · ');
}

function progressLabel(item: AudiobookQueueItem): string {
  if (item.state === 'importing') return t('audiobooks.queue.state.importing');
  if (item.progress === null) return '—';
  return t('audiobooks.queue.percent', { percent: Math.round(item.progress) });
}

function reason(item: AudiobookQueueItem): string | null {
  const key = queueReasonKey(item);
  return key === null ? null : t(key);
}

const canRemove = (item: AudiobookQueueItem) =>
  item.state !== 'importing' && session.can(item.client, null, 'write');

// ── Retrait ─────────────────────────────────────────────────────────────────

const remove = useAudiobookQueueRemove();
const removing = ref<number | null>(null);
const options = reactive({ deleteFiles: false });
const busy = reactive(new Set<number>());

function ask(item: AudiobookQueueItem): void {
  removing.value = removing.value === item.id ? null : item.id;
  options.deleteFiles = false;
}

async function confirm(item: AudiobookQueueItem, search: boolean): Promise<void> {
  removing.value = null;
  busy.add(item.id);
  try {
    const result = await remove.mutateAsync({
      id: item.id,
      deleteFiles: options.deleteFiles,
      search,
    });
    if (!search) notify.success('audiobooks.queue.removed', { title: item.title });
    else if (result.searched > 0)
      notify.success('audiobooks.queue.searching', { title: item.title });
    else notify.info('audiobooks.queue.not_searched', { title: item.title });
  } catch (error) {
    notifyError(notify, error, t, 'audiobooks.queue.remove_failed');
  } finally {
    busy.delete(item.id);
  }
}
</script>

<template>
  <section class="mb-6" data-test="audiobook-queue">
    <SubPageHead :title="t('audiobooks.queue.title')" :count="items.length" />
    <v-alert
      v-if="unreachable.length > 0"
      type="warning"
      variant="tonal"
      density="compact"
      class="mb-3"
      data-test="audiobook-queue-unreachable"
    >
      {{
        t('audiobooks.queue.unreachable', {
          clients: unreachable.map((client) => serviceLabel(client)).join(', '),
        })
      }}
    </v-alert>
    <v-progress-linear v-if="queue.isPending.value" indeterminate color="primary" />
    <EmptyState
      v-else-if="queue.isError.value"
      inline
      :icon="msWarningFill"
      :title="t('error.generic.message')"
    >
      <v-btn variant="tonal" @click="queue.refetch()">{{ t('common.action.retry') }}</v-btn>
    </EmptyState>
    <EmptyState
      v-else-if="items.length === 0"
      inline
      :icon="msDownload"
      :title="t('audiobooks.queue.empty')"
      data-test="audiobook-queue-empty"
    />
    <ul v-else class="hb-list-card">
      <li
        v-for="item in items"
        :key="item.id"
        class="hb-list-card__row audiobook-queue__row"
        data-test="audiobook-queue-item"
        :data-state="item.state"
      >
        <span class="hb-list-card__thumb hb-list-card__thumb--cover" aria-hidden="true">
          <v-img v-if="item.image" :src="audibleImageUrl(item.image) ?? ''" cover />
          <v-icon v-else :icon="msHeadphones" size="22" />
        </span>
        <div class="hb-list-card__main">
          <div class="hb-list-card__title">
            <router-link
              v-if="queueBookLocation(item)"
              :to="queueBookLocation(item)!"
              class="hb-list-card__link audiobook-queue__title"
              data-test="audiobook-queue-open"
              >{{ item.title }}</router-link
            >
            <span v-else class="audiobook-queue__title">{{ item.title }}</span>
            <StatusChip
              :label="t(`audiobooks.queue.state.${item.state}`)"
              :color="AUDIOBOOK_QUEUE_COLORS[item.state]"
              size="x-small"
              data-test="audiobook-queue-state"
            />
          </div>
          <div class="hb-list-card__meta audiobook-queue__release">{{ subtitle(item) }}</div>
          <div
            v-if="isQueueProblem(item) && reason(item)"
            class="text-body-small text-error audiobook-queue__reason"
            data-test="audiobook-queue-reason"
          >
            <v-icon :icon="msWarningFill" size="12" /> {{ reason(item) }}
          </div>
          <div v-if="!isQueueProblem(item)" class="d-flex align-center ga-2 mt-1">
            <v-progress-linear
              :model-value="item.progress ?? 0"
              :color="AUDIOBOOK_QUEUE_COLORS[item.state]"
              :indeterminate="item.state === 'importing'"
              rounded
              height="6"
              :aria-label="t('audiobooks.queue.progress', { title: item.title })"
            />
            <span class="text-body-small text-no-wrap" data-test="audiobook-queue-progress">{{
              progressLabel(item)
            }}</span>
          </div>
          <div class="hb-list-card__meta">{{ transferLine(item) }}</div>
          <div
            v-if="removing === item.id"
            class="audiobook-queue__remove"
            data-test="audiobook-queue-remove-options"
          >
            <span class="text-body-small font-weight-medium">{{
              t('audiobooks.queue.remove_msg', { title: item.title })
            }}</span>
            <v-checkbox
              v-model="options.deleteFiles"
              :label="t('audiobooks.queue.delete_files')"
              density="compact"
              hide-details
              data-test="audiobook-queue-delete-files"
            />
            <div class="d-flex flex-wrap ga-2">
              <v-btn
                size="small"
                color="error"
                variant="flat"
                data-test="audiobook-queue-remove-confirm"
                @click="confirm(item, false)"
                >{{ t('audiobooks.queue.remove') }}</v-btn
              >
              <v-btn
                v-if="canSearch"
                size="small"
                color="primary"
                variant="tonal"
                data-test="audiobook-queue-remove-search"
                @click="confirm(item, true)"
                >{{ t('audiobooks.queue.remove_search') }}</v-btn
              >
              <v-btn size="small" variant="text" @click="removing = null">{{
                t('common.action.cancel')
              }}</v-btn>
            </div>
          </div>
        </div>
        <div v-if="canRemove(item)" class="hb-list-card__actions">
          <v-btn
            :icon="msDelete"
            size="small"
            variant="text"
            color="error"
            :loading="busy.has(item.id)"
            :title="t('audiobooks.queue.remove_open')"
            :aria-label="t('audiobooks.queue.remove_open')"
            :aria-expanded="removing === item.id"
            data-test="audiobook-queue-remove"
            @click="ask(item)"
          />
        </div>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.audiobook-queue__row {
  align-items: flex-start;
}
.audiobook-queue__title,
.audiobook-queue__release {
  overflow-wrap: anywhere;
}
.audiobook-queue__remove {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 16px;
  margin-top: 8px;
  padding: 8px;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.05);
}
</style>
