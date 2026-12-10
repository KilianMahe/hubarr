<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglet « Processus » de la page Glances : compteurs de Glances (total,
// actifs, en veille, threads), recherche (nom, commande, utilisateur, PID) et
// tri faits par le serveur sur toute la liste, les 100 premiers affichés.
// Tableau triable par colonne sur grand écran, une carte par processus sur
// mobile (tri choisi dans une liste). Relu tant que l'onglet est ouvert.
import {
  GLANCES_PROCESS_LIMIT,
  GLANCES_PROCESS_SORTS,
  type GlancesProcess,
  type GlancesProcessSort,
} from '@hubarr/shared';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { useFormat } from '../../app/format';
import SortableTh from '../../components/SortableTh.vue';
import StatusDot from '../../components/ds/StatusDot.vue';
import { msArrowDownward, msArrowUpward, msSearch } from '../../components/symbols';
import { processTone, useGlancesProcesses, type SortDir } from './glances-api';

/** Colonnes du tableau, dans l'ordre ; `sort` : colonne triable. */
const COLUMNS: { key: string; sort?: GlancesProcessSort; end?: boolean }[] = [
  { key: 'pid', sort: 'pid', end: true },
  { key: 'name', sort: 'name' },
  { key: 'user' },
  { key: 'status' },
  { key: 'cpu', sort: 'cpu', end: true },
  { key: 'memory', sort: 'memory', end: true },
  { key: 'threads', sort: 'threads', end: true },
  { key: 'disk', sort: 'disk', end: true },
];
const SEARCH_DELAY_MS = 300;

const i18n = useI18n();
const { t, n } = i18n;
const { smAndDown } = useDisplay();
const format = useFormat();

// `null` quand le champ est vidé par sa croix.
const search = ref<string | null>('');
const q = ref('');
let timer: ReturnType<typeof setTimeout> | undefined;
watch(search, (value) => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    q.value = (value ?? '').trim();
  }, SEARCH_DELAY_MS);
});
onBeforeUnmount(() => {
  clearTimeout(timer);
});

const sort = ref<GlancesProcessSort>('cpu');
const dir = ref<SortDir>('desc');
const defaultDir = (value: GlancesProcessSort): SortDir =>
  value === 'name' || value === 'pid' ? 'asc' : 'desc';
function sortBy(column: string): void {
  const next = column as GlancesProcessSort;
  if (sort.value === next) dir.value = dir.value === 'asc' ? 'desc' : 'asc';
  else {
    sort.value = next;
    dir.value = defaultDir(next);
  }
}
function chooseSort(value: GlancesProcessSort): void {
  sort.value = value;
  dir.value = defaultDir(value);
}

const processes = useGlancesProcesses(
  () => ({ sort: sort.value, dir: dir.value, q: q.value }),
  true,
);
const data = computed(() => processes.data.value);
const sortOptions = computed(() =>
  GLANCES_PROCESS_SORTS.map((value) => ({
    value,
    title: t(`glances.processes.column.${value}`),
  })),
);
const summaryText = computed(() => {
  const summary = data.value?.summary;
  if (!summary) return null;
  return t('glances.processes.summary', {
    total: summary.total ?? 0,
    running: summary.running ?? 0,
    sleeping: summary.sleeping ?? 0,
    threads: summary.threads ?? 0,
  });
});
const limited = computed(
  () => data.value !== undefined && data.value.matched > data.value.processes.length,
);

function statusText(status: string): string {
  const key = `glances.processes.status.${status.toLowerCase()}`;
  return i18n.te(key) ? t(key) : status;
}
const cpuText = (value: number | null) => (value === null ? '—' : `${String(value)} %`);
const memoryText = (process: GlancesProcess) =>
  process.memory === null ? '—' : format.bytes(process.memory);
const memoryTitle = (process: GlancesProcess) =>
  process.memoryPercent === null ? undefined : `${String(process.memoryPercent)} %`;
const count = (value: number | null) => (value === null ? '—' : n(value));
const rate = (value: number | null) => (value === null ? '—' : format.speed(value));
</script>

