<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Page Fichiers orphelins (admins, lot 16) : fichiers des dossiers racines
// Radarr/Sonarr qu'aucune application n'utilise. En-tête (date du calcul,
// dossiers parcourus, « Recalculer », réglages), bandeaux (calcul en échec,
// instances injoignables, serveur média injoignable ou sans correspondance de
// chemins), quatre indicateurs (les trois derniers filtrent la liste), filtre
// par service, liste triée par taille, paginée. Actions par entrée : copier le
// chemin, importer, rafraîchir le serveur média, ignorer. Aucune suppression :
// aucune API ne supprime un fichier quelconque.
import type { MediaServer, OrphanEntry } from '@hubarr/shared';
import { MEDIA_SERVERS, formatBytes, sizeParts } from '@hubarr/shared';
import { useQueryClient } from '@tanstack/vue-query';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { apiErrorText } from '../../app/api/error-text';
import { relativeTime, useFormat } from '../../app/format';
import { useNotifyStore } from '../../app/stores/notify';
import EmptyState from '../../components/EmptyState.vue';
import LibraryPagination from '../../components/LibraryPagination.vue';
import PageHeader from '../../components/ds/PageHeader.vue';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import ServiceDot from '../../components/ds/ServiceDot.vue';
import StatTile from '../../components/ds/StatTile.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import {
  msBlock,
  msContentCopy,
  msDescription,
  msDownload,
  msFolderOpen,
  msFolder,
  msMoreVert,
  msRefresh,
  msSync,
  msTune,
} from '../../components/symbols';
import { pageCount, pageOf } from '../cleanup/cleanup-api';
import SectionTabs from '../activity/SectionTabs.vue';
import { MAINTENANCE_ROUTES, MAINTENANCE_SECTIONS } from '../maintenance/maintenance-nav';
import { settingsLocation } from '../settings/sections';
import OrphanIdentifiedImportDialog from './OrphanIdentifiedImportDialog.vue';
import OrphanImportDialog from './OrphanImportDialog.vue';
import {
  ORPHANS_KEY,
  ORPHANS_PAGE_SIZE,
  entryActions,
  filterEntries,
  identifiedService,
  isWithin,
  orphansApi,
  HIDEABLE_KINDS,
  readHiddenKinds,
  saveHiddenKinds,
  totalBytes,
  useOrphans,
  useOrphansRefresh,
  withoutEntries,
  type HideableKind,
  type OrphanFilter,
  type OrphanServiceFilter,
} from './orphans-api';

const { t, locale } = useI18n();
const { smAndDown } = useDisplay();
const format = useFormat();
const notify = useNotifyStore();
const client = useQueryClient();
const orphans = useOrphans();
const refresh = useOrphansRefresh();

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

const data = computed(() => orphans.data.value);
const result = computed(() => data.value?.result ?? null);
const items = computed(() => result.value?.items ?? []);
const servers = computed(() =>
  result.value === null
    ? []
    : MEDIA_SERVERS.map((server) => ({
        server,
        state: result.value?.servers[server] ?? 'unconfigured',
      })),
);

const filter = ref<OrphanFilter>('all');
const service = ref<OrphanServiceFilter>('all');
// « Musique » (lot 35c) et « Livres » (lot 36c) seulement si le dernier calcul
// a trouvé des entrées de Lidarr ou de Chaptarr.
const serviceOptions = computed(() =>
  (['all', 'radarr', 'sonarr', 'lidarr', 'chaptarr'] as const)
    .filter(
      (value) =>
        (value !== 'lidarr' && value !== 'chaptarr') ||
        items.value.some((item) => item.service === value),
    )
    .map((value) => ({
      value,
      label: t(`orphans.service.${value}`),
      dataTest: `orphans-service-${value}`,
    })),
);
// « Masquer les non suivis », « Masquer les dossiers vides » : natures écartées
// de la liste et des totaux, mémorisées par navigateur. L'indicateur des non
// suivis garde son nombre et les réaffiche d'un clic.
const hidden = ref<HideableKind[]>(readHiddenKinds());
watch(hidden, (kinds) => {
  saveHiddenKinds(kinds);
  if (kinds.includes('untracked') && filter.value === 'untracked') filter.value = 'all';
});
function hiddenModel(kind: HideableKind) {
  return computed({
    get: () => hidden.value.includes(kind),
    set: (value: boolean) => {
      hidden.value = HIDEABLE_KINDS.filter((entry) =>
        entry === kind ? value : hidden.value.includes(entry),
      );
    },
  });
}
const hideUntracked = hiddenModel('untracked');
const hideEmpty = hiddenModel('empty_folder');
const ofService = computed(() => filterEntries(items.value, 'all', service.value, hidden.value));
const shown = computed(() => filterEntries(items.value, filter.value, service.value, hidden.value));
const countOf = (value: OrphanFilter) =>
  filterEntries(
    items.value,
    value,
    service.value,
    value === 'untracked' ? hidden.value.filter((kind) => kind !== 'untracked') : hidden.value,
  ).length;
