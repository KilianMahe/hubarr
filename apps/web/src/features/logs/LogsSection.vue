<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Section « Journaux » des paramètres (`section-logs`, admins) : les dernières
// entrées gardées en mémoire par le serveur (secrets masqués), filtrables par
// niveau, service et texte, rafraîchies automatiquement tant que la section est
// affichée. Une entrée s'ouvre en détail (contexte complet, copie) ; la liste
// filtrée se télécharge en `.jsonl`. L'ancienne adresse `admin/logs` y mène.
import { LOG_LEVEL_NAMES, type LogEntry, type LogLevelName, type LogsFilter } from '@hubarr/shared';
import { msDownload, msFindInPage, msRefresh, msSearch } from '../../components/symbols';
import SettingsSectionHead from '../settings/SettingsSectionHead.vue';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/vue-query';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';
import EmptyState from '../../components/EmptyState.vue';
import LogEntryDialog from './LogEntryDialog.vue';
import {
  LOGS_KEY,
  LOGS_REFRESH_MS,
  fetchLogs,
  levelColor,
  logServiceLabel,
  logsExportHref,
} from './logs-api';

const { t } = useI18n();
const format = useFormat();

const level = ref<LogLevelName | null>(null);
const service = ref<string | null>(null);
// `null` quand la croix du champ l'efface.
const search = ref<string | null>('');
// Recherche envoyée au serveur 300 ms après la dernière frappe.
const query = ref('');
let searchTimer: ReturnType<typeof setTimeout> | undefined;
watch(search, (value) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => (query.value = value ?? ''), 300);
});
onBeforeUnmount(() => {
  clearTimeout(searchTimer);
});
const autoRefresh = ref(true);

const filter = computed<LogsFilter>(() => ({
  ...(level.value === null ? {} : { level: level.value }),
  ...(service.value === null ? {} : { service: service.value }),
  ...(query.value.trim() === '' ? {} : { q: query.value.trim() }),
}));

const logs = useInfiniteQuery({
  queryKey: computed(() => [...LOGS_KEY, filter.value] as const),
  queryFn: ({ pageParam, signal }) => fetchLogs(filter.value, pageParam, signal),
  initialPageParam: undefined as number | undefined,
  getNextPageParam: (last) => last.nextBefore ?? undefined,
  placeholderData: keepPreviousData,
  // Rafraîchi tant que seule la première page est affichée (le reste glisserait).
  // Calculé pour que le bouton arrête ou relance aussitôt le minuteur.
  refetchInterval: computed(() =>
    autoRefresh.value
      ? (current: { state: { data?: { pages: unknown[] } | undefined } }) =>
          (current.state.data?.pages.length ?? 1) <= 1 ? LOGS_REFRESH_MS : false
      : false,
  ),
});

const entries = computed<LogEntry[]>(
  () => logs.data.value?.pages.flatMap((page) => page.entries) ?? [],
);
const first = computed(() => logs.data.value?.pages[0]);
const services = computed(() => {
  const list = first.value?.services ?? [];
  // Le service filtré reste proposé même s'il a quitté le tampon.
  return service.value !== null && !list.includes(service.value) ? [...list, service.value] : list;
});
const subtitle = computed(() =>
  first.value
    ? t('admin.logs.subtitle', {
        count: first.value.total,
        capacity: first.value.capacity,
        level: t(`admin.logs.level.${first.value.level}`),
      })
    : null,
);
const levelItems = computed(() =>
  LOG_LEVEL_NAMES.map((value) => ({ value, title: t(`admin.logs.level.${value}`) })),
);
const serviceItems = computed(() =>
  services.value.map((value) => ({ value, title: logServiceLabel(value) })),
);
const filtered = computed(() => Object.keys(filter.value).length > 0);
const exportHref = computed(() => logsExportHref(filter.value));

const selected = ref<LogEntry | null>(null);
const detailOpen = computed({
  get: () => selected.value !== null,
  set: (value: boolean) => {
    if (!value) selected.value = null;
  },
});

function resetFilters(): void {
  level.value = null;
  service.value = null;
  search.value = '';
  clearTimeout(searchTimer);
  query.value = '';
}
</script>

