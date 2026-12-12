<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Page des indexeurs Prowlarr (`prowlarr/index.html.twig`, route n° 238) :
// tuiles, santé, liste des indexeurs (tableau sur grand écran, cartes sur
// mobile) avec filtre, test, bascule, modification, suppression ; tester
// tout, synchroniser les applications, ajouter ; fiche d'un indexeur.
// Hubarr ajoute la sélection et les actions en masse (P3c.2). La recherche
// multi-indexeurs et les applications ont leurs onglets (plan des écarts D3).
// Cinéma (design/cinema/DESIGN.md §4 Indexeurs, `PC-Indexeurs`,
// `B2-Indexeurs`) : tableau en carte sur PC, une carte par indexeur sur mobile.
import {
  PROWLARR_INDEXER_FILTERS,
  SERVICE_SETTINGS,
  type ProwlarrIndexer,
  type ProwlarrIndexerBulkRequest,
  type ProwlarrIndexerFilter,
  type ProwlarrOverview,
} from '@hubarr/shared';
import {
  msAdd,
  msCheck,
  msClose,
  msDelete,
  msEdit,
  msMoreVert,
  msScience,
  msSearch,
  msSync,
  msBlock,
  msCheckCircle,
  msWarning,
} from '../../components/symbols';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { apiErrorText } from '../../app/api/error-text';
import { useFormat } from '../../app/format';
import { fillLegacy } from '../../app/legacy-template';
import { useFabQueryAction } from '../../app/service-chrome';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import type { AdminFeedback } from '../arr-admin/admin-api';
import { useConfirmAction } from '../arr-admin/admin-api';
import { useArrCommand } from '../movies/useArrCommand';
import IndexerBulkDialog from './IndexerBulkDialog.vue';
import IndexerDialog from './IndexerDialog.vue';
import IndexerInfoDialog from './IndexerInfoDialog.vue';
import ProwlarrNav from './ProwlarrNav.vue';
import {
  filterIndexers,
  indexerHealth,
  indexerPayload,
  initialIndexerForm,
  withIndexerEnabled,
} from './indexers';
import { prowlarrApi, prowlarrKeys } from './prowlarr-api';
import StatusDot from '../../components/ds/StatusDot.vue';
import type { StatusKind } from '../../components/ds/status';
import { useOptimisticToggle } from '../../app/optimistic-toggle';
import { useSessionStore } from '../../app/stores/session';
import { vWrite } from '../../app/access';

const { t } = useI18n();
const format = useFormat();
const { mdAndDown, smAndDown } = useDisplay();
const queryClient = useQueryClient();
const session = useSessionStore();
const confirm = useConfirmAction();

const overview = useQuery({
  queryKey: prowlarrKeys.overview,
  queryFn: ({ signal }) => prowlarrApi.overview(signal),
  placeholderData: keepPreviousData,
  retry: false,
});
const data = computed(() => overview.data.value ?? null);
const feedback = ref<AdminFeedback | null>(null);

// ── Filtre et sélection ──────────────────────────────────────────────────────

const filter = ref<ProwlarrIndexerFilter>('all');
const filterItems = computed(() =>
  PROWLARR_INDEXER_FILTERS.map((value) => ({ value, title: t(`prowlarr.index.filter_${value}`) })),
);
const indexers = computed(() => filterIndexers(data.value?.indexers ?? [], filter.value));
const selected = ref<number[]>([]);
watch([filter, () => data.value?.indexers], () => {
  const visible = new Set(indexers.value.map((indexer) => indexer.id));
  selected.value = selected.value.filter((id) => visible.has(id));
});
const allSelected = computed(
  () => indexers.value.length > 0 && selected.value.length === indexers.value.length,
);
function toggleAll(): void {
  selected.value = allSelected.value ? [] : indexers.value.map((indexer) => indexer.id);
}
function toggleSelected(id: number): void {
  selected.value = selected.value.includes(id)
    ? selected.value.filter((item) => item !== id)
    : [...selected.value, id];
}

async function refresh(): Promise<void> {
  await queryClient.invalidateQueries({ queryKey: prowlarrKeys.all });
}

// ── Actions d'une ligne ──────────────────────────────────────────────────────

