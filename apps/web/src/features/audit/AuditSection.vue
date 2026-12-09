<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Section « Journal d'activité » des paramètres (`section-audit`, admins, lot 11) :
// qui a fait quoi dans Hubarr. Filtres par compte, action, service, résultat,
// période et texte ; une entrée s'ouvre en détail ; la sélection se télécharge
// en CSV. La durée de conservation se règle en tête de section.
import {
  AUDIT_ACTIONS,
  AUDIT_RETENTION_DAYS,
  auditSettingsResponseSchema,
  type AuditAction,
  type AuditEntry,
  type AuditFilter,
  type AuditResult,
  type AuditSettings,
} from '@hubarr/shared';
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/vue-query';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { api } from '../../app/api/client';
import { useNotifyStore } from '../../app/stores/notify';
import EmptyState from '../../components/EmptyState.vue';
import SettingRow from '../../components/ds/SettingRow.vue';
import SettingsCard from '../../components/ds/SettingsCard.vue';
import { msDownload, msHistory, msRefresh, msSchedule, msSearch } from '../../components/symbols';
import SettingsSectionHead from '../settings/SettingsSectionHead.vue';
import AuditEntryDialog from './AuditEntryDialog.vue';
import AuditEntryRow from './AuditEntryRow.vue';
import {
  AUDIT_KEY,
  AUDIT_PERIODS,
  AUDIT_SETTINGS_KEY,
  actionLabelKey,
  auditExportHref,
  auditServiceLabel,
  fetchAudit,
  fetchAuditSettings,
  periodStart,
  type AuditPeriod,
} from './audit-api';

const { t } = useI18n();
const notify = useNotifyStore();
const queryClient = useQueryClient();

/** Compte filtré : `user:<id>`, `role:system` ou `role:anonymous`. */
const actor = ref<string | null>(null);
const action = ref<AuditAction | null>(null);
const service = ref<string | null>(null);
const result = ref<AuditResult | null>(null);
const period = ref<AuditPeriod | null>(null);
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

const filter = computed<AuditFilter>(() => {
  const [kind, value] = (actor.value ?? '').split(':');
  const from = periodStart(period.value, Date.now());
  return {
    ...(kind === 'user' && value !== undefined ? { userId: Number(value) } : {}),
    ...(kind === 'role' && (value === 'system' || value === 'anonymous') ? { role: value } : {}),
    ...(action.value === null ? {} : { action: action.value }),
    ...(service.value === null ? {} : { service: service.value }),
    ...(result.value === null ? {} : { result: result.value }),
    ...(from === undefined ? {} : { from }),
    ...(query.value.trim() === '' ? {} : { q: query.value.trim() }),
  };
});

const audit = useInfiniteQuery({
  queryKey: computed(() => [...AUDIT_KEY, filter.value] as const),
  queryFn: ({ pageParam, signal }) => fetchAudit(filter.value, pageParam, signal),
  initialPageParam: undefined as number | undefined,
  getNextPageParam: (last) => last.nextBefore ?? undefined,
  placeholderData: keepPreviousData,
});

const entries = computed<AuditEntry[]>(
  () => audit.data.value?.pages.flatMap((page) => page.entries) ?? [],
);
const first = computed(() => audit.data.value?.pages[0]);
const subtitle = computed(() =>
  first.value ? t('admin.audit.subtitle', { count: first.value.total }) : null,
);

const actorItems = computed(() => [
  ...(first.value?.actors ?? []).map((item) => ({
    value: `user:${item.userId}`,
    title: item.name,
  })),
  { value: 'role:system', title: t('admin.audit.actor.system') },
  { value: 'role:anonymous', title: t('admin.audit.actor.anonymous') },
]);
const actionItems = computed(() =>
  AUDIT_ACTIONS.map((value) => ({ value, title: t(actionLabelKey(value)) })).sort((a, b) =>
    a.title.localeCompare(b.title),
  ),
);
const serviceItems = computed(() => {
  const list = first.value?.services ?? [];
  const all =
    service.value !== null && !list.includes(service.value) ? [...list, service.value] : list;
  return all.map((value) => ({ value, title: auditServiceLabel(value) }));
});
const resultItems = computed(() => [
  { value: 'success', title: t('admin.audit.result.success') },
  { value: 'failure', title: t('admin.audit.result.failure') },
]);
const periodItems = computed(() =>
  AUDIT_PERIODS.map((value) => ({ value, title: t(`admin.audit.period.${value}`) })),
);

const filtered = computed(() => Object.keys(filter.value).length > 0);
const exportHref = computed(() => auditExportHref(filter.value));

function resetFilters(): void {
  actor.value = null;
  action.value = null;
  service.value = null;
  result.value = null;
  period.value = null;
  search.value = '';
  clearTimeout(searchTimer);
  query.value = '';
}

const selected = ref<AuditEntry | null>(null);
const detailOpen = computed({
  get: () => selected.value !== null,
  set: (value: boolean) => {
    if (!value) selected.value = null;
  },
});