<template>
  <section id="section-logs" data-section="logs">
    <SettingsSectionHead :title="t('admin.logs.title')">
      <template v-if="subtitle" #description>
        <span data-test="logs-subtitle">{{ subtitle }}</span>
      </template>
      <template #actions>
        <v-btn
          :icon="msRefresh"
          :aria-label="t('common.action.refresh')"
          :loading="logs.isFetching.value"
          variant="outlined"
          data-test="logs-refresh"
          @click="logs.refetch()"
        />
        <v-btn
          :icon="msDownload"
          :aria-label="t('admin.logs.download')"
          :href="exportHref"
          download
          variant="outlined"
          data-test="logs-download"
        />
      </template>
    </SettingsSectionHead>

    <div class="logs-filters">
      <v-filter-select
        v-model="level"
        variant="outlined"
        :items="levelItems"
        :label="t('admin.logs.filter.level')"
        clearable
        data-test="logs-level"
      />
      <v-filter-select
        v-model="service"
        variant="outlined"
        :items="serviceItems"
        :label="t('admin.logs.filter.service')"
        :no-data-text="t('admin.logs.filter.no_service')"
        clearable
        data-test="logs-service"
      />
      <v-filter-field
        v-model="search"
        variant="outlined"
        :label="t('admin.logs.filter.search')"
        :prepend-inner-icon="msSearch"
        clearable
        class="logs-filters__search"
        data-test="logs-search"
      />
      <v-switch
        v-model="autoRefresh"
        :label="t('admin.logs.auto_refresh')"
        data-setting="logs-auto-refresh"
        color="primary"
        density="compact"
        hide-details
        inset
        data-test="logs-auto-refresh"
      />
    </div>

    <v-progress-linear v-if="logs.isPending.value" indeterminate color="primary" />
    <v-alert v-else-if="logs.isError.value" type="error" variant="tonal">{{
      t('error.generic.message')
    }}</v-alert>
    <EmptyState
      v-else-if="entries.length === 0"
      :title="filtered ? t('admin.logs.empty.filtered') : t('admin.logs.empty.title')"
      :text="filtered ? '' : t('admin.logs.empty.text')"
      :icon="msFindInPage"
      data-test="logs-empty"
    >
      <v-btn v-if="filtered" variant="tonal" data-test="logs-reset" @click="resetFilters">{{
        t('common.action.reset')
      }}</v-btn>
    </EmptyState>
    <template v-else>
      <ul class="hb-list-card" data-test="logs-list">
        <!-- Toute la ligne ouvre le détail à la souris ; le message est le
             bouton du clavier et des lecteurs d'écran. -->
        <li
          v-for="entry in entries"
          :key="entry.id"
          class="hb-list-card__row hb-list-card__row--clickable log-row"
          :data-test="`log-${entry.id}`"
          @click="selected = entry"
        >
          <v-chip
            :color="levelColor(entry.level)"
            size="x-small"
            variant="tonal"
            class="log-row__level"
            >{{ t(`admin.logs.level.${entry.level}`) }}</v-chip
          >
          <div class="hb-list-card__main">
            <button
              type="button"
              class="hb-list-card__open code log-row__msg"
              @click.stop="selected = entry"
            >
              {{ entry.msg || '—' }}
            </button>
            <div class="hb-list-card__meta num">
              {{ format.dateTime(entry.time, true)
              }}<template v-if="entry.service"> · {{ logServiceLabel(entry.service) }}</template>
            </div>
          </div>
        </li>
      </ul>
      <div v-if="logs.hasNextPage.value" class="d-flex justify-center my-4">
        <v-btn
          variant="tonal"
          :loading="logs.isFetchingNextPage.value"
          data-test="logs-more"
          @click="logs.fetchNextPage()"
          >{{ t('common.action.view_more') }}</v-btn
        >
      </div>
    </template>

    <LogEntryDialog v-model="detailOpen" :entry="selected" />
  </section>
</template>

<style scoped>
/* Filtres en pilules ; l'actualisation automatique à leur suite. */
.logs-filters {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 12px;
  align-items: center;
  margin-bottom: 16px;
}
.log-row {
  align-items: flex-start;
}
/* Message en mono (vrai journal), deux lignes au plus. */
.log-row__msg {
  display: -webkit-box;
  overflow: hidden;
  font-size: 0.8125rem;
  white-space: normal;
  word-break: break-word;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
}
.log-row__level {
  flex: none;
  min-width: 64px;
  justify-content: center;
  margin-top: 2px;
}
</style>
