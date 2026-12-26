<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// File d'attente de la page Séries (`#queue-card` de `series.html.twig`) :
// repliée, masquée si vide, compteur ; relue toutes les 2 s (suspendue onglet
// caché), `RefreshMonitoredDownloads` un tour sur trois. Ligne : série et
// épisode, qualité, progression, statut et premier message ; « Actualiser et
// scanner » la série et « Gérer l'import » (import manuel détaillé, retrait ;
// `QueueRowActions`), forcer le téléchargement (délai, file), supprimer
// (client, sans liste de blocage). Pas d'action groupée.
// `standalone` (onglet « File d'attente », P5c.6, V18) : toujours dépliée,
// affichée même vide.
import type { SeriesQueueItem } from '@hubarr/shared';
import { msClose, msDownload, msKeyboardArrowDown } from '../../components/symbols';
import { useQuery } from '@tanstack/vue-query';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import EmptyState from '../../components/EmptyState.vue';
import { mediaDetailLocation } from '../../app/media-links';
import QueueItemDialog from '../dashboard/QueueItemDialog.vue';
import QueueRowActions from '../dashboard/QueueRowActions.vue';
import { queueRow, type DashboardQueueRow } from '../dashboard/dashboard-queue';
import { queueActions, queueProgress } from '../movies/queue';
import { seriesSize } from './library';
import { seriesApi, seriesKeys } from './series-api';
import {
  SERIES_QUEUE_POLL_MS,
  SERIES_QUEUE_REFRESH_EVERY,
  SERIES_QUEUE_TONE_COLORS,
  seriesIdsOf,
  seriesLeftQueue,
  seriesQueueTone,
  statusMessagesText,
} from './series-queue';
import { useLiveQuery } from '../../app/live';
import { vWrite } from '../../app/access';

const props = defineProps<{ slug: string; standalone?: boolean }>();
const emit = defineEmits<{
  /** Séries sorties de la file (importées) : la bibliothèque doit être relue. */
  left: [seriesIds: number[]];
  /** Bilan à afficher dans la bannière de la page. */
  notice: [type: 'success' | 'warning' | 'error', text: string];
}>();
const { t } = useI18n();

let tick = 0;
const queue = useQuery({
  queryKey: computed(() => seriesKeys.queue(props.slug)),
  queryFn: async ({ signal }) => {
    tick += 1;
    // Sonarr relit ses clients de téléchargement toutes les 6 s (l'original : minuteur à part).
    if (tick % SERIES_QUEUE_REFRESH_EVERY === 0)
      void seriesApi.queueRefresh(props.slug).catch(() => undefined);
    return seriesApi.queue(props.slug, signal);
  },
  refetchInterval: useLiveQuery({
    topic: () => `queue.sonarr.${props.slug}`,
    queryKey: () => seriesKeys.queue(props.slug),
    fallbackMs: SERIES_QUEUE_POLL_MS,
    family: 'downloads',
  }),
  retry: false,
});
const items = computed<SeriesQueueItem[]>(() => queue.data.value ?? []);
const expanded = ref(props.standalone);

let previous: Set<number> | null = null;
watch(items, (list) => {
  if (previous !== null) {
    const left = seriesLeftQueue(previous, list);
    if (left.length > 0) emit('left', left);
  }
  previous = seriesIdsOf(list);
});

const busy = ref<Record<string, boolean>>({});
const refetch = () => queue.refetch();

async function grab(item: SeriesQueueItem): Promise<void> {
  if (item.id === null) return;
  busy.value = { ...busy.value, [`grab${item.id}`]: true };
  try {
    await seriesApi.queueGrab(props.slug, item.id);
    await refetch();
  } catch {
    emit('notice', 'error', t('media.series.queue.error'));
  } finally {
    busy.value = { ...busy.value, [`grab${item.id}`]: false };
  }
}

// La cible survit à la fermeture du dialogue, qui précède l'émission de `confirm`.
const toDelete = ref<SeriesQueueItem | null>(null);
const deleteOpen = ref(false);
function askDelete(item: SeriesQueueItem): void {
  toDelete.value = item;
  deleteOpen.value = true;
}
async function confirmDelete(): Promise<void> {
  const item = toDelete.value;
  if (item?.id === null || item?.id === undefined) return;
  try {
    await seriesApi.queueDelete(props.slug, item.id, { removeFromClient: true, blocklist: false });
    await refetch();
  } catch {
    emit('notice', 'error', t('media.series.queue.error'));
  }
}

// Gestion de l'import : la ligne survit à la fermeture (animation du dialogue).
const managed = ref<DashboardQueueRow | null>(null);
const manageOpen = ref(false);
function manage(row: DashboardQueueRow): void {
  managed.value = row;
  manageOpen.value = true;
}

function statusLabel(item: SeriesQueueItem): string {
  return item.trackedState === 'importing'
    ? t('media.series.queue.status_import')
    : item.status || '—';
}
</script>