const toggleFilter = (value: OrphanFilter) => {
  if (value === 'untracked') hideUntracked.value = false;
  filter.value = filter.value === value ? 'all' : value;
};

const page = ref(1);
const totalPages = computed(() => pageCount(shown.value.length, ORPHANS_PAGE_SIZE));
const paged = computed(() => pageOf(shown.value, page.value, ORPHANS_PAGE_SIZE));
watch([filter, service, hidden], () => {
  page.value = 1;
});
watch(totalPages, (count) => {
  if (page.value > count) page.value = count;
});

const total = computed(
  () => sizeParts(totalBytes(ofService.value), locale.value) ?? { value: '0', unit: '' },
);
const subtitle = computed(() => {
  if (result.value === null) return null;
  const at = Date.parse(result.value.computedAt);
  return t('orphans.subtitle', {
    when: relativeTime(at, Math.max(now.value, at), locale.value),
    folders: result.value.scannedFolders,
  });
});

const serverName = (server: MediaServer) => t(`orphans.server.${server}`);
const kindColor = (kind: OrphanEntry['kind']) =>
  kind === 'untracked' ? 'warning' : kind === 'not_in_media_server' ? 'info' : undefined;

/** Présence sur les serveurs média, pour la méta de la ligne. */
function presence(item: OrphanEntry): string | null {
  if (item.kind === 'not_in_media_server') {
    return t('orphans.item.missing_from', { servers: item.missingFrom.map(serverName).join(', ') });
  }
  if (item.inMediaServer === true) return t('orphans.item.in_media_server');
  if (item.inMediaServer === false) return t('orphans.item.not_in_media_server');
  return null;
}

// ── Actions ─────────────────────────────────────────────────────────────────
const busy = ref<string | null>(null);
const importing = ref<OrphanEntry | null>(null);
const importOpen = computed({
  get: () => importing.value !== null,
  set: (value: boolean) => {
    if (!value) importing.value = null;
  },
});

function forget(match: (entry: OrphanEntry) => boolean): void {
  client.setQueryData(ORPHANS_KEY, withoutEntries(client.getQueryData(ORPHANS_KEY), match));
}

async function copyPath(item: OrphanEntry): Promise<void> {
  try {
    await navigator.clipboard.writeText(item.path);
    notify.success('common.labels.copied', undefined, { history: false });
  } catch {
    notify.error('orphans.item.copy_failed', undefined, { history: false });
  }
}

async function ignore(item: OrphanEntry): Promise<void> {
  busy.value = item.key;
  try {
    await orphansApi.action('ignore', item.key);
    forget((entry) => isWithin(entry, item));
    notify.success('orphans.done.ignore', { name: item.name });
  } catch (error) {
    notify.error('common.labels.text', { text: apiErrorText(error, t, 'error.generic.message') });
  } finally {
    busy.value = null;
  }
}

async function refreshMedia(item: OrphanEntry): Promise<void> {
  busy.value = item.key;
  try {
    await orphansApi.action('refresh-media', item.key);
    notify.success('orphans.done.refresh_media', { name: item.name });
  } catch (error) {
    notify.error('common.labels.text', { text: apiErrorText(error, t, 'error.generic.message') });
  } finally {
    busy.value = null;
  }
}

async function recompute(): Promise<void> {
  try {
    const response = await refresh.mutateAsync();
    if (response.error !== null) notify.error(`orphans.error.${response.error}`);
  } catch (error) {
    notify.error('common.labels.text', { text: apiErrorText(error, t, 'error.generic.message') });
  }
}
</script>