const rowTests = reactive(new Map<number, 'pending' | 'ok' | 'failed'>());
async function testIndexer(indexer: ProwlarrIndexer): Promise<void> {
  rowTests.set(indexer.id, 'pending');
  try {
    const raw = await prowlarrApi.indexer(indexer.id);
    const result = await prowlarrApi.testIndexer(indexerPayload(raw, initialIndexerForm(raw, [])));
    rowTests.set(indexer.id, result.ok ? 'ok' : 'failed');
    feedback.value = result.ok
      ? { type: 'success', text: `${indexer.name} — ${t('prowlarr.common.test_success')}` }
      : {
          type: 'error',
          text: `${indexer.name} — ${fillLegacy(t('prowlarr.common.test_failure_tpl'), {
            ERROR: result.message ?? '—',
          })}`,
        };
  } catch (failure) {
    rowTests.set(indexer.id, 'failed');
    feedback.value = {
      type: 'error',
      text: `${indexer.name} — ${apiErrorText(failure, t, 'prowlarr.common.error')}`,
    };
  }
  setTimeout(() => rowTests.delete(indexer.id), 3_000);
}

const toggling = ref<number | null>(null);
// Interrupteur de l'indexeur : bascule immédiate, état de Prowlarr au retour.
const enabledToggle = useOptimisticToggle<number>();
async function toggleIndexer(indexer: ProwlarrIndexer): Promise<void> {
  toggling.value = indexer.id;
  try {
    const result = await prowlarrApi.toggleIndexer(indexer.id);
    queryClient.setQueryData<ProwlarrOverview>(prowlarrKeys.overview, (current) =>
      current ? withIndexerEnabled(current, indexer.id, result.enabled) : current,
    );
  } catch (failure) {
    feedback.value = {
      type: 'error',
      text: fillLegacy(t('prowlarr.common.error_tpl'), {
        ERROR: apiErrorText(failure, t, 'prowlarr.index.error_save_failed'),
      }),
    };
  } finally {
    toggling.value = null;
  }
}

function askDelete(id: number, name: string): void {
  confirm.ask(
    fillLegacy(t('prowlarr.index.confirm_delete_indexer_tpl'), { NAME: name }),
    async () => {
      try {
        await prowlarrApi.deleteIndexer(id);
        info.open = false;
        feedback.value = null;
        await refresh();
      } catch (failure) {
        feedback.value = {
          type: 'error',
          text: fillLegacy(t('prowlarr.common.error_tpl'), {
            ERROR: apiErrorText(failure, t, 'prowlarr.common.error'),
          }),
        };
      }
    },
  );
}

// ── Tester tout, synchroniser ────────────────────────────────────────────────

const testingAll = ref(false);
async function testAll(): Promise<void> {
  testingAll.value = true;
  try {
    const result = await prowlarrApi.testAll();
    const names = new Map(
      (data.value?.indexers ?? []).map((indexer) => [indexer.id, indexer.name]),
    );
    const failures = result.results
      .filter((item) => !item.isValid)
      .map(
        (item) =>
          `${names.get(item.id) ?? `#${item.id}`}${item.message ? ` : ${item.message}` : ''}`,
      );
    feedback.value = result.ok
      ? { type: 'success', text: t('prowlarr.index.test_all_ok') }
      : {
          type: 'warning',
          text: [t('prowlarr.index.test_all_errors'), ...failures].join('\n'),
        };
    await refresh();
  } catch (failure) {
    feedback.value = { type: 'error', text: apiErrorText(failure, t, 'prowlarr.common.error') };
  } finally {
    testingAll.value = false;
  }
}

const commands = useArrCommand({ statusOf: (_slug, id) => prowlarrApi.commandStatus(id) });
const sync = reactive<{ running: boolean; label: string | null }>({ running: false, label: null });
async function syncApps(): Promise<void> {
  sync.running = true;
  sync.label = null;
  try {
    const started = await prowlarrApi.command('ApplicationIndexerSync');
    if (started.cmdId !== null) {
      const result = await commands.follow('', started.cmdId, (tick) => {
        sync.label = tick.status.status;
      });
      if (result.outcome === 'stopped') return;
      feedback.value =
        result.outcome === 'completed'
          ? { type: 'success', text: t('prowlarr.index.sync_done') }
          : { type: 'error', text: t('prowlarr.index.sync_failed') };
    } else {
      feedback.value = { type: 'success', text: t('prowlarr.index.sync_done') };
    }
  } catch (failure) {
    feedback.value = {
      type: 'error',
      text: `${t('prowlarr.index.sync_failed')} — ${apiErrorText(failure, t, 'prowlarr.common.error')}`,
    };
  } finally {
    sync.running = false;
    sync.label = null;
  }
}

