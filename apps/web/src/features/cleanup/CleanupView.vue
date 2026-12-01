<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Page Nettoyage (admins, lot 15) : titres Radarr/Sonarr qui occupent de la
// place sans être regardés, ou que tous les comptes choisis ont vus. En-tête
// (date du calcul, « Recalculer », réglages), bandeaux (calcul en échec,
// instances injoignables, comptes sans source), quatre indicateurs, filtre par
// raison, liste triée par taille ; chaque ligne se coche (actions en lot dans
// la barre de sélection) et garde son menu d'actions. Toute action passe par
// une confirmation ; aucune suppression automatique.
import type { CleanupAction, CleanupSuggestion } from '@hubarr/shared';
import { formatBytes, sizeParts } from '@hubarr/shared';
import { useQueryClient } from '@tanstack/vue-query';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { apiErrorText } from '../../app/api/error-text';
import { relativeTime, useFormat } from '../../app/format';
import { SETTINGS_SERVICES_LOCATION } from '../../app/service-admin';
import { useNotifyStore } from '../../app/stores/notify';
import EmptyState from '../../components/EmptyState.vue';
import LibraryPagination from '../../components/LibraryPagination.vue';
import BulkActionBar from '../../components/ds/BulkActionBar.vue';
import MediaListItem from '../../components/ds/MediaListItem.vue';
import PageHeader from '../../components/ds/PageHeader.vue';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import ServiceDot from '../../components/ds/ServiceDot.vue';
import StatTile from '../../components/ds/StatTile.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import {
  msBlock,
  msDelete,
  msDeleteSweep,
  msMoreVert,
  msOpenInNew,
  msRefresh,
  msTune,
  msVisibilityOff,
} from '../../components/symbols';
import { posterUrl } from '../movies/movie-display';
import SectionTabs from '../activity/SectionTabs.vue';
import { MAINTENANCE_ROUTES, MAINTENANCE_SECTIONS } from '../maintenance/maintenance-nav';
import { settingsLocation } from '../settings/sections';
import CleanupActionDialog from './CleanupActionDialog.vue';
import {
  CLEANUP_KEY,
  CLEANUP_PAGE_SIZE,
  filterByKind,
  filterSuggestions,
  pageCount,
  pageOf,
  runCleanupAction,
  totalBytes,
  useCleanup,
  useCleanupRefresh,
  withoutItems,
  type CleanupActionOptions,
  type CleanupFilter,
  type CleanupKindFilter,
} from './cleanup-api';
import { cleanupItemLabel, cleanupItemLocation } from './cleanup-display';

const { t, locale } = useI18n();
const { smAndDown } = useDisplay();
const format = useFormat();
const notify = useNotifyStore();
const client = useQueryClient();
const cleanup = useCleanup();
const refresh = useCleanupRefresh();

// Horloge des temps relatifs, avancée toutes les 30 s.
const now = ref(Date.now());
let clock: number | undefined;
onMounted(() => {
  clock = window.setInterval(() => {
    now.value = Date.now();
  }, 30_000);
});
onBeforeUnmount(() => {
  window.clearInterval(clock);
});

const data = computed(() => cleanup.data.value);
const result = computed(() => data.value?.result ?? null);
const items = computed(() => result.value?.items ?? []);
const noSource = computed(
  () =>
    result.value !== null &&
    result.value.sources.plex !== 'ok' &&
    result.value.sources.tracearr !== 'ok',
);

const filter = ref<CleanupFilter>('all');
const filterOptions = computed(() =>
  (['all', 'unwatched', 'watched_by_all'] as const).map((value) => ({
    value,
    label: t(`cleanup.filter.${value}`),
    dataTest: `cleanup-filter-${value}`,
  })),
);
// Type de titre : les indicateurs suivent ce choix, la raison ne filtre que la liste.
const kind = ref<CleanupKindFilter>('all');
const kindOptions = computed(() =>
  (['all', 'movies', 'series'] as const).map((value) => ({
    value,
    label: t(`cleanup.kind.${value}`),
    dataTest: `cleanup-kind-${value}`,
  })),
);
const ofKind = computed(() => filterByKind(items.value, kind.value));
const shown = computed(() => filterSuggestions(items.value, filter.value, kind.value));

// Pagination dans le navigateur (le résultat entier est déjà chargé) : retour
// à la première page quand un filtre change, à la dernière page valide quand
// des titres traités quittent la liste.
const page = ref(1);
const totalPages = computed(() => pageCount(shown.value.length));
const paged = computed(() => pageOf(shown.value, page.value));
watch([filter, kind], () => {
  page.value = 1;
});
watch(totalPages, (count) => {
  if (page.value > count) page.value = count;
});

