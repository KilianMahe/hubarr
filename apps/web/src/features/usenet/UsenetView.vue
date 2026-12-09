<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Page d'un client Usenet (`usenet/index.html.twig`, routes n° 598, 600-612) :
// compteurs (en cours, en attente, vitesse, temps restant, espace libre),
// tout mettre en pause / reprendre, limite de vitesse (Mo/s), ajout de NZB
// (URL une par ligne, fichiers `.nzb`), file filtrée, triée et relue toutes
// les 3 s (onglet visible), vues liste/tableau/compacte, sélection et actions
// groupées, fiche d'un téléchargement, historique récent avec « Tout voir ».
//
// Gabarit du client torrent (design/cinema/DESIGN.md §4 bis, `PC-Telechargements`,
// `B2-Telechargements`) : en-tête (Ajouter, tout mettre en pause et tout
// reprendre en ronds), carte de statistiques (débit, compteurs, limite de
// vitesse), panneau des statuts sur PC ou puces sur mobile, recherche de
// 48 px et « Mode sélection », rails de 8 px.
import type { UsenetDownload } from '@hubarr/shared';
import {
  msAdd,
  msCheckBox,
  msClose,
  msDelete,
  msFormatListBulleted,
  msPauseFill,
  msPlayArrowFill,
  msSearch,
  msTable,
  msViewHeadline,
} from '../../components/symbols';
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { useDisplay } from 'vuetify';
import { apiErrorText } from '../../app/api/error-text';
import { useFormat } from '../../app/format';
import { useFabQueryAction, useTopBarSearch } from '../../app/service-chrome';
import { useNotifyStore } from '../../app/stores/notify';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import EmptyState from '../../components/EmptyState.vue';
import BulkActionBar from '../../components/ds/BulkActionBar.vue';
import FilterChips from '../../components/ds/FilterChips.vue';
import FilterPanel from '../../components/ds/FilterPanel.vue';
import FilterPanelGroup from '../../components/ds/FilterPanelGroup.vue';
import PullToRefresh from '../../components/ds/PullToRefresh.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import ViewModeMenu from '../../components/ds/ViewModeMenu.vue';
import type { FilterChipOption, ViewModeOption } from '../../components/ds/types';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import UsenetAddDialog from './UsenetAddDialog.vue';
import UsenetDetailDialog from './UsenetDetailDialog.vue';
import UsenetHistoryList from './UsenetHistoryList.vue';
import {
  USENET_FILTERS,
  USENET_POLL_MS,
  formatEta,
  loadUsenetPrefs,
  nzbgetFailKey,
  saveUsenetPrefs,
  usenetApi,
  usenetKeys,
  visibleQueue,
  type UsenetSort,
} from './usenet';
import { useLiveQuery } from '../../app/live';
import DownloadRail from '../downloads/DownloadRail.vue';
import DownloadStatsCard from '../downloads/DownloadStatsCard.vue';
import DownloadStatsMeta from '../downloads/DownloadStatsMeta.vue';
import { usenetTone } from '../downloads/unified';
import PageHeader from '../../components/ds/PageHeader.vue';
import { vWrite } from '../../app/access';

const route = useRoute();
const i18n = useI18n();
const { t } = i18n;
const format = useFormat();
const notify = useNotifyStore();
const queryClient = useQueryClient();
const client = computed(() => (route.params.client === 'nzbget' ? 'nzbget' : 'sabnzbd'));
const label = computed(() => (client.value === 'nzbget' ? 'NZBGet' : 'SABnzbd'));
const api = computed(() => usenetApi(client.value));
const { smAndDown, mdAndUp, width } = useDisplay();
// Panneau des filtres à gauche à partir de 1600 px (1920 × 1080 des planches) ;
// en dessous, puces au-dessus de la liste, qui garde la largeur de ses colonnes.
const panel = computed(() => width.value >= 1600);

const prefs = reactive(loadUsenetPrefs(client.value));
// Le tableau est réservé au PC : une carte par téléchargement sur mobile.
const viewOptions = computed<ViewModeOption<typeof prefs.view>[]>(() =>
  [
    { value: 'list' as const, icon: msFormatListBulleted, label: t('usenet.view.list_title') },
    { value: 'table' as const, icon: msTable, label: t('usenet.view.table_title') },
    { value: 'compact' as const, icon: msViewHeadline, label: t('usenet.view.compact_title') },
  ].filter((option) => !smAndDown.value || option.value !== 'table'),
);
watch(prefs, () => {
  saveUsenetPrefs(client.value, { ...prefs });
});
const filter = ref('all');
const search = ref('');

