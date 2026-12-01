<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Files d'attente Radarr et Sonarr (P5d.1, V21) : téléchargements de toutes
// les instances activées, problèmes d'abord, relus toutes les 10 s ; titre
// vers la fiche, progression et état, puis un lien vers l'onglet « File
// d'attente » de chaque instance. Par ligne, « Actualiser et scanner » et
// « Gérer l'import » (`QueueRowActions`) ; une ligne à problème (import
// bloqué, avertissement, erreur) montre son motif. « Actualiser la liste »
// demande aux instances de relire leurs clients puis relit les files.
import { msDownload, msRefresh } from '../../../components/symbols';
import { useQueryClient } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useSessionStore } from '../../../app/stores/session';
import { QUEUE_STATE_COLORS, type DashboardQueueRow } from '../dashboard-queue';
import { useDashboardQueue } from '../use-dashboard-queue';
import QueueItemDialog from '../QueueItemDialog.vue';
import QueueRowActions from '../QueueRowActions.vue';
import { reloadQueues } from '../queue-reload';
import DashCard from './DashCard.vue';

const { t } = useI18n();
const session = useSessionStore();
const queryClient = useQueryClient();
const MAX_SHOWN = 8;

const { instances, loading, rows } = useDashboardQueue();
const multiple = computed(() => instances.value.length > 1);

// « Actualiser la liste » : les instances relisent leurs clients, puis les files.
const reloading = ref(false);
async function reload(): Promise<void> {
  reloading.value = true;
  try {
    await reloadQueues(queryClient, instances.value, (target) =>
      session.can(target.service, target.slug, 'write'),
    );
  } finally {
    reloading.value = false;
  }
}

/** Premier motif donné par l'instance, affiché sous une ligne à problème. */
function firstReason(row: DashboardQueueRow): string | null {
  for (const message of row.item.statusMessages) {
    const text = message.messages.find((line) => line.trim() !== '') ?? message.title;
    if (text.trim() !== '') return text;
  }
  return null;
}

// Ligne gérée : gardée à part, la ligne peut quitter la file pendant la gestion.
const managed = ref<DashboardQueueRow | null>(null);
const manageOpen = ref(false);
function manage(row: DashboardQueueRow): void {
  managed.value = row;
  manageOpen.value = true;
}
</script>

<template>
  <DashCard
    :title="t('dashboard.queue.title')"
    :icon="msDownload"
    :loading="loading"
    data-test="card-queue"
  >
    <template #append>
      <v-chip
        v-if="rows.length > 0"
        size="small"
        color="service"
        variant="tonal"
        data-test="queue-total"
        >{{ rows.length }}</v-chip
      >
      <v-btn
        :icon="msRefresh"
        size="small"
        variant="text"
        :loading="reloading"
        :title="t('dashboard.queue.reload')"
        :aria-label="t('dashboard.queue.reload')"
        data-test="queue-reload"
        @click="reload"
      />
    </template>
    <p
      v-if="!loading && rows.length === 0"
      class="dash-card__empty text-body-medium text-muted py-2"
    >
      {{ t('dashboard.queue.empty') }}
    </p>
    <v-list v-else density="compact" class="py-0 bg-transparent">
      <v-list-item
        v-for="row in rows.slice(0, MAX_SHOWN)"
        :key="row.key"
        class="px-0"
        data-test="dashboard-queue-row"
        :data-manageable="row.manageable || undefined"
      >
        <v-list-item-title class="font-weight-medium">
          <router-link
            v-if="row.to"
            :to="row.to"
            class="queue-link"
            data-test="dashboard-queue-open"
            >{{ row.title }}</router-link><template v-else>{{ row.title }}</template>
        </v-list-item-title>
        <v-list-item-subtitle>
          {{ [row.detail, multiple ? row.instance : null].filter(Boolean).join(' · ') }}
        </v-list-item-subtitle>
        <div
          v-if="row.manageable && firstReason(row)"
          class="text-body-small text-warning queue-reason"
          data-test="dashboard-queue-reason"
        >
          {{ firstReason(row) }}
        </div>
        <div class="d-flex align-center ga-2 mt-1">
          <v-progress-linear
            :model-value="row.progress"
            :color="QUEUE_STATE_COLORS[row.state]"
            :indeterminate="row.state === 'importing'"
            height="5"
            rounded
            :aria-label="t('dashboard.queue.progress', { title: row.title })"
          />
          <span class="text-body-small text-no-wrap">{{ row.progress }} %</span>
        </div>
        <template #append>
          <div class="queue-append">
            <v-chip
              size="x-small"
              variant="tonal"
              :color="QUEUE_STATE_COLORS[row.state]"
              class="ms-2"
              >{{ t(`dashboard.queue.state.${row.state}`) }}</v-chip
            >
            <QueueRowActions :row="row" @manage="manage" />
          </div>
        </template>
      </v-list-item>
    </v-list>
    <p v-if="rows.length > MAX_SHOWN" class="text-body-small text-muted mt-1">
      {{ t('dashboard.queue.more', { count: rows.length - MAX_SHOWN }) }}
    </p>
    <div class="d-flex flex-wrap ga-1 mt-2">
      <v-btn
        v-for="source in instances"
        :key="`${source.service}-${source.slug}`"
        :to="{
          name: source.service === 'radarr' ? 'radarr-queue' : 'sonarr-queue',
          params: { slug: source.slug },
        }"
        variant="text"
        size="small"
        data-test="dashboard-queue-link"
        >{{ t('dashboard.queue.open', { instance: source.instance }) }}</v-btn
      >
    </div>
    <QueueItemDialog v-if="managed" v-model="manageOpen" :row="managed" />
  </DashCard>
</template>

<style scoped>
.queue-link {
  color: inherit;
  text-decoration: none;
}
.queue-link:hover,
.queue-link:focus-visible {
  text-decoration: underline;
}
.queue-append {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: flex-end;
}
@media (max-width: 599px) {
  /* Sur mobile, l'état au-dessus des boutons pour garder la place au titre. */
  .queue-append {
    flex-direction: column;
    align-items: flex-end;
  }
}
.queue-reason {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