// ── Dialogues ────────────────────────────────────────────────────────────────

const editor = reactive<{ open: boolean; id: number | null }>({ open: false, id: null });
function openEditor(id: number | null): void {
  editor.id = id;
  editor.open = true;
}
// FAB du service (barre basse, mobile, P5b.4) : `?action=add`.
useFabQueryAction('add', () => {
  openEditor(null);
});
async function onSaved(message: string): Promise<void> {
  feedback.value = { type: 'success', text: message };
  await refresh();
}

const info = reactive<{ open: boolean; id: number | null }>({ open: false, id: null });
function openInfo(id: number): void {
  info.id = id;
  info.open = true;
}
function editFromInfo(id: number): void {
  info.open = false;
  openEditor(id);
}

// ── Actions en masse ─────────────────────────────────────────────────────────

const bulk = reactive({ editOpen: false, saving: false });
async function runBulk(action: () => Promise<unknown>, successText: string): Promise<boolean> {
  bulk.saving = true;
  try {
    await action();
    feedback.value = { type: 'success', text: successText };
    selected.value = [];
    await refresh();
    return true;
  } catch (failure) {
    feedback.value = {
      type: 'error',
      text: apiErrorText(failure, t, 'prowlarr.index.bulk.error'),
    };
    return false;
  } finally {
    bulk.saving = false;
  }
}
function bulkEnable(enable: boolean): void {
  const ids = [...selected.value];
  void runBulk(
    () => prowlarrApi.bulkUpdate({ ids, enable }),
    t('prowlarr.index.bulk.saved', { count: ids.length }),
  );
}
async function bulkSave(request: ProwlarrIndexerBulkRequest): Promise<void> {
  const ok = await runBulk(
    () => prowlarrApi.bulkUpdate(request),
    t('prowlarr.index.bulk.saved', { count: request.ids.length }),
  );
  if (ok) bulk.editOpen = false;
}
function bulkDelete(): void {
  const ids = [...selected.value];
  confirm.ask(t('prowlarr.index.bulk.confirm_delete', { count: ids.length }), () =>
    runBulk(
      () => prowlarrApi.bulkDelete(ids),
      t('prowlarr.index.bulk.deleted', { count: ids.length }),
    ),
  );
}

// ── Affichage ────────────────────────────────────────────────────────────────

/** Sous-titre : « Prowlarr · 3 indexeurs · 2 actifs · 4 applications synchronisées ». */
const subtitle = computed(() => {
  const parts: string[] = [SERVICE_SETTINGS.prowlarr.label];
  const current = data.value;
  if (current) {
    parts.push(t('prowlarr.index.summary_indexers', { count: current.totals.total }));
    parts.push(t('prowlarr.index.summary_active', { count: current.totals.enabled }));
    parts.push(t('prowlarr.index.summary_apps', { count: current.applications.length }));
  }
  return parts.join(' · ');
});
const HEALTH_KINDS: Record<'ok' | 'error' | 'disabled', StatusKind> = {
  ok: 'downloaded',
  error: 'error',
  disabled: 'unmonitored',
};
const capabilities = (indexer: ProwlarrIndexer): string[] =>
  [indexer.supportsRss ? 'RSS' : null, indexer.supportsSearch ? 'Search' : null].filter(
    (part) => part !== null,
  );
const privacyKey = (privacy: string | null) =>
  privacy === 'private'
    ? 'prowlarr.index.privacy_private'
    : privacy === 'semiPrivate'
      ? 'prowlarr.index.privacy_semi'
      : 'prowlarr.index.privacy_public';
const protocolLabel = (protocol: string) =>
  protocol === 'torrent' ? 'Torrent' : protocol === 'usenet' ? 'Usenet' : protocol;
const privacyColor = (privacy: string | null) =>
  privacy === 'private' ? 'error' : privacy === 'semiPrivate' ? 'warning' : 'success';
const healthTitle = (indexer: ProwlarrIndexer) =>
  indexer.status?.disabledTill
    ? t('prowlarr.index.status_disabled_till', {
        date: format.dateTime(indexer.status.disabledTill),
      })
    : undefined;
const testIcon = (id: number) =>
  rowTests.get(id) === 'ok' ? msCheck : rowTests.get(id) === 'failed' ? msClose : msScience;