<template>
  <v-card
    v-if="items.length > 0 || standalone"
    variant="flat"
    border
    class="mb-3"
    data-test="series-queue"
  >
    <EmptyState
      v-if="standalone && items.length === 0 && !queue.isPending.value"
      inline
      :title="t('media.queue_page.empty')"
    />
    <button
      v-if="!standalone"
      type="button"
      class="series-queue__header"
      :aria-expanded="expanded"
      data-test="series-queue-toggle"
      @click="expanded = !expanded"
    >
      <v-icon
        :icon="msKeyboardArrowDown"
        size="18"
        class="series-queue__chevron"
        :class="{ 'series-queue__chevron--open': expanded }"
      />
      <v-icon :icon="msDownload" size="18" />
      <span class="text-title-small">{{ t('media.series.queue.title') }}</span>
      <v-chip size="x-small" color="service" variant="flat" data-test="series-queue-count">{{
        items.length
      }}</v-chip>
    </button>
    <template v-if="expanded && items.length > 0">
      <v-table density="compact" class="series-queue__table">
        <thead>
          <tr>
            <th>{{ t('media.series.queue.col_series_episode') }}</th>
            <th>{{ t('media.series.queue.col_quality') }}</th>
            <th>{{ t('media.series.queue.col_progress') }}</th>
            <th>{{ t('media.series.queue.col_status') }}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          <tr v-for="(item, index) in items" :key="item.id ?? index" data-test="series-queue-row">
            <td class="series-queue__title">
              <router-link
                v-if="item.seriesId !== null"
                :to="mediaDetailLocation('sonarr', slug, item.seriesId)"
                class="font-weight-medium series-queue__link"
                :title="t('media.queue_page.open_series')"
                data-test="series-queue-open"
                >{{ item.seriesTitle }}</router-link
              >
              <div v-else class="font-weight-medium">{{ item.seriesTitle }}</div>
              <div class="text-body-small text-muted">{{ item.episode }}</div>
            </td>
            <td class="series-queue__quality">
              <v-chip size="x-small" label variant="tonal" color="info">{{ item.quality }}</v-chip>
            </td>
            <td class="series-queue__progress">
              <div class="d-flex align-center ga-2">
                <v-progress-linear
                  :model-value="queueProgress(item)"
                  color="service"
                  height="6"
                  rounded
                />
                <span class="text-body-small text-muted">{{ queueProgress(item) }}%</span>
              </div>
              <div class="text-body-small text-muted">
                {{ seriesSize(t, item.size - item.sizeleft) }} / {{ seriesSize(t, item.size) }}
              </div>
            </td>
            <td class="series-queue__status">
              <v-chip
                size="x-small"
                label
                variant="tonal"
                :color="SERIES_QUEUE_TONE_COLORS[seriesQueueTone(item)]"
                >{{ statusLabel(item) }}</v-chip
              >
              <div
                v-if="item.statusMessages.length > 0"
                class="text-body-small text-error series-queue__message"
                :title="statusMessagesText(item)"
              >
                {{ item.statusMessages[0]?.title || item.statusMessages[0]?.messages[0] }}
              </div>
            </td>
            <td class="text-end text-no-wrap series-queue__actions">
              <QueueRowActions :row="queueRow('sonarr', slug, '', item)" @manage="manage" />
              <v-btn
                v-if="queueActions(item).grab"
                v-write
                :icon="msDownload"
                size="small"
                variant="text"
                color="success"
                :loading="busy[`grab${item.id}`]"
                :aria-label="t('media.series.queue.force_download')"
                :title="t('media.series.queue.force_download')"
                data-test="series-queue-grab"
                @click="grab(item)"
              />
              <v-btn
                v-write
                :icon="msClose"
                size="small"
                variant="text"
                color="error"
                :aria-label="t('media.series.queue.delete_from_queue')"
                :title="t('media.series.queue.delete_from_queue')"
                data-test="series-queue-delete"
                @click="askDelete(item)"
              />
            </td>
          </tr>
        </tbody>
      </v-table>
    </template>
    <QueueItemDialog v-if="managed" v-model="manageOpen" :row="managed" in-queue />
    <ConfirmDialog
      v-model="deleteOpen"
      :message="t('media.series.queue.confirm_delete')"
      @confirm="confirmDelete"
    />
  </v-card>
</template>

<style scoped>
.series-queue__link {
  color: inherit;
  text-decoration: none;
}
.series-queue__link:hover,
.series-queue__link:focus-visible {
  text-decoration: underline;
}
.series-queue__header {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 10px 16px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
  text-align: left;
}
.series-queue__chevron {
  transition: transform 0.2s;
  transform: rotate(-90deg);
}
.series-queue__chevron--open {
  transform: rotate(0deg);
}
.series-queue__progress {
  min-width: 140px;
}
.series-queue__message {
  max-width: 250px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* Mobile : chaque ligne devient une carte (titre et actions, qualité et
   statut, progression) pour que le titre garde toute la largeur. */
@media (max-width: 599px) {
  .series-queue__table thead {
    display: none;
  }
  .series-queue__table table,
  .series-queue__table tbody {
    display: block;
  }
  .series-queue__table tbody tr {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    grid-template-areas:
      'title title actions'
      'quality status status'
      'progress progress progress';
    align-items: center;
    gap: 6px 8px;
    padding: 10px 16px;
    border-bottom: thin solid rgba(var(--v-border-color), var(--v-border-opacity));
  }
  .series-queue__table tbody tr:last-child {
    border-bottom: 0;
  }
  .series-queue__table tbody td {
    height: auto;
    padding: 0;
    border-bottom: 0;
    min-width: 0;
  }
  .series-queue__title {
    grid-area: title;
    overflow-wrap: anywhere;
  }
  .series-queue__quality {
    grid-area: quality;
  }
  .series-queue__status {
    grid-area: status;
  }
  .series-queue__status .series-queue__message {
    max-width: none;
  }
  .series-queue__table .series-queue__progress {
    grid-area: progress;
    min-width: 0;
  }
  .series-queue__actions {
    grid-area: actions;
    align-self: start;
  }
}
</style>
