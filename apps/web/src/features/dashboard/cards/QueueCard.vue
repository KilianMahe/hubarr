<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Files d'attente Radarr et Sonarr (P5d.1, V21) : téléchargements de toutes
// les instances activées, problèmes d'abord, relus toutes les 10 s ; titre
// vers la fiche, progression et état, puis un lien vers l'onglet « File
// d'attente » de chaque instance. Par ligne, « Actualiser et scanner » et
// « Gérer l'import » (`QueueRowActions`) ; une ligne à problème (import
// bloqué, avertissement, erreur) montre son motif. « Actualiser la liste »
// demande aux instances de relire leurs clients puis relit les files.
// Case d'une rangée (design/cinema/DESIGN.md §4, `useWidgetSize` ; S et M sur
// mobile) : anneau de la progression moyenne et nombre d'éléments en Sora 22 ;
// les lignes et leurs actions reviennent dès que la case grandit, autant que la
// case en contient (`v-fit`), le reste compté sous la liste. En S sur mobile
// (#373), rendu de Demandes : variante accent, nombre d'éléments en Sora 40
// (`CardCount`) avec la progression moyenne, et la flèche du titre vers la
// file de l'instance du premier élément (problèmes d'abord).
// Livres audio (#539) : les téléchargements de la chaîne, mêlés aux autres
// dans l'ordre de la file, en lecture seule (titre vers la fiche du tome ou
// l'onglet « File d'attente » d'Audible, où sont les actions), et un lien vers
// cet onglet ; le widget s'affiche aussi avec cette seule chaîne.
import { msDownload, msRefresh } from '../../../components/symbols';
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useSessionStore } from '../../../app/stores/session';
import { audiobookQueueOptions } from '../../audible/audiobook-queue';
import { dashboardApi } from '../dashboard-api';
import {
  AUDIOBOOK_QUEUE_LOCATION,
  QUEUE_STATE_COLORS,
  queueCardEntries,
  type DashboardQueueRow,
} from '../dashboard-queue';
import { useDashboardQueue } from '../use-dashboard-queue';
import QueueItemDialog from '../QueueItemDialog.vue';
import QueueRowActions from '../QueueRowActions.vue';
import { reloadQueues } from '../queue-reload';
import { vFit } from '../../../app/fit';
import { isOneRow, useWidgetSize } from '../widget-size';
import CardCount from './CardCount.vue';
import DashCard from './DashCard.vue';

const { t } = useI18n();
const session = useSessionStore();
const queryClient = useQueryClient();
const MAX_SHOWN = 8;

const { instances, loading: arrLoading, rows } = useDashboardQueue();
// Données de la page, déjà lues par l'accueil (aucune nouvelle lecture ici).
const page = useQuery({
  queryKey: ['dashboard', 'page'],
  queryFn: ({ signal }) => dashboardApi.page(signal),
  enabled: false,
});
const audiobooks = computed(() => page.data.value?.configured.audiobooks === true);
const audiobookQueue = useQuery(audiobookQueueOptions(audiobooks));
const loading = computed(
  () => arrLoading.value || (audiobooks.value && audiobookQueue.isPending.value),
);
/** Lignes Radarr, Sonarr et Livres audio, problèmes d'abord. */
const entries = computed(() =>
  queueCardEntries(rows.value, audiobooks.value ? (audiobookQueue.data.value?.items ?? []) : []),
);
const size = useWidgetSize();
const compact = computed(() => isOneRow(size.value));
/** Taille S sur mobile : compteur en variante accent, flèche vers la file. */
const tile = computed(() => size.value?.mobile === true && size.value.m === 's');
/** File d'attente du premier élément (problèmes d'abord), sinon de la première instance. */
const target = computed(() => {
  const first = entries.value[0];
  if (first?.kind === 'audiobook' || (first === undefined && instances.value.length === 0)) {
    return audiobooks.value
      ? { to: AUDIOBOOK_QUEUE_LOCATION, label: t('dashboard.queue.open_audiobooks') }
      : null;
  }
  const source = first?.row ?? instances.value[0];
  if (source === undefined) return null;
  const name = source.service === 'radarr' ? 'radarr-queue' : 'sonarr-queue';
  return {
    to: { name, params: { slug: source.slug } },
    label: t('dashboard.queue.open', { instance: source.instance }),
  };
});
/** Lignes masquées faute de place (`v-fit`). */
const unfit = ref(0);
const more = computed(() => Math.max(0, entries.value.length - MAX_SHOWN) + unfit.value);
/** Progression moyenne des éléments (%), pour l'anneau de la case compacte. */
const average = computed(() =>
  entries.value.length === 0
    ? 0
    : Math.round(
        entries.value.reduce((sum, entry) => sum + entry.progress, 0) / entries.value.length,
      ),
);
// Anneau de 56 px : rayon 22, trait de 7 (viewBox 56).
const RING_RADIUS = 22;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;
const multiple = computed(() => instances.value.length > 1);