const testColor = (id: number) =>
  rowTests.get(id) === 'ok' ? 'success' : rowTests.get(id) === 'failed' ? 'error' : undefined;
</script>

<template>
  <v-container
    fluid
    class="prowlarr-indexers hb-page"
    :class="{ 'hb-page--fab': smAndDown }"
    data-test="prowlarr-indexers"
  >
    <ServiceDownBanner service="prowlarr" />
    <ProwlarrNav>
      <template #subtitle>
        <span data-test="prowlarr-subtitle">{{ subtitle }}</span>
      </template>
      <template #actions>
        <v-menu v-if="smAndDown" location="bottom end">
          <template #activator="{ props: menu }">
            <v-btn
              v-write
              v-bind="menu"
              :icon="msMoreVert"
              variant="outlined"
              :disabled="data === null"
              :aria-label="t('prowlarr.index.page_actions')"
              data-test="prowlarr-page-more"
            />
          </template>
          <v-list density="compact">
            <v-list-item :prepend-icon="msScience" data-test="prowlarr-test-all" @click="testAll">
              <v-list-item-title>{{ t('prowlarr.index.test_all_btn') }}</v-list-item-title>
            </v-list-item>
            <v-list-item
              :prepend-icon="msSync"
              :disabled="sync.running"
              data-test="prowlarr-sync"
              @click="syncApps"
            >
              <v-list-item-title>{{
                sync.label ?? t('prowlarr.index.sync_apps_long')
              }}</v-list-item-title>
            </v-list-item>
          </v-list>
        </v-menu>
        <template v-else>
          <v-btn
            v-write
            variant="outlined"
            :prepend-icon="msSearch"
            :to="{ name: 'prowlarr-search' }"
            data-test="prowlarr-search-link"
            >{{ t('prowlarr.index.search_btn') }}</v-btn
          >
          <v-btn
            v-write
            variant="outlined"
            :prepend-icon="msScience"
            :loading="testingAll"
            :title="t('prowlarr.index.test_all_title')"
            :disabled="data === null"
            data-test="prowlarr-test-all"
            @click="testAll"
            >{{ t('prowlarr.index.test_all_btn') }}</v-btn
          >
          <v-btn
            v-write
            variant="outlined"
            :prepend-icon="msSync"
            :loading="sync.running && sync.label === null"
            :disabled="data === null || sync.running"
            :title="t('prowlarr.index.sync_apps_title')"
            data-test="prowlarr-sync"
            @click="syncApps"
            >{{ sync.label ?? t('prowlarr.index.sync_apps_long') }}</v-btn
          >
          <v-btn
            v-write
            color="primary"
            variant="flat"
            :prepend-icon="msAdd"
            :disabled="data === null"
            data-test="prowlarr-add"
            @click="openEditor(null)"
            >{{ t('prowlarr.common.add') }}</v-btn
          >
        </template>
      </template>
    </ProwlarrNav>

    <v-alert
      v-if="feedback"
      :type="feedback.type"
      variant="tonal"
      density="compact"
      closable
      class="mb-3 prowlarr-indexers__feedback"
      data-test="prowlarr-feedback"
      @click:close="feedback = null"
      >{{ feedback.text }}</v-alert
    >
    <v-alert
      v-if="overview.isError.value"
      type="error"
      variant="tonal"
      density="compact"
      class="mb-3"
      data-test="prowlarr-error"
      >{{ t('prowlarr.common.error_unreachable') }}</v-alert
    >
    <v-progress-linear v-else-if="overview.isPending.value" indeterminate color="primary" />

    <template v-if="data">
      <!-- Santé : bandeau teinté par alerte, avec journaux et test -->
      <div v-if="data.health.length > 0" class="health-banners" data-test="prowlarr-health">
        <div
          v-for="(item, index) in data.health"
          :key="index"
          class="health-banner"
          :class="{ 'health-banner--error': item.type === 'error' }"
        >
          <span class="health-banner__icon"><v-icon :icon="msWarning" size="20" /></span>
          <div class="health-banner__text">
            <div class="health-banner__title">{{ item.message }}</div>
            <div v-if="item.source" class="health-banner__source">{{ item.source }}</div>
          </div>
          <div class="health-banner__actions">
            <v-btn
              v-if="session.isAdmin"
              variant="outlined"
              size="small"
              :to="{ name: 'prowlarr-logs' }"
              data-test="prowlarr-health-logs"
              >{{ t('prowlarr.index.view_logs') }}</v-btn
            >
            <v-btn
              v-write
              :color="item.type === 'error' ? 'error' : 'warning'"
              variant="flat"
              size="small"
              :prepend-icon="msScience"
              :loading="testingAll"
              data-test="prowlarr-health-test"
              @click="testAll"
              >{{ t('prowlarr.common.test') }}</v-btn
            >
          </div>
        </div>
      </div>

      <v-select
        v-model="filter"
        :items="filterItems"
        :label="t('prowlarr.index.filter_title')"
        :aria-label="t('prowlarr.index.filter_label')"
        hide-details
        class="prowlarr-indexers__filter"
        data-test="prowlarr-filter"
      />

      <!-- Indexeurs : tableau (grand écran) -->
      <v-card v-if="!mdAndDown" variant="outlined" class="idx-table">
        <v-table>
          <colgroup>
            <col class="idx-col--check" />
            <col />
            <col class="idx-col--protocol" />
            <col class="idx-col--caps" />
            <col class="idx-col--priority" />
            <col class="idx-col--queries" />
            <col class="idx-col--count" />
            <col class="idx-col--count" />
            <col class="idx-col--state" />
            <col class="idx-col--more" />
          </colgroup>
          <thead>
            <tr>
              <th>
                <v-checkbox-btn
                  v-write
                  :model-value="allSelected"
                  :indeterminate="selected.length > 0 && !allSelected"
                  :aria-label="t('media.films.bulk.select_all')"
                  density="compact"
                  data-test="prowlarr-select-all"
                  @update:model-value="toggleAll"
                />
              </th>
              <th>{{ t('prowlarr.index.col_indexer') }}</th>
              <th>{{ t('prowlarr.index.col_protocol') }}</th>
              <th>{{ t('prowlarr.index.col_capabilities') }}</th>
              <th class="num">{{ t('prowlarr.index.col_priority') }}</th>
              <th class="num">{{ t('prowlarr.index.col_queries') }}</th>
              <th class="num">{{ t('prowlarr.index.col_grabs') }}</th>
              <th class="num">{{ t('prowlarr.index.col_failures') }}</th>
              <th>{{ t('prowlarr.index.col_state') }}</th>
              <th>
                <span class="d-sr-only">{{ t('prowlarr.index.col_actions') }}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="indexer in indexers"
              :key="indexer.id"
              :class="{ 'idx-row--off': !indexer.enabled }"
              data-test="prowlarr-indexer-row"
            >
              <td>
                <v-checkbox-btn
                  v-write
                  :model-value="selected.includes(indexer.id)"
                  :aria-label="indexer.name"
                  density="compact"
                  data-test="prowlarr-select"
                  @update:model-value="toggleSelected(indexer.id)"
                />
              </td>
              <td class="idx-cell--name">
                <a
                  href="#"
                  class="idx-name"
                  data-test="prowlarr-indexer-name"
                  @click.prevent="openInfo(indexer.id)"
                  >{{ indexer.name }}</a
                >
                <div class="idx-sub text-truncate">
                  {{
                    [t(privacyKey(indexer.privacy)), indexer.definitionName]
                      .filter((part) => part)
                      .join(' · ')
                  }}
                </div>
              </td>
              <td>{{ protocolLabel(indexer.protocol) }}</td>
              <td>
                <span class="idx-badges" data-test="prowlarr-indexer-caps">
                  <span v-for="cap in capabilities(indexer)" :key="cap" class="idx-badge">{{
                    cap
                  }}</span>
                </span>
              </td>
              <td class="num">{{ indexer.priority }}</td>
              <td class="num">{{ indexer.counters?.queries ?? '—' }}</td>
              <td class="num">{{ indexer.counters?.grabs ?? 0 }}</td>
              <td class="num" :class="{ 'text-error': (indexer.counters?.failures ?? 0) > 0 }">
                {{ indexer.counters?.failures ?? 0 }}
              </td>
              <td>
                <StatusDot
                  :status="HEALTH_KINDS[indexerHealth(indexer)]"
                  :label="t(`prowlarr.index.status_${indexerHealth(indexer)}`)"
                  :title="healthTitle(indexer)"
                  class="idx-health"
                  data-test="prowlarr-indexer-health"
                />
              </td>
              <td class="text-end">
                <v-menu location="bottom end">
                  <template #activator="{ props: menu }">
                    <v-btn
                      v-write
                      v-bind="menu"
                      :icon="rowTests.has(indexer.id) ? testIcon(indexer.id) : msMoreVert"
                      :color="testColor(indexer.id)"
                      :loading="rowTests.get(indexer.id) === 'pending' || toggling === indexer.id"
                      variant="text"
                      size="small"
                      :aria-label="t('prowlarr.index.more_actions', { name: indexer.name })"
                      data-test="prowlarr-indexer-more"
                    />
                  </template>
                  <v-list density="compact">
                    <v-list-item
                      :prepend-icon="msEdit"
                      data-test="prowlarr-indexer-edit"
                      @click="openEditor(indexer.id)"
                      ><v-list-item-title>{{
                        t('prowlarr.common.edit')
                      }}</v-list-item-title></v-list-item
                    >
                    <v-list-item
                      :prepend-icon="msScience"
                      data-test="prowlarr-indexer-test"
                      @click="testIndexer(indexer)"
                      ><v-list-item-title>{{
                        t('prowlarr.common.test')
                      }}</v-list-item-title></v-list-item
                    >
                    <v-list-item
                      :prepend-icon="indexer.enabled ? msBlock : msCheckCircle"
                      data-test="prowlarr-indexer-toggle"
                      @click="toggleIndexer(indexer)"
                      ><v-list-item-title>{{
                        t(indexer.enabled ? 'prowlarr.index.disable' : 'prowlarr.index.enable')
                      }}</v-list-item-title></v-list-item
                    >
                    <v-list-item
                      :prepend-icon="msDelete"
                      base-color="error"
                      data-test="prowlarr-indexer-delete"
                      @click="askDelete(indexer.id, indexer.name)"
                      ><v-list-item-title>{{
                        t('prowlarr.common.delete')
                      }}</v-list-item-title></v-list-item
                    >
                  </v-list>
                </v-menu>
              </td>
            </tr>
            <tr v-if="indexers.length === 0">
              <td colspan="10" class="text-center text-muted py-6" data-test="prowlarr-empty">
                {{ t('prowlarr.index.empty_indexers') }}
              </td>
            </tr>
          </tbody>
        </v-table>
      </v-card>

      <!-- Indexeurs : cartes (mobile) -->
      <div v-else class="idx-cards">
        <p
          v-if="indexers.length === 0"
          class="text-center text-muted py-6"
          data-test="prowlarr-empty"
        >
          {{ t('prowlarr.index.empty_indexers') }}
        </p>
        <v-card
          v-for="indexer in indexers"
          :key="indexer.id"
          variant="outlined"
          class="idx-card"
          :class="{ 'idx-card--off': !indexer.enabled }"
          data-test="prowlarr-indexer-row"
        >
          <div class="idx-card__main">
            <v-checkbox-btn
              v-write
              :model-value="selected.includes(indexer.id)"
              :aria-label="indexer.name"
              density="compact"
              class="idx-card__check"
              data-test="prowlarr-select"
              @update:model-value="toggleSelected(indexer.id)"
            />
            <div class="idx-card__body" @click="openInfo(indexer.id)">
              <div class="idx-card__name text-truncate" data-test="prowlarr-indexer-name">
                {{ indexer.name }}
              </div>
              <div class="idx-badges idx-card__badges">
                <span class="idx-badge idx-badge--info" data-test="prowlarr-indexer-protocol">{{
                  protocolLabel(indexer.protocol)
                }}</span>
                <span
                  class="idx-badge"
                  :class="`idx-badge--${privacyColor(indexer.privacy)}`"
                  data-test="prowlarr-indexer-privacy"
                  >{{ t(privacyKey(indexer.privacy)) }}</span
                >
                <StatusDot
                  :status="HEALTH_KINDS[indexerHealth(indexer)]"
                  :label="t(`prowlarr.index.status_${indexerHealth(indexer)}`)"
                  :title="healthTitle(indexer)"
                  class="idx-health"
                  data-test="prowlarr-indexer-health"
                />
              </div>
              <div class="idx-card__counters num">
                {{ t('prowlarr.index.col_queries') }} {{ indexer.counters?.queries ?? '—' }} ·
                {{ t('prowlarr.index.col_grabs') }} {{ indexer.counters?.grabs ?? 0 }} ·
                <span :class="{ 'text-error': (indexer.counters?.failures ?? 0) > 0 }"
                  >{{ t('prowlarr.index.col_failures') }}
                  {{ indexer.counters?.failures ?? 0 }}</span
                >
              </div>
            </div>
            <v-switch
              v-write
              :model-value="enabledToggle.value(indexer.id, indexer.enabled)"
              :loading="toggling === indexer.id"
              :aria-label="
                t(
                  indexer.enabled
                    ? 'prowlarr.index.toggle_disable_title'
                    : 'prowlarr.index.toggle_enable_title',
                )
              "
              color="primary"
              inset
              hide-details
              class="flex-grow-0"
              data-test="prowlarr-indexer-toggle"
              @update:model-value="
                enabledToggle.run(indexer.id, !indexer.enabled, () => toggleIndexer(indexer))
              "
            />
          </div>
          <div v-write class="idx-card__actions">
            <v-btn
              :icon="msEdit"
              variant="text"
              :aria-label="t('prowlarr.common.edit')"
              :title="t('prowlarr.common.edit')"
              data-test="prowlarr-indexer-edit"
              @click="openEditor(indexer.id)"
            />
            <v-btn
              :icon="testIcon(indexer.id)"
              :color="testColor(indexer.id)"
              variant="text"
              :loading="rowTests.get(indexer.id) === 'pending'"
              :aria-label="t('prowlarr.common.test')"
              :title="t('prowlarr.common.test')"
              data-test="prowlarr-indexer-test"
              @click="testIndexer(indexer)"
            />
            <v-btn
              :icon="msDelete"
              variant="text"
              color="error"
              :aria-label="t('prowlarr.common.delete')"
              :title="t('prowlarr.common.delete')"
              data-test="prowlarr-indexer-delete"
              @click="askDelete(indexer.id, indexer.name)"
            />
          </div>
        </v-card>
      </div>
    </template>

    <!-- Barre de sélection -->
    <v-sheet
      v-if="selected.length > 0"
      v-write
      class="prowlarr-indexers__bulk"
      data-test="prowlarr-bulk-bar"
    >
      <div class="d-flex flex-wrap align-center ga-2">
        <v-btn
          size="small"
          variant="tonal"
          :loading="bulk.saving"
          data-test="prowlarr-bulk-enable"
          @click="bulkEnable(true)"
          >{{ t('prowlarr.index.bulk.enable') }}</v-btn
        >
        <v-btn
          size="small"
          variant="tonal"
          :loading="bulk.saving"
          data-test="prowlarr-bulk-disable"
          @click="bulkEnable(false)"
          >{{ t('prowlarr.index.bulk.disable') }}</v-btn
        >
        <v-btn
          size="small"
          variant="tonal"
          data-test="prowlarr-bulk-edit"
          @click="bulk.editOpen = true"
          >{{ t('prowlarr.index.bulk.edit') }}</v-btn
        >
        <v-btn
          size="small"
          variant="tonal"
          color="error"
          data-test="prowlarr-bulk-delete"
          @click="bulkDelete"
          >{{ t('prowlarr.index.bulk.delete') }}</v-btn
        >
        <v-spacer />
        <v-btn size="small" variant="text" @click="selected = []">{{
          t('media.films.bulk.clear')
        }}</v-btn>
        <span class="text-body-small text-muted" data-test="prowlarr-bulk-count">{{
          t('prowlarr.index.bulk.selected', { count: selected.length })
        }}</span>
      </div>
    </v-sheet>

    <IndexerDialog v-model="editor.open" :indexer-id="editor.id" @saved="onSaved" />
    <IndexerInfoDialog
      v-model="info.open"
      :indexer-id="info.id"
      @edit="editFromInfo"
      @delete="askDelete"
    />
    <IndexerBulkDialog
      v-model="bulk.editOpen"
      :ids="selected"
      :saving="bulk.saving"
      @save="bulkSave"
    />
    <ConfirmDialog
      v-model="confirm.open.value"
      :message="confirm.message.value"
      danger
      @confirm="confirm.confirm"
    />
  </v-container>
