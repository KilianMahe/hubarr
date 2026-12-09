<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Historique de Prowlarr (`prowlarr/history.html.twig`, n° 270) : évènements
// paginés (n° 248, page dans l'URL) ou depuis une date (`?since=`, n° 295) :
// date, type, source, requête, catégories, résultats, temps, statut.
// Cinéma : tableau sur PC ; sur mobile, une ligne par évènement (requête et
// statut, puis type, source et date, puis catégories, résultats et temps),
// et le filtre « Depuis » sur toute la largeur.
import {
  prowlarrHistoryPageSchema,
  prowlarrHistoryRecordSchema,
  type ProwlarrHistoryRecord,
} from '@hubarr/shared';
import { computed, ref, watch } from 'vue';
import { useDisplay } from 'vuetify';
import { z } from 'zod';
import { useFormat } from '../../../app/format';
import { fillLegacy } from '../../../app/legacy-template';
import { useRoutePage } from '../../movies/useRoutePage';
import ProwlarrPage from '../ProwlarrPage.vue';
import { useProwlarrPage } from '../prowlarr-api';
import EmptyState from '../../../components/EmptyState.vue';
import StatusChip from '../../../components/ds/StatusChip.vue';
import StatusDot from '../../../components/ds/StatusDot.vue';

const format = useFormat();
const { smAndDown } = useDisplay();
const { route, router, page, setPage } = useRoutePage();
const since = computed(() =>
  typeof route.query.since === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(route.query.since)
    ? route.query.since
    : '',
);
const paged = useProwlarrPage(() => `/history?page=${page.value}`, prowlarrHistoryPageSchema, {
  enabled: () => since.value === '',
});
const sinceQuery = useProwlarrPage(
  () => `/history/since?date=${since.value}`,
  z.array(prowlarrHistoryRecordSchema),
  { enabled: () => since.value !== '' },
);
const { t } = paged;
const active = computed(() => (since.value === '' ? paged : sinceQuery));
const records = computed<ProwlarrHistoryRecord[]>(() =>
  since.value === ''
    ? (paged.query.data.value?.records ?? [])
    : (sinceQuery.query.data.value ?? []),
);
const draft = ref(since.value);
watch(since, (value) => (draft.value = value));
function filter(): void {
  const next = { ...route.query };
  delete next.page;
  if (draft.value) next.since = draft.value;
  else delete next.since;
  void router.push({ query: next });
}
const hasNext = computed(() => {
  const data = paged.query.data.value;
  return since.value === '' && data !== undefined && data.page * data.pageSize < data.totalRecords;
});
function eventLabel(type: string | null | undefined): string {
  if (!type) return '—';
  const event = EVENTS[type];
  return event ? t(event[0]) : type;
}
/** Détails d'un évènement sur mobile : catégories, résultats, temps. */
const details = (record: ProwlarrHistoryRecord): string =>
  [
    record.categories ?? null,
    record.queryResults ? `${t('prowlarr.history.col_results')} ${record.queryResults}` : null,
    record.elapsedTime
      ? fillLegacy(t('prowlarr.history.elapsed_ms_tpl'), { MS: record.elapsedTime })
      : null,
  ]
    .filter((part) => part !== null && part !== '')
    .join(' · ');
const EVENTS: Record<string, [string, string | undefined]> = {
  indexerRss: ['prowlarr.history.event_rss', 'info'],
  indexerQuery: ['prowlarr.history.event_query', 'primary'],
  releaseGrabbed: ['prowlarr.history.event_grab', 'success'],
  indexerAuth: ['prowlarr.history.event_auth', 'warning'],
};
</script>