const countOf = (reason: 'unwatched' | 'watched_by_all') =>
  ofKind.value.filter((item) => item.reasons.includes(reason)).length;
const total = computed(
  () => sizeParts(totalBytes(ofKind.value), locale.value) ?? { value: '0', unit: '' },
);
const subtitle = computed(() => {
  if (result.value === null) return null;
  const at = Date.parse(result.value.computedAt);
  return t('cleanup.subtitle', { when: relativeTime(at, Math.max(now.value, at), locale.value) });
});

// ── Sélection ───────────────────────────────────────────────────────────────
const selected = ref<Set<string>>(new Set());
watch(items, (list) => {
  const keys = new Set(list.map((item) => item.key));
  selected.value = new Set([...selected.value].filter((key) => keys.has(key)));
});
function toggle(item: CleanupSuggestion): void {
  const next = new Set(selected.value);
  if (next.has(item.key)) next.delete(item.key);
  else next.add(item.key);
  selected.value = next;
}
const selectedItems = computed(() => items.value.filter((item) => selected.value.has(item.key)));
const selectedSize = computed(() => formatBytes(totalBytes(selectedItems.value), locale.value));

// ── Actions ─────────────────────────────────────────────────────────────────
const dialog = ref<{ action: CleanupAction; items: CleanupSuggestion[] } | null>(null);
const dialogOpen = computed({
  get: () => dialog.value !== null,
  set: (value: boolean) => {
    if (!value && progress.value === null) dialog.value = null;
  },
});
const progress = ref<number | null>(null);

function ask(action: CleanupAction, list: CleanupSuggestion[]): void {
  if (list.length > 0) dialog.value = { action, items: list };
}

async function run(options: CleanupActionOptions): Promise<void> {
  const current = dialog.value;
  if (current === null) return;
  progress.value = 0;
  const report = await runCleanupAction(current.action, current.items, options, (count) => {
    progress.value = count;
  });
  progress.value = null;
  dialog.value = null;
  const done = new Set(report.done.map((item) => item.key));
  client.setQueryData(CLEANUP_KEY, withoutItems(client.getQueryData(CLEANUP_KEY), done));
  selected.value = new Set([...selected.value].filter((key) => !done.has(key)));
  if (report.done.length > 0) {
    notify.success(`cleanup.done.${current.action}`, { count: report.done.length });
  }
  if (report.failed.length > 0) {
    notify.error('cleanup.done.failed', { count: report.failed.length });
  }
}

async function recompute(): Promise<void> {
  try {
    const response = await refresh.mutateAsync();
    if (response.error !== null) {
      notify.error(`cleanup.error.${response.error}`);
    }
  } catch (error) {
    notify.error('common.labels.text', { text: apiErrorText(error, t, 'error.generic.message') });
  }
}

const reasonColor = (reason: string) => (reason === 'unwatched' ? 'warning' : 'info');
const lastWatched = (at: string) => t('cleanup.item.last_watched', { date: format.date(at) });
</script>