</template>

<style scoped>
.prowlarr-indexers__feedback {
  white-space: pre-line;
}
/* Bandeaux de santé : encart au rayon 18 sur `warningSoft` / `errorSoft`. */
.health-banners {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 16px;
}
.health-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 16px;
  padding: 14px 16px;
  border-radius: var(--hb-radius-alert);
  background: rgb(var(--v-theme-warning-soft));
}
.health-banner--error {
  background: rgb(var(--v-theme-error-soft));
}
.health-banner__icon {
  display: inline-grid;
  flex: none;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  color: rgb(var(--v-theme-warning));
}
.health-banner--error .health-banner__icon {
  color: rgb(var(--v-theme-error));
}
.health-banner__text {
  flex: 1 1 240px;
  min-width: 0;
}
.health-banner__title {
  font-size: 0.875rem;
  font-weight: 700;
}
.health-banner__source {
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
}
.health-banner__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
/* Filtre : select de 200 px sur PC, pleine largeur sur mobile. */
.prowlarr-indexers__filter {
  margin-bottom: 16px;
}
@media (min-width: 960px) {
  .prowlarr-indexers__filter {
    max-width: 200px;
  }
}
/* Tableau (PC) : carte sans padding ; colonnes de `PC-Indexeurs`, écart 12 ;
   cellules de bord à 20 px. */