<template>
  <v-container fluid class="orphans py-4" data-test="orphans-view">
    <PageHeader :title="t('maintenance.title')" :subtitle="smAndDown ? null : subtitle">
      <v-btn
        :icon="smAndDown"
        :prepend-icon="smAndDown ? undefined : msRefresh"
        variant="tonal"
        :loading="refresh.isPending.value || data?.running === true"
        :aria-label="t('orphans.refresh')"
        data-test="orphans-refresh"
        @click="recompute"
      >
        <v-icon v-if="smAndDown" :icon="msRefresh" />
        <template v-else>{{ t('orphans.refresh') }}</template>
      </v-btn>
      <v-btn
        :icon="msTune"
        variant="text"
        :to="settingsLocation('orphans')"
        :aria-label="t('orphans.settings.title')"
        :title="t('orphans.settings.title')"
        data-test="orphans-settings"
      />
    </PageHeader>
    <SectionTabs
      section="orphans"
      :sections="MAINTENANCE_SECTIONS"
      :routes="MAINTENANCE_ROUTES"
      label-prefix="maintenance.tab"
    />

    <v-progress-linear v-if="orphans.isPending.value" indeterminate color="primary" />
    <EmptyState
      v-else-if="orphans.isError.value"
      :title="t('error.generic.title')"
      :text="apiErrorText(orphans.error.value, t, 'error.generic.message')"
    >
      <v-btn variant="tonal" @click="orphans.refetch()">{{ t('common.action.retry') }}</v-btn>
    </EmptyState>
    <template v-else>
      <v-alert
        v-if="data?.error"
        type="error"
        variant="tonal"
        class="mb-4"
        data-test="orphans-error"
        >{{ t(`orphans.error.${data.error}`) }}</v-alert
      >
      <v-alert
        v-if="result && result.failed.length > 0"
        type="warning"
        variant="tonal"
        class="mb-4"
        >{{ t('orphans.failed', { names: result.failed.join(', ') }) }}</v-alert
      >
      <template v-for="entry in servers" :key="entry.server">
        <v-alert
          v-if="entry.state === 'error' || entry.state === 'unmatched'"
          type="warning"
          variant="tonal"
          class="mb-4"
          :data-test="`orphans-server-${entry.server}`"
        >
          {{ t(`orphans.server_state.${entry.state}`, { server: serverName(entry.server) }) }}
          <template v-if="entry.state === 'unmatched'" #append>
            <v-btn variant="text" size="small" :to="settingsLocation('orphans')">{{
              t('orphans.server_state.configure')
            }}</v-btn>
          </template>
        </v-alert>
      </template>

      <EmptyState
        v-if="result === null"
        :icon="msFolderOpen"
        :title="t('orphans.never.title')"
        :text="t('orphans.never.text')"
      >
        <v-btn
          color="primary"
          variant="flat"
          :loading="refresh.isPending.value"
          data-test="orphans-first-run"
          @click="recompute"
          >{{ t('orphans.refresh') }}</v-btn
        >
      </EmptyState>
      <template v-else>
        <div class="orphans__stats" data-test="orphans-stats">
          <StatTile :label="t('orphans.stats.size')" :value="total.value" :unit="total.unit" />
          <StatTile
            :label="t('orphans.stats.untracked')"
            :value="countOf('untracked')"
            :color="countOf('untracked') > 0 ? 'warning' : undefined"
            clickable
            :active="filter === 'untracked'"
            data-test="orphans-stat-untracked"
            @click="toggleFilter('untracked')"
          />
          <StatTile
            :label="t('orphans.stats.not_in_media_server')"
            :value="countOf('not_in_media_server')"
            :color="countOf('not_in_media_server') > 0 ? 'info' : undefined"
            clickable
            :active="filter === 'not_in_media_server'"
            data-test="orphans-stat-media"
            @click="toggleFilter('not_in_media_server')"
          />
          <StatTile
            :label="t('orphans.stats.leftovers')"
            :value="countOf('leftovers')"
            clickable
            :active="filter === 'leftovers'"
            data-test="orphans-stat-leftovers"
            @click="toggleFilter('leftovers')"
          />
        </div>

        <div class="orphans__toolbar">
          <h2 class="text-title-medium">
            {{ t('orphans.list_title', { count: shown.length }) }}
          </h2>
          <div class="orphans__filters">
            <v-switch
              v-model="hideUntracked"
              color="primary"
              inset
              hide-details
              density="compact"
              :label="t('orphans.hide_untracked')"
              data-test="orphans-hide-untracked"
            />
            <v-switch
              v-model="hideEmpty"
              color="primary"
              inset
              hide-details
              density="compact"
              :label="t('orphans.hide_empty')"
              data-test="orphans-hide-empty"
            />
            <SegmentedControl
              v-model="service"
              :options="serviceOptions"
              :aria-label="t('orphans.service.label')"
              :block="smAndDown"
            />
          </div>
        </div>

        <EmptyState
          v-if="shown.length === 0"
          inline
          :title="t('orphans.empty.title')"
          :text="t('orphans.empty.text')"
        />
        <div v-else class="orphans__results">
          <v-card class="orphans__list" data-test="orphans-list">
            <template v-for="(item, index) in paged" :key="item.key">
              <v-divider v-if="index > 0" />
              <div class="orphans__item" :data-orphan-key="item.key" data-test="orphans-item">
                <v-icon
                  :icon="item.folder ? msFolder : msDescription"
                  color="muted"
                  class="orphans__icon"
                />
                <div class="orphans__body">
                  <div class="text-body-large font-weight-medium orphans__name" :title="item.path">
                    {{ item.name }}
                  </div>
                  <div class="orphans__meta text-body-small text-muted">
                    <span class="d-inline-flex align-center ga-1"
                      ><ServiceDot :service="item.service" />{{ item.instance }}</span
                    >
                    <span v-if="item.title">{{ item.title }}</span>
                    <span v-if="item.folder && item.fileCount > 0">{{
                      t('orphans.item.files', { count: item.fileCount })
                    }}</span>
                    <span v-if="smAndDown && item.sizeBytes > 0" class="mono">{{
                      formatBytes(item.sizeBytes, locale)
                    }}</span>
                    <span v-if="item.modifiedAt">{{
                      t('orphans.item.modified', { date: format.date(item.modifiedAt) })
                    }}</span>
                    <span v-if="presence(item)">{{ presence(item) }}</span>
                  </div>
                  <div class="orphans__chips">
                    <StatusChip
                      size="x-small"
                      :color="kindColor(item.kind)"
                      :label="t(`orphans.kind.${item.kind}`)"
                    />
                  </div>
                </div>
                <span v-if="!smAndDown && item.sizeBytes > 0" class="mono orphans__size">{{
                  formatBytes(item.sizeBytes, locale)
                }}</span>
                <v-menu location="bottom end">
                  <template #activator="{ props: menuProps }">
                    <v-btn
                      v-bind="menuProps"
                      :icon="msMoreVert"
                      variant="text"
                      :loading="busy === item.key"
                      :aria-label="t('orphans.item.actions', { name: item.name })"
                      data-test="orphans-item-menu"
                    />
                  </template>
                  <v-list density="compact">
                    <v-list-item
                      :prepend-icon="msContentCopy"
                      :title="t('orphans.action.copy')"
                      data-test="orphans-item-copy"
                      @click="copyPath(item)"
                    />
                    <v-list-item
                      v-if="entryActions(item).import"
                      :prepend-icon="msDownload"
                      :title="t('orphans.action.import')"
                      data-test="orphans-item-import"
                      @click="importing = item"
                    />
                    <v-list-item
                      v-if="entryActions(item).refreshMedia"
                      :prepend-icon="msSync"
                      :title="t('orphans.action.refresh_media')"
                      data-test="orphans-item-refresh-media"
                      @click="refreshMedia(item)"
                    />
                    <v-list-item
                      :prepend-icon="msBlock"
                      :title="t('orphans.action.ignore')"
                      data-test="orphans-item-ignore"
                      @click="ignore(item)"
                    />
                  </v-list>
                </v-menu>
              </div>
            </template>
          </v-card>
          <LibraryPagination
            v-if="totalPages > 1"
            class="mt-4"
            :page="page"
            :total-pages="totalPages"
            :total="shown.length"
            :library-total="items.length"
            :per-page="ORPHANS_PAGE_SIZE"
            i18n-prefix="orphans.pagination"
            data-test="orphans-pagination"
            @update:page="(value: number) => (page = value)"
          />
          <p class="text-body-small text-muted mt-4">{{ t('orphans.no_delete') }}</p>
        </div>
      </template>
    </template>

    <!--
      Lidarr (lot 35d), Chaptarr (lot 36d) : fichiers identifiés par
      l'application, sans correspondance à corriger.
    -->
    <OrphanIdentifiedImportDialog
      v-if="importing && identifiedService(importing)"
      v-model="importOpen"
      :item="importing"
      @imported="(item: OrphanEntry) => forget((entry) => entry.key === item.key)"
    />
    <OrphanImportDialog
      v-else-if="importing"
      v-model="importOpen"
      :item="importing"
      @imported="(item: OrphanEntry) => forget((entry) => entry.key === item.key)"
    />
  </v-container>
</template>

<style scoped>
.orphans__stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 24px;
}
.orphans__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}
.orphans__toolbar h2 {
  margin: 0;
}
.orphans__filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
}
.orphans__item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 8px 10px 16px;
}
.orphans__icon {
  flex: none;
}
.orphans__body {
  flex: 1;
  min-width: 0;
}
.orphans__name {
  overflow-wrap: anywhere;
}
.orphans__meta {
  display: flex;
  flex-wrap: wrap;
  column-gap: 12px;
  row-gap: 2px;
}
.orphans__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 4px;
}
.orphans__size {
  white-space: nowrap;
}
.orphans__results {
  margin-bottom: 32px;
}
@media (max-width: 959px) {
  .orphans__stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .orphans__toolbar,
  .orphans__filters {
    flex-direction: column;
    align-items: stretch;
  }
}
</style>
