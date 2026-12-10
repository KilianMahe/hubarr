<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Conteneurs lus par Glances (ticket #398) : nom et image, état, processeur
// (100 % = un cœur), mémoire (part de sa limite), réseau et disque (débits),
// durée de fonctionnement. Filtre par nom ou image ; tableau triable par
// colonne sur grand écran, une carte par conteneur sur mobile (tri choisi
// dans une liste).
import type { GlancesContainer } from '@hubarr/shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { useFormat } from '../../app/format';
import SortableTh from '../../components/SortableTh.vue';
import StatusDot from '../../components/ds/StatusDot.vue';
import { msArrowDownward, msArrowUpward, msSearch } from '../../components/symbols';
import { uptimeParts } from '../truenas/truenas-api';
import {
  CONTAINER_SORTS,
  containerCounts,
  containerMemoryShare,
  containerTone,
  containerUptime,
  defaultDir,
  filterContainers,
  sortContainers,
  type ContainerSort,
  type SortDir,
} from './glances-api';

const props = defineProps<{ containers: GlancesContainer[] }>();
const i18n = useI18n();
const { t } = i18n;
const { smAndDown } = useDisplay();
const format = useFormat();

const query = ref('');
const sort = ref<ContainerSort>('cpu');
const dir = ref<SortDir>('desc');
function sortBy(column: string): void {
  const next = column as ContainerSort;
  if (sort.value === next) dir.value = dir.value === 'asc' ? 'desc' : 'asc';
  else {
    sort.value = next;
    dir.value = defaultDir(next);
  }
}
function chooseSort(value: ContainerSort): void {
  sort.value = value;
  dir.value = defaultDir(value);
}

const counts = computed(() => containerCounts(props.containers));
const shown = computed(() =>
  sortContainers(filterContainers(props.containers, query.value), sort.value, dir.value),
);
const sortOptions = computed(() =>
  CONTAINER_SORTS.map((value) => ({ value, title: t(`glances.containers.column.${value}`) })),
);

function statusText(status: string): string {
  const key = `glances.containers.status.${status.toLowerCase()}`;
  return i18n.te(key) ? t(key) : status;
}
const cpuText = (value: number | null) => (value === null ? '—' : `${String(value)} %`);
function memoryText(container: GlancesContainer): string {
  return container.memory === null ? '—' : format.bytes(container.memory);
}
function memoryTitle(container: GlancesContainer): string | undefined {
  const share = containerMemoryShare(container);
  return share === null || container.memoryLimit === null
    ? undefined
    : t('glances.containers.memory_of', {
        used: memoryText(container),
        total: format.bytes(container.memoryLimit),
      });
}
const rate = (value: number | null) => (value === null ? '—' : format.speed(value));
function uptimeText(container: GlancesContainer): string {
  const parts = uptimeParts(containerUptime(container, Date.now()));
  if (parts === null) return '—';
  if (parts.days > 0) return t('glances.containers.uptime_days', parts);
  if (parts.hours > 0) return t('glances.containers.uptime_hours', parts);
  return t('glances.containers.uptime_minutes', parts);
}
</script>

<template>
  <section
    class="containers"
    :aria-label="t('glances.containers.title')"
    data-test="glances-containers"
  >
    <div class="hb-toolbar">
      <div>
        <h2 class="hb-section-title">{{ t('glances.containers.title') }}</h2>
        <p class="text-body-small text-muted mb-0" data-test="glances-containers-count">
          {{ t('glances.containers.count', counts) }}
        </p>
      </div>
      <div class="hb-toolbar__controls containers__controls">
        <v-text-field
          v-model="query"
          :prepend-inner-icon="msSearch"
          :label="t('glances.containers.search')"
          density="compact"
          hide-details
          clearable
          class="containers__search"
          data-test="glances-containers-search"
        />
        <div v-if="smAndDown" class="containers__sorting">
          <v-select
            :model-value="sort"
            :items="sortOptions"
            :label="t('glances.containers.sort')"
            density="compact"
            hide-details
            class="containers__sort"
            data-test="glances-containers-sort"
            @update:model-value="chooseSort"
          />
          <v-btn
            :icon="dir === 'asc' ? msArrowUpward : msArrowDownward"
            variant="outlined"
            :aria-label="t(dir === 'asc' ? 'glances.containers.asc' : 'glances.containers.desc')"
            :title="t(dir === 'asc' ? 'glances.containers.asc' : 'glances.containers.desc')"
            data-test="glances-containers-dir"
            @click="dir = dir === 'asc' ? 'desc' : 'asc'"
          />
        </div>
      </div>
    </div>

    <p
      v-if="containers.length === 0"
      class="text-body-medium text-muted py-4"
      data-test="glances-containers-empty"
    >
      {{ t('glances.containers.empty') }}
    </p>
    <p v-else-if="shown.length === 0" class="text-body-medium text-muted py-4">
      {{ t('glances.containers.no_match') }}
    </p>
    <div v-else-if="smAndDown" class="containers__cards">
      <v-card
        v-for="container in shown"
        :key="container.id"
        class="container-card"
        :data-container="container.name"
      >
        <div class="container-card__head">
          <span class="text-title-small text-truncate">{{ container.name }}</span>
          <StatusDot
            class="text-body-small ms-auto"
            :color="containerTone(container.status)"
            :label="statusText(container.status)"
          />
        </div>
        <p v-if="container.image" class="text-body-small text-muted text-truncate mb-2">
          {{ container.image }}
        </p>
        <dl class="container-card__facts text-body-small">
          <dt class="text-muted">{{ t('glances.containers.column.cpu') }}</dt>
          <dd class="num">{{ cpuText(container.cpu) }}</dd>
          <dt class="text-muted">{{ t('glances.containers.column.memory') }}</dt>
          <dd class="num" :title="memoryTitle(container)">{{ memoryText(container) }}</dd>
          <dt class="text-muted">{{ t('glances.containers.column.network') }}</dt>
          <dd class="num">
            ↓ {{ rate(container.networkIn) }} · ↑ {{ rate(container.networkOut) }}
          </dd>
          <dt class="text-muted">{{ t('glances.containers.column.disk') }}</dt>
          <dd class="num">
            {{ t('glances.containers.read', { value: rate(container.diskRead) }) }} ·
            {{ t('glances.containers.write', { value: rate(container.diskWrite) }) }}
          </dd>
          <dt class="text-muted">{{ t('glances.containers.column.uptime') }}</dt>
          <dd class="num">{{ uptimeText(container) }}</dd>
        </dl>
      </v-card>
    </div>
    <v-card v-else class="hb-table-card">
      <v-table>
        <thead>
          <tr>
            <SortableTh
              v-for="column in CONTAINER_SORTS"
              :key="column"
              :label="t(`glances.containers.column.${column}`)"
              :column="column"
              :sort="sort"
              :dir="dir"
              :class="{ 'text-end': !['name', 'status'].includes(column) }"
              @sort="sortBy"
            />
          </tr>
        </thead>
        <tbody>
          <tr v-for="container in shown" :key="container.id" :data-container="container.name">
            <td class="containers__name">
              <span class="d-block text-truncate">{{ container.name }}</span>
              <span v-if="container.image" class="d-block text-body-small text-muted text-truncate">
                {{ container.image }}
              </span>
            </td>
            <td>
              <StatusDot
                class="text-body-small"
                :color="containerTone(container.status)"
                :label="statusText(container.status)"
              />
            </td>
            <td class="num text-end" data-test="container-cpu">{{ cpuText(container.cpu) }}</td>
            <td class="num text-end" :title="memoryTitle(container)">
              {{ memoryText(container) }}
            </td>
            <td class="num text-end text-no-wrap">
              ↓ {{ rate(container.networkIn) }}<br />↑ {{ rate(container.networkOut) }}
            </td>
            <td class="num text-end text-no-wrap">
              {{ t('glances.containers.read', { value: rate(container.diskRead) }) }}<br />{{
                t('glances.containers.write', { value: rate(container.diskWrite) })
              }}
            </td>
            <td class="num text-end text-no-wrap">{{ uptimeText(container) }}</td>
          </tr>
        </tbody>
      </v-table>
    </v-card>
  </section>
</template>

<style scoped>
.containers__controls {
  flex-wrap: wrap;
}
.containers__search {
  min-width: 220px;
}
.containers__sorting {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}
.containers__sort {
  flex: 1 1 auto;
  min-width: 160px;
}
.containers__name {
  max-width: 320px;
}
.containers__cards {
  display: grid;
  gap: 12px;
}
.container-card {
  padding: 16px;
}
.container-card__head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
  margin-bottom: 4px;
}
.container-card__facts {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 4px 12px;
  margin: 0;
}
.container-card__facts dd {
  margin: 0;
}
</style>