.idx-table {
  overflow: hidden;
}
.idx-table :deep(table) {
  table-layout: fixed;
}
.idx-table :deep(th),
.idx-table :deep(td) {
  padding-inline: 6px !important;
}
.idx-table :deep(tr > :first-child) {
  padding-inline-start: 20px !important;
}
.idx-table :deep(tr > :last-child) {
  padding-inline-end: 14px !important;
}
.idx-table :deep(tbody td) {
  font-size: 0.875rem;
}
.idx-col--check {
  width: 62px;
}
.idx-col--protocol {
  width: 122px;
}
.idx-col--caps {
  width: 15%;
}
.idx-col--priority,
.idx-col--count {
  width: 92px;
}
.idx-col--queries {
  width: 102px;
}
.idx-col--state {
  width: 132px;
}
.idx-col--more {
  width: 66px;
}
.idx-row--off {
  opacity: 0.7;
}
.idx-name {
  display: block;
  overflow: hidden;
  color: inherit;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.9375rem;
  font-weight: 700;
  text-decoration: none;
}
.idx-name:hover {
  text-decoration: underline;
}
.idx-sub {
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
}
.idx-health {
  font-size: 0.8125rem;
  font-weight: 700;
}
/* Badges de 24 px : capacités neutres ; protocole et confidentialité teintés. */
.idx-badges {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.idx-badge {
  display: inline-flex;
  align-items: center;
  height: var(--hb-badge-height);
  padding: 0 10px;
  border-radius: var(--hb-radius-badge);
  background: rgb(var(--v-theme-neutral-soft));
  color: rgb(var(--v-theme-neutral));
  font-size: 0.75rem;
  font-weight: 700;
  white-space: nowrap;
}
.idx-badge--info {
  background: rgb(var(--v-theme-info-soft));
  color: rgb(var(--v-theme-info));
}
.idx-badge--success {
  background: rgb(var(--v-theme-success-soft));
  color: rgb(var(--v-theme-success));
}
.idx-badge--warning {
  background: rgb(var(--v-theme-warning-soft));
  color: rgb(var(--v-theme-warning));
}
.idx-badge--error {
  background: rgb(var(--v-theme-error-soft));
  color: rgb(var(--v-theme-error));
}
/* Cartes (mobile) : rayon 24, écart 12 ; pied d'actions de 44 px. */
.idx-cards {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.idx-card--off {
  opacity: 0.72;
}
.idx-card__main {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 14px 8px 4px 12px;
}
.idx-card__check {
  flex: none;
}
.idx-card__body {
  flex: 1 1 auto;
  min-width: 0;
  padding-top: 8px;
  cursor: pointer;
}
.idx-card__name {
  font-size: 1rem;
  font-weight: 700;
}
.idx-card__badges {
  margin-top: 8px;
}
.idx-card__counters {
  margin-top: 8px;
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
}
.idx-card__actions {
  display: flex;
  justify-content: flex-end;
  gap: 4px;
  padding: 4px 8px;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
/* Barre de sélection : pilule `surface` bordée, ombre des flottants. */
.prowlarr-indexers__bulk {
  position: sticky;
  bottom: 16px;
  z-index: 5;
  margin-top: 16px;
  padding: 6px 12px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 32px;
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--hb-shadow-floating);
}
</style>