const queueInterval = useLiveQuery({
  topic: () => `downloads.usenet.${client.value}`,
  queryKey: () => usenetKeys.queue(client.value),
  fallbackMs: USENET_POLL_MS,
  family: 'downloads',
});
const queue = useQuery({
  queryKey: computed(() => usenetKeys.queue(client.value)),
  queryFn: ({ signal }) => api.value.queue(signal),
  refetchInterval: queueInterval,
  retry: false,
});
const overview = useQuery({
  queryKey: computed(() => usenetKeys.overview(client.value)),
  queryFn: ({ signal }) => api.value.overview(signal),
  retry: false,
});
const items = computed(() =>
  visibleQueue(queue.data.value?.items ?? [], {
    filter: filter.value,
    search: search.value,
    sort: prefs.sort,
    desc: prefs.desc,
  }),
);

// Sélection, réduite aux téléchargements encore présents.
const selected = ref(new Set<string>());
watch(
  () => queue.data.value?.items,
  (list) => {
    const present = new Set((list ?? []).map((item) => item.id));
    selected.value = new Set([...selected.value].filter((id) => present.has(id)));
  },
);
function toggle(id: string): void {
  const next = new Set(selected.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  selected.value = next;
}
// Mode sélection (bouton) : barre d'actions et cases sur mobile.
const selectMode = ref(false);
const selecting = computed(() => selectMode.value || selected.value.size > 0);
function clearSelection(): void {
  selectMode.value = false;
  selected.value = new Set();
}
function toggleSelectMode(): void {
  if (selecting.value) clearSelection();
  else selectMode.value = true;
}
function selectAll(): void {
  selectMode.value = true;
  selected.value = new Set(items.value.map((item) => item.id));
}
/** Clic sur un téléchargement : fiche, ou choix pendant une sélection sur mobile. */
function onItem(item: UsenetDownload): void {
  if (smAndDown.value && selecting.value) toggle(item.id);
  else detail.value = item;
}

const refresh = () => queryClient.invalidateQueries({ queryKey: usenetKeys.all(client.value) });
async function run(task: () => Promise<unknown>, successKey: string): Promise<boolean> {
  try {
    await task();
    notify.success(successKey);
    await refresh();
    return true;
  } catch (error) {
    notify.error('common.labels.text', { text: apiErrorText(error, t, 'usenet.toast.error') });
    return false;
  }
}

const speedInput = ref('');
watch(
  () => queue.data.value?.speedLimit,
  (limit) => {
    if (limit === undefined) return;
    speedInput.value = limit > 0 ? String(Math.round(limit / (1024 * 1024))) : '';
  },
  { immediate: true },
);
function applySpeed(): void {
  const mbps = Number(speedInput.value.replace(',', '.'));
  void run(
    () => api.value.speedLimit(Number.isFinite(mbps) && mbps > 0 ? mbps : 0),
    'usenet.toast.speed_set',
  );
}

function itemAction(item: UsenetDownload, verb: 'pause' | 'resume'): void {
  void run(
    () => api.value.item(item.id, verb),
    verb === 'pause' ? 'usenet.toast.paused' : 'usenet.toast.resumed',
  );
}
const deleteTarget = ref<string[]>([]);
const deleteOpen = ref(false);
function askDelete(ids: string[]): void {
  deleteTarget.value = ids;
  deleteOpen.value = true;
}
async function confirmDelete(): Promise<void> {
  const ids = [...deleteTarget.value];
  const [first] = ids;
  await run(
    () =>
      ids.length === 1 && first !== undefined
        ? api.value.item(first, 'delete')
        : api.value.bulk('delete', ids),
    'usenet.toast.deleted',
  );
  if (detail.value !== null && ids.includes(detail.value.id)) detail.value = null;
}
function bulk(verb: 'pause' | 'resume'): void {
  void run(
    () => api.value.bulk(verb, [...selected.value]),
    verb === 'pause' ? 'usenet.toast.paused' : 'usenet.toast.resumed',
  );
}

// Fiche.
const detail = ref<UsenetDownload | null>(null);
const failText = (item: UsenetDownload) => {
  const key = nzbgetFailKey(client.value, item.fail);
  return key !== null && i18n.te(key) ? t(key) : item.fail;
};

// Ajout (fenêtre partagée avec la page Téléchargements).
const addOpen = ref(false);
function openAdd(): void {
  addOpen.value = true;
}
// FAB du service (barre basse, mobile, P5b.4) : `?action=add`.
useFabQueryAction('add', openAdd);
// Sur mobile, la recherche est dans l'en-tête, derrière un bouton rond (E4).
useTopBarSearch(() =>
  smAndDown.value
    ? {
        value: search.value,
        placeholder: t('usenet.filters.search_placeholder'),
        onInput: (value: string) => (search.value = value),
      }
    : null,
);

// Tirer pour rafraîchir (mobile).
const pulling = ref(false);
async function pullRefresh(): Promise<void> {
  pulling.value = true;
  try {
    await Promise.all([queue.refetch(), overview.refetch()]);
  } finally {
    pulling.value = false;
  }
}

const sortItems = computed(() =>
  (
    [
      ['name', false, 'usenet.sort.name_asc'],
      ['name', true, 'usenet.sort.name_desc'],
      ['size', true, 'usenet.sort.size_desc'],
      ['size', false, 'usenet.sort.size_asc'],
      ['progress', true, 'usenet.sort.progress_desc'],
      ['speed', true, 'usenet.sort.speed_desc'],
      ['eta', false, 'usenet.sort.eta_asc'],
    ] as const
  ).map(([sort, desc, key]) => ({ value: `${sort}:${desc ? '1' : '0'}`, title: t(key) })),
);
const sortValue = computed({
  get: () => `${prefs.sort}:${prefs.desc ? '1' : '0'}`,
  set: (value: string) => {
    const [sort, desc] = value.split(':');
    prefs.sort = (sort ?? 'name') as UsenetSort;
    prefs.desc = desc === '1';
  },
});
// Méta de la carte de statistiques (le débit est en tête de carte).
const stats = computed(() => {
  const q = queue.data.value;
  return [
    ['active', String(q?.active ?? 0)],
    ['queued', String(q?.queued ?? 0)],
    ['eta', formatEta(q?.eta ?? null)],
    ['free_space', format.bytes(q?.freeSpace ?? 0)],
  ] as const;
});
// Statuts, avec le nombre de téléchargements de chacun (recherche comprise).
const filterOptions = computed<FilterChipOption<string>[]>(() =>
  USENET_FILTERS.map((value) => ({
    value,
    label: t(`usenet.filters.${value}`),
    count: visibleQueue(queue.data.value?.items ?? [], {
      filter: value,
      search: search.value,
      sort: prefs.sort,
      desc: prefs.desc,
    }).length,
  })),
);
/** Ligne de méta d'une carte : téléchargé / taille, débit, fin, attente, échec. */
function itemMeta(item: UsenetDownload): string[] {
  const parts = [`${format.bytes(item.size - item.remaining)} / ${format.bytes(item.size)}`];
  if (item.speed > 0) parts.push(`↓ ${format.speed(item.speed)}`);
  if (item.eta !== null) parts.push(formatEta(item.eta));
  if (item.status === 'fetching' && item.wait !== null)
    parts.push(t('usenet.wait_tpl').replace('__SECONDS__', String(item.wait)));
  return parts;
}
const statusColor = (item: UsenetDownload) =>
  item.status === 'downloading'
    ? 'info'
    : item.status === 'paused'
      ? 'warning'
      : item.status === 'failed'
        ? 'error'
        : item.status === 'completed'
          ? 'success'
          : 'secondary';
</script>

<template>
  <v-container
    fluid
    class="usenet hb-page"
    :class="{ 'hb-page--fab': smAndDown }"
    :data-test="`usenet-${client}`"
  >
    <ServiceDownBanner :service="client" />
    <PageHeader :service="client" :title="label">
      <template #subtitle>
        <span data-test="usenet-count">{{
          t('usenet.count_tpl', { count: queue.data.value?.items.length ?? 0 })
        }}</span>
        <StatusChip
          v-if="queue.data.value?.paused"
          :label="t('usenet.stats.paused')"
          color="warning"
          data-test="usenet-paused"
        />
      </template>
      <v-btn
        v-if="mdAndUp"
        v-write
        :prepend-icon="msAdd"
        color="primary"
        variant="flat"
        data-test="usenet-add-open"
        @click="openAdd"
        >{{ t('usenet.toolbar.add_nzb') }}</v-btn
      >
      <v-btn
        v-write
        :icon="msPauseFill"
        :variant="queue.data.value?.paused ? 'flat' : 'outlined'"
        :color="queue.data.value?.paused ? 'warning' : undefined"
        :aria-label="t('usenet.toolbar.pause_all')"
        :title="t('usenet.toolbar.pause_all')"
        :aria-pressed="queue.data.value?.paused === true"
        data-test="usenet-pause-all"
        @click="run(() => api.pauseAll(), 'usenet.toast.paused')"
      />
      <v-btn
        v-write
        :icon="msPlayArrowFill"
        variant="outlined"
        :aria-label="t('usenet.toolbar.resume_all')"
        :title="t('usenet.toolbar.resume_all')"
        data-test="usenet-resume-all"
        @click="run(() => api.resumeAll(), 'usenet.toast.resumed')"
      />
    </PageHeader>

    <v-alert
      v-if="queue.isError.value && !queue.data.value"
      type="error"
      variant="tonal"
      density="compact"
      class="mb-3"
      data-test="usenet-error"
      >{{ t('usenet.error_unreachable', { client: label }) }}</v-alert
    >
    <v-progress-linear
      v-else-if="queue.isPending.value"
      indeterminate
      color="primary"
      class="mb-3"
    />

    <template v-if="queue.data.value">
      <DownloadStatsCard
        :down="queue.data.value.speed"
        :connection="queue.data.value.paused ? 'warning' : 'success'"
        :connection-label="
          t(queue.data.value.paused ? 'usenet.stats.paused' : 'usenet.stats.running')
        "
        data-test="usenet-stats"
      >
        <template #actions>
          <v-text-field
            v-model="speedInput"
            v-write
            :label="t('usenet.toolbar.speed_limit')"
            :placeholder="t('usenet.toolbar.speed_limit_placeholder')"
            density="compact"
            hide-details
            inputmode="decimal"
            class="usenet-speed"
            data-test="usenet-speed"
            @change="applySpeed"
            @keyup.enter="applySpeed"
          />
        </template>
        <DownloadStatsMeta>
          <span v-for="[key, value] in stats" :key="key"
            >{{ t(`usenet.stats.${key}`) }} <strong>{{ value }}</strong></span
          >
        </DownloadStatsMeta>
      </DownloadStatsCard>

      <div class="usenet-layout" :class="{ 'usenet-layout--panel': panel }">
        <FilterPanel v-if="panel" :label="t('usenet.filters.status_label')">
          <FilterPanelGroup
            v-model="filter"
            :label="t('usenet.filters.status_label')"
            :options="filterOptions"
            test-prefix="usenet-filter"
          />
        </FilterPanel>

        <div class="usenet-main">
          <FilterChips
            v-if="!panel"
            v-model="filter"
            :options="filterOptions"
            :label="t('usenet.filters.status_label')"
            test-prefix="usenet-filter"
            class="usenet-chips"
          />
          <div class="usenet-toolbar">
            <v-filter-field
              v-if="mdAndUp"
              v-model="search"
              :prepend-inner-icon="msSearch"
              :placeholder="t('usenet.filters.search_placeholder')"
              :aria-label="t('usenet.filters.search_placeholder')"
              density="compact"
              variant="outlined"
              rounded="pill"
              hide-details
              clearable
              class="usenet-toolbar__search"
            />
            <v-filter-select
              v-if="prefs.view !== 'table' || !mdAndUp"
              v-model="sortValue"
              :items="sortItems"
              :label="t('usenet.filters.sort_label')"
              density="compact"
              variant="outlined"
              hide-details
              class="usenet-toolbar__sort"
            />
            <div class="usenet-toolbar__end">
              <!-- Même sélecteur que Radarr et Sonarr (P5d.6, V28) -->
              <ViewModeMenu
                v-model="prefs.view"
                :options="viewOptions"
                :label="t('common.view_mode')"
                test-id="usenet-view"
              />
              <v-btn
                v-if="mdAndUp"
                v-write
                :prepend-icon="selecting ? msClose : msCheckBox"
                class="usenet-toolbar__tall"
                :variant="selecting ? 'flat' : 'outlined'"
                :color="selecting ? 'primary' : undefined"
                :aria-pressed="selecting"
                data-test="usenet-select-mode"
                @click="toggleSelectMode"
                >{{
                  selecting ? t('common.action.cancel') : t('usenet.filters.select_mode')
                }}</v-btn
              >
              <v-btn
                v-else
                v-write
                :icon="selecting ? msClose : msCheckBox"
                :variant="selecting ? 'flat' : 'outlined'"
                :color="selecting ? 'primary' : undefined"
                :aria-pressed="selecting"
                :aria-label="t('usenet.filters.select_mode')"
                :title="t('usenet.filters.select_mode')"
                data-test="usenet-select-mode"
                @click="toggleSelectMode"
              />
            </div>
          </div>

          <PullToRefresh :loading="pulling" :disabled="selecting" @refresh="pullRefresh">
            <div v-if="items.length === 0" class="usenet-card">
              <EmptyState :title="t('usenet.empty')" data-test="usenet-empty" />
            </div>
            <!-- Tableau (PC) -->
            <div v-else-if="prefs.view === 'table' && mdAndUp" class="usenet-card">
              <v-table hover class="usenet-table">
                <thead>
                  <tr>
                    <th class="usenet-table__check" />
                    <th>{{ t('usenet.table.name') }}</th>
                    <th class="usenet-table__category">{{ t('usenet.table.category') }}</th>
                    <th class="usenet-table__size text-end">{{ t('usenet.table.size') }}</th>
                    <th class="usenet-table__progress">{{ t('usenet.table.progress') }}</th>
                    <th class="usenet-table__speed text-end">{{ t('usenet.table.speed') }}</th>
                    <th class="usenet-table__eta text-end">{{ t('usenet.table.eta') }}</th>
                    <th class="usenet-table__status">{{ t('usenet.table.status') }}</th>
                    <th class="usenet-table__actions text-end">
                      <span class="d-sr-only">{{ t('usenet.table.actions') }}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="item in items"
                    :key="item.id"
                    class="cursor-pointer"
                    :class="{ 'usenet-table__row--selected': selected.has(item.id) }"
                    data-test="usenet-row"
                    @click="detail = item"
                  >
                    <td @click.stop>
                      <v-checkbox-btn
                        v-write
                        :model-value="selected.has(item.id)"
                        density="compact"
                        :aria-label="item.name"
                        @click="toggle(item.id)"
                      />
                    </td>
                    <td class="usenet-name text-truncate" :title="item.name">
                      {{ item.name }}
                      <div v-if="failText(item)" class="usenet-fail text-truncate">
                        {{ failText(item) }}
                      </div>
                    </td>
                    <td class="text-truncate">{{ item.category || '—' }}</td>
                    <td class="num text-end">{{ format.bytes(item.size) }}</td>
                    <td>
                      <DownloadRail
                        :value="item.percentage"
                        :tone="usenetTone(item)"
                        :label="item.name"
                      />
                    </td>
                    <td class="num text-end">
                      {{ item.speed > 0 ? format.speed(item.speed) : '—' }}
                    </td>
                    <td class="num text-end">{{ formatEta(item.eta) }}</td>
                    <td>
                      <StatusChip
                        :label="t(`usenet.status.${item.status}`)"
                        :color="statusColor(item)"
                        data-test="usenet-status"
                      />
                    </td>
                    <td class="text-end text-no-wrap" @click.stop>
                      <v-btn
                        v-write
                        :icon="item.status === 'paused' ? msPlayArrowFill : msPauseFill"
                        variant="text"
                        :aria-label="
                          t(
                            item.status === 'paused'
                              ? 'usenet.actions.resume'
                              : 'usenet.actions.pause',
                          )
                        "
                        data-test="usenet-toggle"
                        @click="itemAction(item, item.status === 'paused' ? 'resume' : 'pause')"
                      />
                      <v-btn
                        v-write
                        :icon="msDelete"
                        variant="text"
                        color="error"
                        :aria-label="t('usenet.actions.delete')"
                        data-test="usenet-delete"
                        @click="askDelete([item.id])"
                      />
                    </td>
                  </tr>
                </tbody>
              </v-table>
            </div>
            <!-- Liste (cartes) et vue compacte -->
            <div
              v-else
              class="usenet-cards"
              :class="{ 'usenet-cards--compact usenet-card': prefs.view === 'compact' }"
            >
              <article
                v-for="item in items"
                :key="item.id"
                class="usenet-item"
                :class="{ 'usenet-item--selected': selected.has(item.id) }"
                data-test="usenet-row"
                @click="onItem(item)"
              >
                <div class="usenet-item__head">
                  <div v-if="!smAndDown || selecting" class="usenet-item__check" @click.stop>
                    <v-checkbox-btn
                      v-write
                      :model-value="selected.has(item.id)"
                      density="compact"
                      :aria-label="item.name"
                      @click="toggle(item.id)"
                    />
                  </div>
                  <div class="usenet-item__title">
                    <div class="usenet-item__name-row">
                      <span class="usenet-name text-truncate" :title="item.name">{{
                        item.name
                      }}</span>
                      <span v-if="item.category" class="usenet-cat">{{ item.category }}</span>
                    </div>
                    <div v-if="prefs.view === 'list'" class="usenet-meta num">
                      <StatusChip
                        :label="t(`usenet.status.${item.status}`)"
                        :color="statusColor(item)"
                        data-test="usenet-status"
                      />
                      <span>{{ itemMeta(item).join(' · ') }}</span>
                      <span v-if="failText(item)" class="text-error">{{ failText(item) }}</span>
                    </div>
                  </div>
                </div>
                <div class="usenet-item__foot">
                  <DownloadRail
                    :value="item.percentage"
                    :tone="usenetTone(item)"
                    :label="item.name"
                    class="flex-grow-1"
                  />
                  <div class="usenet-item__actions" @click.stop>
                    <v-btn
                      v-write
                      :icon="item.status === 'paused' ? msPlayArrowFill : msPauseFill"
                      :variant="prefs.view === 'list' ? 'outlined' : 'text'"
                      :aria-label="
                        t(
                          item.status === 'paused'
                            ? 'usenet.actions.resume'
                            : 'usenet.actions.pause',
                        )
                      "
                      data-test="usenet-toggle"
                      @click="itemAction(item, item.status === 'paused' ? 'resume' : 'pause')"
                    />
                    <v-btn
                      v-write
                      :icon="msDelete"
                      :variant="prefs.view === 'list' ? 'outlined' : 'text'"
                      color="error"
                      :aria-label="t('usenet.actions.delete')"
                      data-test="usenet-delete"
                      @click="askDelete([item.id])"
                    />
                  </div>
                </div>
              </article>
            </div>
          </PullToRefresh>

          <v-card
            v-if="overview.data.value && overview.data.value.recentHistory.length > 0"
            class="mt-4"
            data-test="usenet-recent"
          >
            <div class="usenet-recent__head">
              <h2 class="hb-section-title">{{ t('usenet.history.recent_title') }}</h2>
              <v-btn
                variant="text"
                color="link"
                :to="{ name: 'usenet-history', params: { client } }"
                data-test="usenet-history-link"
                >{{
                  t('usenet.history.view_all', { count: overview.data.value.historyTotal })
                }}</v-btn
              >
            </div>
            <UsenetHistoryList :client="client" :items="overview.data.value.recentHistory" />
          </v-card>

          <v-slide-y-reverse-transition>
            <BulkActionBar
              v-if="selecting"
              v-write
              :count="selected.size"
              :select-all-label="t('usenet.filters.select_all')"
              data-test="usenet-bulk"
              @clear="clearSelection"
              @select-all="selectAll"
            >
              <v-btn
                size="small"
                variant="tonal"
                color="success"
                :prepend-icon="msPlayArrowFill"
                :disabled="selected.size === 0"
                @click="bulk('resume')"
                >{{ t('usenet.actions.resume') }}</v-btn
              >
              <v-btn
                size="small"
                variant="tonal"
                color="warning"
                :prepend-icon="msPauseFill"
                :disabled="selected.size === 0"
                @click="bulk('pause')"
                >{{ t('usenet.actions.pause') }}</v-btn
              >
              <v-btn
                size="small"
                variant="tonal"
                color="error"
                :prepend-icon="msDelete"
                :disabled="selected.size === 0"
                data-test="usenet-bulk-delete"
                @click="askDelete([...selected])"
                >{{ t('usenet.actions.delete') }}</v-btn
              >
            </BulkActionBar>
          </v-slide-y-reverse-transition>
        </div>
      </div>
    </template>

    <UsenetDetailDialog
      :client="client"
      :item="detail"
      @close="detail = null"
      @delete="(id) => askDelete([id])"
    />
    <UsenetAddDialog
      v-model="addOpen"
      :client="client"
      :categories="overview.data.value?.categories ?? []"
      @added="refresh"
    />

    <ConfirmDialog
      v-model="deleteOpen"
      :message="t('usenet.actions.delete_confirm')"
      :confirm-label="t('usenet.actions.delete')"
      danger
      @confirm="confirmDelete"
    />
  </v-container>
</template>

<style scoped>
/* Corps en grille 260 px | 1fr, gap 16 (gabarit `PC-Telechargements`). */
.usenet-layout--panel {
  display: grid;
  grid-template-columns: 260px minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}
.usenet-main {
  min-width: 0;
}
.usenet-speed {
  width: 160px;
}
@media (max-width: 599px) {
  .usenet-speed {
    width: 120px;
  }
}
.usenet-chips {
  margin: 0 calc(-1 * var(--hb-page-margin)) 12px;
  padding-inline: var(--hb-page-margin);
}
.usenet-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}
.usenet-toolbar__search {
  flex: 1 1 260px;
}
.usenet-toolbar__sort {
  flex: 1 1 200px;
  max-width: 260px;
}
.usenet-toolbar__end {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-left: auto;
}
.usenet-toolbar__tall.v-btn {
  --v-btn-height: var(--hb-filter-height);
}
/* Carte sans padding (tableau, vue compacte, liste vide). */
.usenet-card {
  overflow: hidden;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--hb-radius-card);
  background: rgb(var(--v-theme-surface));
}
.usenet-table {
  --v-table-row-height: 60px;
  background: transparent;
}
.usenet-table :deep(table) {
  table-layout: fixed;
  min-width: 900px;
}
.usenet-table__check {
  width: 52px;
}
.usenet-table__category {
  width: 110px;
}
.usenet-table__size,
.usenet-table__speed {
  width: 100px;
}
.usenet-table__progress {
  width: 200px;
}
.usenet-table__eta {
  width: 90px;
}
.usenet-table__status {
  width: 140px;
}
.usenet-table__actions {
  width: 112px;
}
.usenet-table__row--selected > td {
  background: rgb(var(--v-theme-surface-active));
}
.usenet-name {
  min-width: 0;
  font-size: 0.875rem;
  font-weight: 700;
}
.usenet-fail {
  color: rgb(var(--v-theme-error));
  font-size: 0.75rem;
  font-weight: 400;
}
.usenet-cat {
  display: inline-flex;
  flex: none;
  align-items: center;
  height: 24px;
  max-width: 40%;
  padding: 0 10px;
  overflow: hidden;
  border-radius: 12px;
  background: rgb(var(--v-theme-neutral-soft));
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
  font-weight: 700;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.usenet-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
  margin-top: 6px;
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
}
/* Cartes (vue liste) : rayon 24, gap 12. */
.usenet-cards {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.usenet-item {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: var(--hb-card-padding);
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--hb-radius-card);
  background: rgb(var(--v-theme-surface));
  cursor: pointer;
}
.usenet-item--selected {
  border-color: rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-surface-active));
}
.usenet-item__head {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
}
.usenet-item__check {
  flex: none;
  margin: -6px 0 -6px -6px;
}
.usenet-item__title {
  flex: 1 1 auto;
  min-width: 0;
}
.usenet-item__name-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
}
.usenet-item__foot {
  display: flex;
  align-items: center;
  gap: 12px;
}
.usenet-item__actions {
  display: flex;
  flex: none;
  gap: 8px;
}
.usenet-cards--compact {
  gap: 0;
}
.usenet-cards--compact .usenet-item {
  flex-direction: row;
  align-items: center;
  padding: 6px 12px;
  border: 0;
  border-radius: 0;
  background: transparent;
}
.usenet-cards--compact .usenet-item + .usenet-item {
  border-top: 1px solid rgb(var(--v-theme-divider));
}
.usenet-cards--compact .usenet-item__head {
  flex: 1 1 auto;
  align-items: center;
}
.usenet-cards--compact .usenet-item__name-row {
  justify-content: flex-start;
}
.usenet-cards--compact .usenet-item__foot {
  flex: 0 0 auto;
  width: min(320px, 45%);
}
.usenet-cards--compact .usenet-item__actions {
  gap: 0;
}
@media (max-width: 599px) {
  .usenet-cards--compact .usenet-item {
    flex-wrap: wrap;
  }
  .usenet-cards--compact .usenet-item__foot {
    width: 100%;
  }
}
.usenet-recent__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 8px 0 16px;
}
</style>