// « Actualiser la liste » : les instances relisent leurs clients, puis les files.
const reloading = ref(false);
async function reload(): Promise<void> {
  reloading.value = true;
  try {
    await Promise.all([
      reloadQueues(queryClient, instances.value, (target) =>
        session.can(target.service, target.slug, 'write'),
      ),
      audiobooks.value ? audiobookQueue.refetch() : null,
    ]);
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
    :to="tile ? target?.to : undefined"
    :link-label="tile ? target?.label : undefined"
    :accent="tile"
    data-test="card-queue"
  >
    <template #append>
      <v-chip
        v-if="entries.length > 0 && !compact"
        size="small"
        color="service"
        variant="tonal"
        data-test="queue-total"
        >{{ entries.length }}</v-chip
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
    <CardCount
      v-if="tile && !loading"
      :count="entries.length"
      count-test="queue-total"
      data-test="queue-tile"
      >{{ t('dashboard.queue.in_progress', { count: entries.length })
      }}<span
        v-if="entries.length > 0"
        :title="t('dashboard.queue.average', { percent: average })"
        data-test="queue-average"
      >
        · {{ t('dashboard.queue.percent', { percent: average }) }}</span
      ></CardCount
    >
    <p
      v-else-if="!loading && entries.length === 0"
      class="dash-card__empty text-body-medium text-muted py-2"
    >
      {{ t('dashboard.queue.empty') }}
    </p>
    <div v-else-if="compact && !tile" class="queue-mini" data-test="queue-mini">
      <svg
        class="queue-mini__ring"
        viewBox="0 0 56 56"
        role="img"
        :aria-label="t('dashboard.queue.average', { percent: average })"
      >
        <circle cx="28" cy="28" :r="RING_RADIUS" class="queue-mini__track" />
        <circle
          cx="28"
          cy="28"
          :r="RING_RADIUS"
          class="queue-mini__arc"
          :stroke-dasharray="`${(average / 100) * RING_LENGTH} ${RING_LENGTH}`"
        />
      </svg>
      <p class="ma-0">
        <span class="d-block hb-figure" data-test="queue-total">{{ entries.length }}</span>
        <span class="queue-mini__caption">{{
          t('dashboard.queue.in_progress', { count: entries.length })
        }}</span>
      </p>
    </div>
    <v-list
      v-else-if="!tile"
      v-fit.floor="(hidden: number) => (unfit = hidden)"
      density="compact"
      class="py-0 bg-transparent"
    >
      <template v-for="entry in entries.slice(0, MAX_SHOWN)" :key="entry.key">
        <v-list-item
          v-if="entry.kind === 'audiobook'"
          class="px-0"
          data-test="dashboard-queue-row"
          data-kind="audiobook"
        >
          <v-list-item-title class="font-weight-medium">
            <router-link :to="entry.row.to" class="queue-link" data-test="dashboard-queue-open">{{
              entry.row.title
            }}</router-link>
          </v-list-item-title>
          <v-list-item-subtitle>
            {{ [entry.row.detail, t('dashboard.queue.audiobooks')].join(' · ') }}
          </v-list-item-subtitle>
          <div
            v-if="entry.row.reasonKey"
            class="text-body-small text-warning queue-reason"
            data-test="dashboard-queue-reason"
          >
            {{ t(entry.row.reasonKey) }}
          </div>
          <div class="d-flex align-center ga-2 mt-1">
            <v-progress-linear
              :model-value="entry.row.progress"
              :color="QUEUE_STATE_COLORS[entry.row.state]"
              :indeterminate="entry.row.state === 'importing'"
              height="5"
              rounded
              :aria-label="t('dashboard.queue.progress', { title: entry.row.title })"
            />
            <span class="text-body-small text-no-wrap">{{ entry.row.progress }} %</span>
          </div>
          <template #append>
            <div class="queue-append">
              <v-chip
                size="x-small"
                variant="tonal"
                :color="QUEUE_STATE_COLORS[entry.row.state]"
                class="ms-2"
                >{{ t(`dashboard.queue.state.${entry.row.state}`) }}</v-chip
              >
            </div>
          </template>
        </v-list-item>
        <v-list-item
          v-else
          class="px-0"
          data-test="dashboard-queue-row"
          :data-manageable="entry.row.manageable || undefined"
        >
          <v-list-item-title class="font-weight-medium">
            <router-link
              v-if="entry.row.to"
              :to="entry.row.to"
              class="queue-link"
              data-test="dashboard-queue-open"
              >{{ entry.row.title }}</router-link><template v-else>{{ entry.row.title }}</template>
          </v-list-item-title>
          <v-list-item-subtitle>
            {{
              [entry.row.detail, multiple ? entry.row.instance : null].filter(Boolean).join(' · ')
            }}
          </v-list-item-subtitle>
          <div
            v-if="entry.row.manageable && firstReason(entry.row)"
            class="text-body-small text-warning queue-reason"
            data-test="dashboard-queue-reason"
          >
            {{ firstReason(entry.row) }}
          </div>
          <div class="d-flex align-center ga-2 mt-1">
            <v-progress-linear
              :model-value="entry.row.progress"
              :color="QUEUE_STATE_COLORS[entry.row.state]"
              :indeterminate="entry.row.state === 'importing'"
              height="5"
              rounded
              :aria-label="t('dashboard.queue.progress', { title: entry.row.title })"
            />
            <span class="text-body-small text-no-wrap">{{ entry.row.progress }} %</span>
          </div>
          <template #append>
            <div class="queue-append">
              <v-chip
                size="x-small"
                variant="tonal"
                :color="QUEUE_STATE_COLORS[entry.row.state]"
                class="ms-2"
                >{{ t(`dashboard.queue.state.${entry.row.state}`) }}</v-chip
              >
              <QueueRowActions :row="entry.row" @manage="manage" />
            </div>
          </template>
        </v-list-item>
      </template>
    </v-list>
    <p
      v-if="more > 0 && !compact"
      class="text-body-small text-muted mt-1"
      data-test="dashboard-queue-more"
    >
      {{ t('dashboard.queue.more', { count: more }) }}
    </p>
    <div v-if="!compact" class="d-flex flex-wrap ga-1 mt-2">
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
      <v-btn
        v-if="audiobooks"
        :to="AUDIOBOOK_QUEUE_LOCATION"
        variant="text"
        size="small"
        data-test="dashboard-queue-link-audiobooks"
        >{{ t('dashboard.queue.open_audiobooks') }}</v-btn
      >
    </div>
    <QueueItemDialog v-if="managed" v-model="manageOpen" :row="managed" />
  </DashCard>
</template>

<style scoped>
.queue-mini {
  display: flex;
  flex: 1 1 auto;
  align-items: flex-end;
  gap: 12px;
}
.queue-mini__ring {
  flex: none;
  width: 56px;
  height: 56px;
  transform: rotate(-90deg);
}
.queue-mini__track,
.queue-mini__arc {
  fill: none;
  stroke-width: 7;
}
.queue-mini__track {
  stroke: rgb(var(--v-theme-track));
}
.queue-mini__arc {
  stroke: rgb(var(--v-theme-primary));
  stroke-linecap: round;
}
.queue-mini__caption {
  color: rgb(var(--v-theme-muted));
  font-size: 12px;
}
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
