<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Journaux de l'instance (`radarr/logs.html.twig`) : fichiers (noms), lignes
// récentes (100 par page, page dans l'URL), filtre de niveau (transmis à
// l'instance, dans l'URL) et recherche dans la page.
import SettingsCard from '../../../components/ds/SettingsCard.vue';
import StatusChip from '../../../components/ds/StatusChip.vue';
import { LOG_LEVELS, logsPageSchema } from '@hubarr/shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../../app/format';
import { useRoutePage } from '../../movies/useRoutePage';
import AdminPage from '../AdminPage.vue';
import { useAdminPage } from '../admin-api';
import { filterLogs } from '../admin-format';

const { t } = useI18n();
const format = useFormat();
const { route, router, page, setPage } = useRoutePage();
const level = computed(() => {
  const value = String(route.query.level ?? '');
  return (LOG_LEVELS as readonly string[]).includes(value) ? value : '';
});
const { ctx, query, feedback, error, title } = useAdminPage(
  'logs',
  () => `/logs?page=${page.value}${level.value ? `&level=${level.value}` : ''}`,
  logsPageSchema,
);
const search = ref('');
const records = computed(() => filterLogs(query.data.value?.records ?? [], search.value));
const pages = computed(() => Math.max(1, Math.ceil((query.data.value?.totalRecords ?? 0) / 100)));
const levels = computed(() => [
  { value: '', title: t(ctx.key('level_all')) },
  ...LOG_LEVELS.map((value) => ({ value, title: t(ctx.key(`level_${value}`)) })),
]);
function setLevel(value: string): void {
  const next = { ...route.query };
  delete next.page;
  if (value === '') delete next.level;
  else next.level = value;
  void router.push({ query: next });
}
const LEVEL_COLORS: Record<string, string> = {
  warn: 'warning',
  warning: 'warning',
  error: 'error',
  fatal: 'error',
  debug: 'info',
  trace: 'info',
};
</script>

<template>
  <AdminPage
    v-model:feedback="feedback"
    :kind="ctx.kind.value"
    :slug="ctx.slug.value"
    :title="title"
    :count="query.data.value?.totalRecords ?? null"
    :loading="query.isPending.value"
    :error="error"
  >
    <SettingsCard
      v-if="(query.data.value?.files ?? []).length > 0"
      :title="t(ctx.key('files_title'))"
      class="mb-4"
    >
      <div class="d-flex flex-wrap ga-1 pb-3">
        <StatusChip
          v-for="file in query.data.value?.files ?? []"
          :key="file.filename"
          :label="file.filename"
        />
      </div>
    </SettingsCard>
    <v-card variant="outlined" class="hb-table-card hb-table-card--stack">
      <div class="hb-table-card__head">
        <h3 class="hb-table-card__title">{{ t(ctx.key('recent_title')) }}</h3>
        <v-spacer />
        <v-filter-field
          v-model="search"
          :placeholder="t(ctx.key('search_placeholder'))"
          variant="outlined"
          density="compact"
          hide-details
          clearable
          :aria-label="t(ctx.key('search_placeholder'))"
          data-test="logs-search"
        />
        <v-filter-select
          :model-value="level"
          :items="levels"
          variant="outlined"
          density="compact"
          hide-details
          :aria-label="t(ctx.key('col_level'))"
          data-test="logs-level"
          @update:model-value="setLevel"
        />
      </div>
      <v-table density="compact">
        <thead>
          <tr>
            <th class="logs-col-date">{{ t(ctx.key('col_date')) }}</th>
            <th class="logs-col-level">{{ t(ctx.key('col_level')) }}</th>
            <th class="logs-col-logger">{{ t(ctx.key('col_logger')) }}</th>
            <th>{{ t(ctx.key('col_message')) }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(log, index) in records" :key="index" data-test="log-row">
            <td class="text-muted text-no-wrap text-body-small hb-cell-meta">
              {{ log.time === null ? '—' : (format.dateTime(log.time) ?? '—') }}
            </td>
            <td>
              <StatusChip :color="LEVEL_COLORS[log.level]" :label="log.level" />
            </td>
            <td class="text-muted text-body-small">{{ log.logger ?? '' }}</td>
            <td class="text-body-small hb-cell-title">
              {{ log.message ?? '' }}
              <pre v-if="log.exception" class="logs-exception">{{ log.exception }}</pre>
            </td>
          </tr>
          <tr v-if="records.length === 0">
            <td colspan="4" class="text-center text-muted py-6">{{ t(ctx.key('empty')) }}</td>
          </tr>
        </tbody>
      </v-table>
      <div v-if="pages > 1" class="d-flex justify-center pa-2">
        <v-pagination
          :model-value="page"
          :length="pages"
          density="compact"
          total-visible="5"
          @update:model-value="setPage"
        />
      </div>
    </v-card>
  </AdminPage>
</template>

<style scoped>
.logs-col-date {
  width: 150px;
}
.logs-col-level {
  width: 90px;
}
.logs-col-logger {
  width: 160px;
}
.logs-exception {
  white-space: pre-wrap;
  font-size: 0.72rem;
  opacity: 0.75;
  max-height: 160px;
  overflow: auto;
}
</style>