<template>
  <ProwlarrPage
    :title="t('prowlarr.history.title')"
    :count="since === '' ? (paged.query.data.value?.totalRecords ?? null) : records.length"
    :loading="active.query.isPending.value"
    :error="active.error.value"
  >
    <template #actions>
      <form class="prowlarr-history__since" @submit.prevent="filter">
        <v-text-field
          v-model="draft"
          type="date"
          :label="t('prowlarr.history.since_field')"
          hide-details
          class="prowlarr-history__date"
          data-test="history-since"
        />
        <v-btn type="submit" variant="outlined" data-test="history-filter">{{
          t('prowlarr.history.filter_btn')
        }}</v-btn>
      </form>
    </template>
    <v-card variant="outlined" class="hb-table-card">
      <EmptyState v-if="records.length === 0" inline :title="t('prowlarr.history.empty')" />
      <!-- Mobile : une ligne par évènement. -->
      <ul v-else-if="smAndDown" class="history-list">
        <li v-for="record in records" :key="record.id" class="history-item" data-test="history-row">
          <div class="history-item__top">
            <span class="history-item__query" :title="record.query ?? ''">
              <template v-if="record.query">{{ record.query }}</template>
              <span v-else-if="record.queryType" class="text-muted font-italic">{{
                record.queryType
              }}</span>
              <template v-else>—</template>
            </span>
            <StatusDot
              :color="record.successful ? 'success' : 'error'"
              :label="
                t(
                  record.successful
                    ? 'prowlarr.history.status_ok'
                    : 'prowlarr.history.status_failed',
                )
              "
              class="history-item__status"
            />
          </div>
          <div class="history-item__meta">
            <StatusChip
              :label="eventLabel(record.eventType)"
              :color="record.eventType ? EVENTS[record.eventType]?.[1] : undefined"
            />
            <span class="history-item__source">{{ record.source ?? '—' }}</span>
            <span class="text-muted num">{{
              record.date ? format.dateTime(record.date) : '—'
            }}</span>
          </div>
          <div v-if="details(record)" class="history-item__details num">
            {{ details(record) }}
          </div>
        </li>
      </ul>
      <v-table v-else density="compact">
        <thead>
          <tr>
            <th>{{ t('prowlarr.history.col_date') }}</th>
            <th>{{ t('prowlarr.history.col_type') }}</th>
            <th>{{ t('prowlarr.history.col_source') }}</th>
            <th>{{ t('prowlarr.history.col_query') }}</th>
            <th>{{ t('prowlarr.history.col_category') }}</th>
            <th>{{ t('prowlarr.history.col_results') }}</th>
            <th>{{ t('prowlarr.history.col_time') }}</th>
            <th>{{ t('prowlarr.history.col_status') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="record in records" :key="record.id" data-test="history-row">
            <td class="text-muted text-no-wrap">
              {{ record.date ? format.dateTime(record.date) : '—' }}
            </td>
            <td>
              <StatusChip
                :label="eventLabel(record.eventType)"
                :color="record.eventType ? EVENTS[record.eventType]?.[1] : undefined"
              />
            </td>
            <td class="font-weight-bold">{{ record.source ?? '—' }}</td>
            <td class="prowlarr-history__query" :title="record.query ?? ''">
              <template v-if="record.query">{{ record.query }}</template>
              <span v-else-if="record.queryType" class="text-muted font-italic">{{
                record.queryType
              }}</span>
              <template v-else>—</template>
            </td>
            <td class="text-muted">{{ record.categories ?? '—' }}</td>
            <td>
              <span v-if="record.queryResults" class="num">{{ record.queryResults }}</span>
              <span v-else class="text-muted">—</span>
            </td>
            <td class="text-muted">
              {{
                record.elapsedTime
                  ? fillLegacy(t('prowlarr.history.elapsed_ms_tpl'), { MS: record.elapsedTime })
                  : '—'
              }}
            </td>
            <td>
              <StatusDot
                :color="record.successful ? 'success' : 'error'"
                :label="
                  t(
                    record.successful
                      ? 'prowlarr.history.status_ok'
                      : 'prowlarr.history.status_failed',
                  )
                "
              />
            </td>
          </tr>
        </tbody>
      </v-table>
      <v-card-actions v-if="since === '' && (page > 1 || hasNext)">
        <v-btn variant="text" :disabled="page <= 1" @click="setPage(page - 1)">{{
          t('common.action.previous')
        }}</v-btn>
        <v-spacer />
        <span class="text-body-small text-muted">{{ page }}</span>
        <v-spacer />
        <v-btn variant="text" :disabled="!hasNext" @click="setPage(page + 1)">{{
          t('common.action.next')
        }}</v-btn>
      </v-card-actions>
    </v-card>
  </ProwlarrPage>
</template>

<style scoped>
.prowlarr-history__since {
  display: flex;
  align-items: center;
  gap: 8px;
}
.prowlarr-history__date {
  width: 190px;
}
@media (max-width: 959px) {
  .prowlarr-history__since {
    flex: 1 1 100%;
  }
  .prowlarr-history__date {
    flex: 1 1 auto;
    width: auto;
  }
}
.history-list {
  margin: 0;
  padding: 0;
  list-style: none;
}
.history-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 16px;
}
.history-item + .history-item {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.history-item__top {
  display: flex;
  align-items: center;
  gap: 12px;
}
.history-item__query {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  font-size: 0.9375rem;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.history-item__status {
  flex: none;
  font-size: 0.8125rem;
  font-weight: 700;
}
.history-item__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  font-size: 0.8125rem;
}
.history-item__source {
  font-weight: 600;
}
.history-item__details {
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
}
.prowlarr-history__query {
  max-width: 260px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