// Durée de conservation (purge immédiate des entrées plus anciennes).
const settings = useQuery({
  queryKey: AUDIT_SETTINGS_KEY,
  queryFn: ({ signal }) => fetchAuditSettings(signal),
});
const retentionItems = computed(() =>
  AUDIT_RETENTION_DAYS.map((value) => ({
    value,
    title: t('admin.audit.retention.days', { count: value }),
  })),
);
const saveSettings = useMutation({
  mutationFn: (next: AuditSettings) =>
    api.post('/api/admin/audit/settings', next, auditSettingsResponseSchema),
  onSuccess: async (response) => {
    queryClient.setQueryData(AUDIT_SETTINGS_KEY, response);
    notify.success('admin.audit.retention.saved');
    await queryClient.invalidateQueries({ queryKey: AUDIT_KEY });
  },
  onError: () => {
    notify.error('error.generic.message');
  },
});
</script>

<template>
  <section id="section-audit" data-section="audit">
    <SettingsSectionHead :title="t('admin.audit.title')">
      <template #description>
        {{ t('admin.audit.description') }}
        <span v-if="subtitle" class="d-block" data-test="audit-subtitle">{{ subtitle }}</span>
      </template>
      <template #actions>
        <v-btn
          :icon="msRefresh"
          :aria-label="t('common.action.refresh')"
          :loading="audit.isFetching.value"
          variant="outlined"
          data-test="audit-refresh"
          @click="audit.refetch()"
        />
        <v-btn
          :icon="msDownload"
          :aria-label="t('admin.audit.download')"
          :href="exportHref"
          download
          variant="outlined"
          data-test="audit-download"
        />
      </template>
    </SettingsSectionHead>

    <SettingsCard
      v-if="settings.data.value"
      :title="t('admin.audit.settings_title')"
      :icon="msSchedule"
      class="mb-4"
    >
      <SettingRow
        v-slot="{ helpId }"
        :title="t('admin.audit.retention.label')"
        :help="t('admin.audit.retention.hint')"
      >
        <v-select
          :model-value="settings.data.value.settings.retentionDays"
          :items="retentionItems"
          :aria-label="t('admin.audit.retention.label')"
          :aria-describedby="helpId"
          :loading="saveSettings.isPending.value"
          hide-details
          data-setting="audit-retention"
          data-test="audit-retention"
          @update:model-value="
            (value: AuditSettings['retentionDays']) => saveSettings.mutate({ retentionDays: value })
          "
        />
      </SettingRow>
    </SettingsCard>

    <div class="audit-filters">
      <v-filter-select
        v-model="actor"
        variant="outlined"
        :items="actorItems"
        :label="t('admin.audit.filter.actor')"
        clearable
        data-test="audit-actor"
      />
      <v-filter-autocomplete
        v-model="action"
        variant="outlined"
        :items="actionItems"
        :label="t('admin.audit.filter.action')"
        clearable
        data-test="audit-action"
      />
      <v-filter-select
        v-model="service"
        variant="outlined"
        :items="serviceItems"
        :label="t('admin.audit.filter.service')"
        :no-data-text="t('admin.audit.filter.no_service')"
        clearable
        data-test="audit-service"
      />
      <v-filter-select
        v-model="result"
        variant="outlined"
        :items="resultItems"
        :label="t('admin.audit.filter.result')"
        clearable
        data-test="audit-result"
      />
      <v-filter-select
        v-model="period"
        variant="outlined"
        :items="periodItems"
        :label="t('admin.audit.filter.period')"
        clearable
        data-test="audit-period"
      />
      <v-filter-field
        v-model="search"
        variant="outlined"
        :label="t('admin.audit.filter.search')"
        :prepend-inner-icon="msSearch"
        clearable
        class="audit-filters__search"
        data-test="audit-search"
      />
    </div>

    <v-progress-linear v-if="audit.isPending.value" indeterminate color="primary" />
    <v-alert v-else-if="audit.isError.value" type="error" variant="tonal">{{
      t('error.generic.message')
    }}</v-alert>
    <EmptyState
      v-else-if="entries.length === 0"
      :title="filtered ? t('admin.audit.empty.filtered') : t('admin.audit.empty.title')"
      :text="filtered ? '' : t('admin.audit.empty.text')"
      :icon="msHistory"
      data-test="audit-empty"
    >
      <v-btn v-if="filtered" variant="tonal" data-test="audit-reset" @click="resetFilters">{{
        t('common.action.reset')
      }}</v-btn>
    </EmptyState>
    <template v-else>
      <ul class="hb-list-card" data-test="audit-list">
        <AuditEntryRow
          v-for="entry in entries"
          :key="entry.id"
          :entry="entry"
          show-actor
          @open="selected = entry"
        />
      </ul>
      <div v-if="audit.hasNextPage.value" class="d-flex justify-center my-4">
        <v-btn
          variant="tonal"
          :loading="audit.isFetchingNextPage.value"
          data-test="audit-more"
          @click="audit.fetchNextPage()"
          >{{ t('common.action.view_more') }}</v-btn
        >
      </div>
    </template>

    <AuditEntryDialog v-model="detailOpen" :entry="selected" />
  </section>
</template>

<style scoped>
/* Filtres en pilules : deux colonnes au moins sur mobile ; la recherche
   occupe toute la largeur. */
.audit-filters {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 12px;
  align-items: center;
  margin-bottom: 16px;
}
.audit-filters__search {
  grid-column: 1 / -1;
}
</style>