<template>
  <section
    class="processes"
    :aria-label="t('glances.tabs.processes')"
    data-test="glances-processes"
  >
    <div class="hb-toolbar">
      <div>
        <h2 class="hb-section-title">{{ t('glances.tabs.processes') }}</h2>
        <p
          v-if="summaryText"
          class="text-body-small text-muted mb-0"
          data-test="glances-processes-summary"
        >
          {{ summaryText }}
        </p>
      </div>
      <div class="hb-toolbar__controls processes__controls">
        <v-text-field
          v-model="search"
          :prepend-inner-icon="msSearch"
          :label="t('glances.processes.search')"
          density="compact"
          hide-details
          clearable
          class="processes__search"
          data-test="glances-processes-search"
        />
        <div v-if="smAndDown" class="processes__sorting">
          <v-select
            :model-value="sort"
            :items="sortOptions"
            :label="t('glances.containers.sort')"
            density="compact"
            hide-details
            class="processes__sort"
            data-test="glances-processes-sort"
            @update:model-value="chooseSort"
          />
          <v-btn
            :icon="dir === 'asc' ? msArrowUpward : msArrowDownward"
            variant="outlined"
            :aria-label="t(dir === 'asc' ? 'glances.containers.asc' : 'glances.containers.desc')"
            :title="t(dir === 'asc' ? 'glances.containers.asc' : 'glances.containers.desc')"
            data-test="glances-processes-dir"
            @click="dir = dir === 'asc' ? 'desc' : 'asc'"
          />
        </div>
      </div>
    </div>

    <v-progress-linear v-if="processes.isPending.value" indeterminate color="primary" />
    <v-alert
      v-else-if="data?.error"
      type="warning"
      variant="tonal"
      :title="t('glances.error.title')"
      data-test="glances-processes-error"
      >{{ t(`glances.error.${data.error}`) }}</v-alert
    >
    <p
      v-else-if="!data || data.processes.length === 0"
      class="text-body-medium text-muted py-4"
      data-test="glances-processes-empty"
    >
      {{ t(q === '' ? 'glances.processes.empty' : 'glances.containers.no_match') }}
    </p>
    <template v-else>
      <div v-if="smAndDown" class="processes__cards">
        <v-card
          v-for="process in data.processes"
          :key="process.pid"
          class="process-card"
          :data-process="process.pid"
        >
          <div class="process-card__head">
            <span class="text-title-small text-truncate">{{ process.name }}</span>
            <StatusDot
              class="text-body-small ms-auto"
              :color="processTone(process.status)"
              :label="statusText(process.status)"
            />
          </div>
          <p class="text-body-small text-muted text-truncate mb-2" :title="process.command ?? ''">
            {{ t('glances.processes.pid', { pid: process.pid }) }}
            <template v-if="process.user"> · {{ process.user }}</template>
            <template v-if="process.command"> · {{ process.command }}</template>
          </p>
          <dl class="process-card__facts text-body-small">
            <dt class="text-muted">{{ t('glances.processes.column.cpu') }}</dt>
            <dd class="num">{{ cpuText(process.cpu) }}</dd>
            <dt class="text-muted">{{ t('glances.processes.column.memory') }}</dt>
            <dd class="num" :title="memoryTitle(process)">{{ memoryText(process) }}</dd>
            <dt class="text-muted">{{ t('glances.processes.column.threads') }}</dt>
            <dd class="num">{{ count(process.threads) }}</dd>
            <dt class="text-muted">{{ t('glances.processes.column.disk') }}</dt>
            <dd class="num">
              {{ t('glances.containers.read', { value: rate(process.diskRead) }) }} ·
              {{ t('glances.containers.write', { value: rate(process.diskWrite) }) }}
            </dd>
          </dl>
        </v-card>
      </div>
      <v-card v-else class="hb-table-card">
        <v-table>
          <thead>
            <tr>
              <template v-for="column in COLUMNS" :key="column.key">
                <SortableTh
                  v-if="column.sort"
                  :label="t(`glances.processes.column.${column.key}`)"
                  :column="column.sort"
                  :sort="sort"
                  :dir="dir"
                  :class="{ 'text-end': column.end }"
                  @sort="sortBy"
                />
                <th v-else>{{ t(`glances.processes.column.${column.key}`) }}</th>
              </template>
            </tr>
          </thead>
          <tbody>
            <tr v-for="process in data.processes" :key="process.pid" :data-process="process.pid">
              <td class="num text-end">{{ process.pid }}</td>
              <td class="processes__name">
                <span class="d-block text-truncate">{{ process.name }}</span>
                <span
                  v-if="process.command"
                  class="d-block text-body-small text-muted text-truncate"
                  :title="process.command"
                >
                  {{ process.command }}
                </span>
              </td>
              <td class="text-no-wrap">{{ process.user ?? '—' }}</td>
              <td>
                <StatusDot
                  class="text-body-small"
                  :color="processTone(process.status)"
                  :label="statusText(process.status)"
                />
              </td>
              <td class="num text-end" data-test="process-cpu">{{ cpuText(process.cpu) }}</td>
              <td class="num text-end text-no-wrap" :title="memoryTitle(process)">
                {{ memoryText(process) }}
              </td>
              <td class="num text-end">{{ count(process.threads) }}</td>
              <td class="num text-end text-no-wrap">
                {{ t('glances.containers.read', { value: rate(process.diskRead) }) }}<br />{{
                  t('glances.containers.write', { value: rate(process.diskWrite) })
                }}
              </td>
            </tr>
          </tbody>
        </v-table>
      </v-card>
      <p
        v-if="limited"
        class="text-body-small text-muted mt-3 mb-0"
        data-test="glances-processes-limited"
      >
        {{ t('glances.processes.limited', { shown: GLANCES_PROCESS_LIMIT, total: data.matched }) }}
      </p>
    </template>
  </section>
</template>

<style scoped>
.processes__controls {
  flex-wrap: wrap;
}
.processes__search {
  min-width: 220px;
}
@media (min-width: 960px) {
  /* Libellé « Nom, commande, utilisateur ou PID » en entier. */
  .processes__search {
    min-width: 320px;
  }
}
.processes__sorting {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}
.processes__sort {
  flex: 1 1 auto;
  min-width: 160px;
}
.processes__name {
  max-width: 420px;
}
.processes__cards {
  display: grid;
  gap: 12px;
}
.process-card {
  padding: 16px;
}
.process-card__head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
  margin-bottom: 4px;
}
.process-card__facts {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 4px 12px;
  margin: 0;
}
.process-card__facts dd {
  margin: 0;
}
</style>