<template>
  <v-container fluid class="cleanup py-4" data-test="cleanup-view">
    <PageHeader :title="t('maintenance.title')" :subtitle="smAndDown ? null : subtitle">
      <v-btn
        :icon="smAndDown"
        :prepend-icon="smAndDown ? undefined : msRefresh"
        variant="tonal"
        :loading="refresh.isPending.value || data?.running === true"
        :aria-label="t('cleanup.refresh')"
        data-test="cleanup-refresh"
        @click="recompute"
      >
        <v-icon v-if="smAndDown" :icon="msRefresh" />
        <template v-else>{{ t('cleanup.refresh') }}</template>
      </v-btn>
      <v-btn
        :icon="msTune"
        variant="text"
        :to="settingsLocation('cleanup')"
        :aria-label="t('cleanup.settings.title')"
        :title="t('cleanup.settings.title')"
        data-test="cleanup-settings"
      />
    </PageHeader>
    <SectionTabs
      section="cleanup"
      :sections="MAINTENANCE_SECTIONS"
      :routes="MAINTENANCE_ROUTES"
      label-prefix="maintenance.tab"
    />

    <v-progress-linear v-if="cleanup.isPending.value" indeterminate color="primary" />
    <EmptyState
      v-else-if="cleanup.isError.value"
      :title="t('error.generic.title')"
      :text="apiErrorText(cleanup.error.value, t, 'error.generic.message')"
    >
      <v-btn variant="tonal" @click="cleanup.refetch()">{{ t('common.action.retry') }}</v-btn>
    </EmptyState>
    <template v-else>
      <v-alert
        v-if="data?.error"
        type="error"
        variant="tonal"
        class="mb-4"
        data-test="cleanup-error"
        >{{ t(`cleanup.error.${data.error}`) }}</v-alert
      >
      <v-alert
        v-if="result && result.failed.length > 0"
        type="warning"
        variant="tonal"
        class="mb-4"
        >{{ t('cleanup.failed', { names: result.failed.join(', ') }) }}</v-alert
      >
      <v-alert
        v-if="result && result.unlinkedUsers.length > 0"
        type="warning"
        variant="tonal"
        class="mb-4"
        data-test="cleanup-unlinked"
        >{{ t('cleanup.unlinked', { names: result.unlinkedUsers.join(', ') }) }}</v-alert
      >

      <EmptyState
        v-if="result === null"
        :icon="msDeleteSweep"
        :title="t('cleanup.never.title')"
        :text="t('cleanup.never.text')"
      >
        <v-btn
          color="primary"
          variant="flat"
          :loading="refresh.isPending.value"
          data-test="cleanup-first-run"
          @click="recompute"
          >{{ t('cleanup.refresh') }}</v-btn
        >
      </EmptyState>
      <EmptyState
        v-else-if="noSource"
        :icon="msDeleteSweep"
        :title="t('cleanup.no_source.title')"
        :text="t('cleanup.no_source.text')"
      >
        <v-btn :to="SETTINGS_SERVICES_LOCATION" color="primary" variant="flat">{{
          t('cleanup.no_source.action')
        }}</v-btn>
      </EmptyState>
      <template v-else>
        <div class="cleanup__stats" data-test="cleanup-stats">
          <StatTile :label="t('cleanup.stats.size')" :value="total.value" :unit="total.unit" />
          <StatTile :label="t('cleanup.stats.count')" :value="ofKind.length" />
          <StatTile
            :label="t('cleanup.stats.unwatched')"
            :value="countOf('unwatched')"
            :color="countOf('unwatched') > 0 ? 'warning' : undefined"
            clickable
            :active="filter === 'unwatched'"
            @click="filter = filter === 'unwatched' ? 'all' : 'unwatched'"
          />
          <StatTile
            :label="t('cleanup.stats.watched_by_all')"
            :value="countOf('watched_by_all')"
            :color="countOf('watched_by_all') > 0 ? 'info' : undefined"
            clickable
            :active="filter === 'watched_by_all'"
            @click="filter = filter === 'watched_by_all' ? 'all' : 'watched_by_all'"
          />
        </div>

        <div class="cleanup__toolbar">
          <h2 class="text-title-medium">
            {{ t('cleanup.list_title', { count: shown.length }) }}
          </h2>
          <div class="cleanup__filters">
            <SegmentedControl
              v-model="kind"
              :options="kindOptions"
              :aria-label="t('cleanup.kind.label')"
              :block="smAndDown"
            />
            <SegmentedControl
              v-model="filter"
              :options="filterOptions"
              :aria-label="t('cleanup.filter.label')"
              :block="smAndDown"
            />
          </div>
        </div>

        <EmptyState
          v-if="shown.length === 0"
          inline
          :title="t('cleanup.empty.title')"
          :text="t('cleanup.empty.text')"
        />
        <div v-else class="cleanup__results">
          <v-card class="cleanup__list" data-test="cleanup-list">
            <template v-for="(item, index) in paged" :key="item.key">
              <v-divider v-if="index > 0" />
              <MediaListItem
                :title="cleanupItemLabel(item, t)"
                :image="posterUrl(item.poster, 'w92')"
                select-mode
                :selected="selected.has(item.key)"
                :data-cleanup-key="item.key"
                data-test="cleanup-item"
                @select="toggle(item)"
              >
                <template #meta>
                  <span class="d-inline-flex align-center ga-1"
                    ><ServiceDot :service="item.service" />{{ item.instance }}</span
                  >
                  <span v-if="item.year !== null" class="mono">{{ item.year }}</span>
                  <span v-if="smAndDown" class="mono">{{
                    formatBytes(item.sizeBytes, locale)
                  }}</span>
                  <span v-if="item.lastWatchedAt">{{ lastWatched(item.lastWatchedAt) }}</span>
                  <span v-if="item.viewers.length > 0">{{
                    t('cleanup.item.viewers', { names: item.viewers.join(', ') })
                  }}</span>
                </template>
                <template #chips>
                  <StatusChip
                    v-for="reason in item.reasons"
                    :key="reason"
                    size="x-small"
                    :color="reasonColor(reason)"
                    :label="t(`cleanup.reason.${reason}`)"
                  />
                  <StatusChip
                    v-if="!item.monitored"
                    size="x-small"
                    :label="t('cleanup.item.unmonitored')"
                  />
                </template>
                <template #append>
                  <span v-if="!smAndDown" class="mono text-body-medium cleanup__size">{{
                    formatBytes(item.sizeBytes, locale)
                  }}</span>
                  <v-menu location="bottom end">
                    <template #activator="{ props: menuProps }">
                      <v-btn
                        v-bind="menuProps"
                        :icon="msMoreVert"
                        variant="text"
                        :aria-label="
                          t('cleanup.item.actions', { title: cleanupItemLabel(item, t) })
                        "
                        data-test="cleanup-item-menu"
                      />
                    </template>
                    <v-list density="compact">
                      <v-list-item
                        :prepend-icon="msOpenInNew"
                        :title="t('cleanup.item.open')"
                        :to="cleanupItemLocation(item)"
                      />
                      <v-list-item
                        :prepend-icon="msDelete"
                        :title="t('cleanup.action.delete')"
                        base-color="error"
                        data-test="cleanup-item-delete"
                        @click="ask('delete', [item])"
                      />
                      <v-list-item
                        v-if="item.monitored"
                        :prepend-icon="msVisibilityOff"
                        :title="t('cleanup.action.unmonitor')"
                        data-test="cleanup-item-unmonitor"
                        @click="ask('unmonitor', [item])"
                      />
                      <v-list-item
                        :prepend-icon="msBlock"
                        :title="t('cleanup.action.exclude')"
                        data-test="cleanup-item-exclude"
                        @click="ask('exclude', [item])"
                      />
                    </v-list>
                  </v-menu>
                </template>
              </MediaListItem>
            </template>
          </v-card>
          <LibraryPagination
            v-if="totalPages > 1"
            class="mt-4"
            :page="page"
            :total-pages="totalPages"
            :total="shown.length"
            :library-total="items.length"
            :per-page="CLEANUP_PAGE_SIZE"
            i18n-prefix="cleanup.pagination"
            data-test="cleanup-pagination"
            @update:page="(value: number) => (page = value)"
          />
        </div>
      </template>
    </template>

    <BulkActionBar
      v-if="selected.size > 0"
      :count="selected.size"
      :select-all-label="t('cleanup.select_all')"
      @clear="selected = new Set()"
      @select-all="selected = new Set(shown.map((item) => item.key))"
    >
      <span v-if="!smAndDown" class="text-body-small text-muted mono me-2">{{ selectedSize }}</span>
      <v-btn
        size="small"
        variant="tonal"
        color="error"
        data-test="cleanup-bulk-delete"
        @click="ask('delete', selectedItems)"
        >{{ t('cleanup.action.delete') }}</v-btn
      >
      <v-btn
        size="small"
        variant="tonal"
        data-test="cleanup-bulk-unmonitor"
        @click="
          ask(
            'unmonitor',
            selectedItems.filter((item) => item.monitored),
          )
        "
        >{{ t('cleanup.action.unmonitor') }}</v-btn
      >
      <v-btn
        size="small"
        variant="tonal"
        data-test="cleanup-bulk-exclude"
        @click="ask('exclude', selectedItems)"
        >{{ t('cleanup.action.exclude') }}</v-btn
      >
    </BulkActionBar>

    <CleanupActionDialog
      v-if="dialog"
      v-model="dialogOpen"
      :action="dialog.action"
      :items="dialog.items"
      :progress="progress"
      @confirm="run"
    />
  </v-container>
</template>

<style scoped>
.cleanup__stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 24px;
}
.cleanup__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}
.cleanup__toolbar h2 {
  margin: 0;
}
.cleanup__filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.cleanup__size {
  margin-inline: 8px;
  white-space: nowrap;
}
.cleanup__results {
  margin-bottom: 96px;
}
@media (max-width: 959px) {
  .cleanup__stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .cleanup__toolbar,
  .cleanup__filters {
    flex-direction: column;
    align-items: stretch;
  }
}
</style>
