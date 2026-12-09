<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Système d'une instance Radarr ou Sonarr (`radarr_system.html.twig`,
// `sonarr_system.html.twig`) : statut, santé, espace disque, clients de
// téléchargement, indexeurs, journaux récents. Chaque section est
// indépendante : une section que l'instance n'a pas servie l'indique. La
// navigation de l'instance passe par le slot `nav`. Habillage Cinéma
// (design/cinema/DESIGN.md §4 bis) : cartes de réglages, tableaux en carte
// empilés sur mobile (une ligne par élément).
import SettingsCard from './ds/SettingsCard.vue';
import StatusChip from './ds/StatusChip.vue';
import SubPageHead from './ds/SubPageHead.vue';
import type { ArrSystemResponse } from '@hubarr/shared';
import { msCheckCircleFill } from './symbols';
import { useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../app/format';
import { diskUsage, healthColor, logColor } from '../features/movies/system';
import { useRoutePage } from '../features/movies/useRoutePage';
import ServiceDownBanner from './ServiceDownBanner.vue';

const props = defineProps<{
  service: 'radarr' | 'sonarr';
  titleKey: string;
  load: (slug: string, signal?: AbortSignal) => Promise<ArrSystemResponse>;
}>();

const { t } = useI18n();
const format = useFormat();
const { slug } = useRoutePage();

const system = useQuery({
  queryKey: computed(() => [props.service, slug.value, 'page', 'system']),
  queryFn: ({ signal }) => props.load(slug.value, signal),
  retry: false,
});
const data = computed(() => system.data.value);
const yesNo = (value: boolean) =>
  t(value ? 'media.arr_system.status.yes' : 'media.arr_system.status.no');
const indexerEnabled = (indexer: {
  enableRss: boolean;
  enableAutomaticSearch: boolean;
  enableInteractiveSearch: boolean;
}) => indexer.enableRss || indexer.enableAutomaticSearch || indexer.enableInteractiveSearch;
const HEALTH_KEYS: Record<string, string> = {
  error: 'media.arr_system.health.error',
  warning: 'media.arr_system.health.warning',
};
</script>

<template>
  <v-container fluid class="arr-system-page hb-page">
    <ServiceDownBanner :service="service" :instance="slug" />
    <slot name="nav" />
    <SubPageHead :title="t(titleKey)" />
    <v-progress-linear v-if="system.isPending.value" indeterminate color="service" />
    <div v-else-if="data" class="system-grid">
      <SettingsCard :title="t('media.arr_system.section.status')" data-test="system-status">
        <dl v-if="data.status" class="hb-facts">
          <dt>{{ t('media.arr_system.status.version') }}</dt>
          <dd class="font-weight-bold num">{{ data.status.version ?? '—' }}</dd>
          <dt>{{ t('media.arr_system.status.os') }}</dt>
          <dd>
            {{ [data.status.osName, data.status.osVersion].filter(Boolean).join(' ') || '—' }}
          </dd>
          <dt>{{ t('media.arr_system.status.net') }}</dt>
          <dd class="num">{{ data.status.runtimeVersion ?? '—' }}</dd>
          <dt>{{ t('media.arr_system.status.db') }}</dt>
          <dd>{{ data.status.databaseVersion ?? '—' }}</dd>
          <template v-if="data.status.startTime">
            <dt>{{ t('media.arr_system.status.started') }}</dt>
            <dd class="num">{{ format.dateTime(data.status.startTime) }}</dd>
          </template>
          <dt>{{ t('media.arr_system.status.url_base') }}</dt>
          <dd>{{ data.status.urlBase || '/' }}</dd>
          <template v-if="data.status.isDocker !== null">
            <dt>{{ t('media.arr_system.status.docker') }}</dt>
            <dd>
              <StatusChip
                :color="data.status.isDocker ? 'info' : undefined"
                :label="yesNo(data.status.isDocker)"
              />
            </dd>
          </template>
        </dl>
        <p v-else class="system-empty">{{ t('media.arr_system.status.unavailable') }}</p>
      </SettingsCard>

      <SettingsCard :title="t('media.arr_system.section.health')" data-test="system-health">
        <template v-if="data.health" #actions>
          <StatusChip
            v-if="data.health.length > 0"
            color="warning"
            :label="t('media.arr_system.health.alerts_tpl', { count: data.health.length })"
          />
          <StatusChip v-else color="success" :label="t('media.arr_system.health.ok')" />
        </template>
        <p v-if="data.health === null" class="system-empty">
          {{ t('media.arr_system.status.unavailable') }}
        </p>
        <p v-else-if="data.health.length === 0" class="system-empty d-flex align-center ga-2">
          <v-icon :icon="msCheckCircleFill" size="18" color="success" />
          {{ t('media.arr_system.health.empty') }}
        </p>
        <ul v-else class="hb-list-card hb-list-card--flush">
          <li
            v-for="(check, index) in data.health"
            :key="index"
            class="hb-list-card__row hb-list-card__row--stacked"
          >
            <div class="hb-list-card__line">
              <StatusChip
                :color="healthColor(check.type)"
                :label="t(HEALTH_KEYS[check.type] ?? 'media.arr_system.health.info')"
              />
            </div>
            <div class="text-body-small">{{ check.message ?? check.source ?? '—' }}</div>
          </li>
        </ul>
      </SettingsCard>

      <SettingsCard
        :title="t('media.arr_system.section.disk')"
        class="system-wide"
        data-test="system-disks"
      >
        <p v-if="(data.diskSpace ?? []).length === 0" class="system-empty">
          {{ t('media.arr_system.disk.empty') }}
        </p>
        <div v-for="(disk, index) in data.diskSpace ?? []" :key="index" class="system-disk">
          <div class="d-flex flex-wrap justify-space-between ga-2 text-body-small mb-1">
            <span class="font-weight-bold text-break">{{ disk.path ?? disk.label ?? '/' }}</span>
            <span class="text-muted num">{{
              t('media.arr_system.disk.free_total_sizes', {
                free: format.bytes(disk.freeSpace),
                total: format.bytes(disk.totalSpace),
              })
            }}</span>
          </div>
          <v-progress-linear
            :model-value="diskUsage(disk).pct"
            :color="diskUsage(disk).color"
            bg-color="track"
            bg-opacity="1"
            height="6"
            rounded
          />
          <div class="text-label-small text-muted num mt-1">
            {{ t('media.arr_system.disk.used_pct_tpl', { pct: diskUsage(disk).pct }) }}
          </div>
        </div>
      </SettingsCard>

      <v-card variant="outlined" class="hb-table-card hb-table-card--stack">
        <h3 class="hb-table-card__head hb-table-card__title">
          {{ t('media.arr_system.section.download_clients') }}
        </h3>
        <v-table density="compact">
          <thead>
            <tr>
              <th>{{ t('media.arr_system.download_clients.name') }}</th>
              <th>{{ t('media.arr_system.download_clients.type') }}</th>
              <th>{{ t('media.arr_system.download_clients.enabled') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(client, index) in data.downloadClients ?? []" :key="index">
              <td class="font-weight-medium">{{ client.name }}</td>
              <td class="text-muted">{{ client.implementation ?? '—' }}</td>
              <td>
                <StatusChip
                  :color="client.enable ? 'success' : undefined"
                  :label="yesNo(client.enable)"
                />
              </td>
            </tr>
            <tr v-if="(data.downloadClients ?? []).length === 0">
              <td colspan="3" class="text-center text-muted">
                {{ t('media.arr_system.download_clients.empty') }}
              </td>
            </tr>
          </tbody>
        </v-table>
      </v-card>

      <v-card variant="outlined" class="hb-table-card hb-table-card--stack">
        <h3 class="hb-table-card__head hb-table-card__title">
          {{ t('media.arr_system.section.indexers') }}
        </h3>
        <v-table density="compact">
          <thead>
            <tr>
              <th>{{ t('media.arr_system.indexers.name') }}</th>
              <th>{{ t('media.arr_system.indexers.enabled') }}</th>
              <th>{{ t('media.arr_system.indexers.rss') }}</th>
              <th>{{ t('media.arr_system.indexers.search') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(indexer, index) in data.indexers ?? []" :key="index">
              <td class="font-weight-medium">{{ indexer.name }}</td>
              <td>
                <StatusChip
                  :color="indexerEnabled(indexer) ? 'success' : undefined"
                  :label="yesNo(indexerEnabled(indexer))"
                />
              </td>
              <td
                :class="indexer.enableRss ? 'text-success' : 'text-muted'"
                :data-label="t('media.arr_system.indexers.rss')"
              >
                {{ indexer.enableRss ? '✓' : '—' }}
              </td>
              <td
                :class="indexer.enableAutomaticSearch ? 'text-success' : 'text-muted'"
                :data-label="t('media.arr_system.indexers.search')"
              >
                {{ indexer.enableAutomaticSearch ? '✓' : '—' }}
              </td>
            </tr>
            <tr v-if="(data.indexers ?? []).length === 0">
              <td colspan="4" class="text-center text-muted">
                {{ t('media.arr_system.indexers.empty') }}
              </td>
            </tr>
          </tbody>
        </v-table>
      </v-card>

      <v-card
        variant="outlined"
        class="hb-table-card hb-table-card--stack system-wide"
        data-test="system-logs"
      >
        <h3 class="hb-table-card__head hb-table-card__title">
          {{ t('media.arr_system.section.logs') }}
        </h3>
        <v-table density="compact">
          <thead>
            <tr>
              <th>{{ t('media.arr_system.logs.date') }}</th>
              <th>{{ t('media.arr_system.logs.level') }}</th>
              <th>{{ t('media.arr_system.logs.message') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(log, index) in data.logs ?? []" :key="index">
              <td class="text-no-wrap text-muted hb-cell-meta">
                {{ log.time ? format.dateTime(log.time, true) : '—' }}
              </td>
              <td>
                <StatusChip
                  :color="logColor(log.level)"
                  :label="log.level || t('media.arr_system.logs.level_info')"
                />
              </td>
              <td class="system-logs__message hb-cell-title">
                {{ log.message ?? '—' }}
                <div v-if="log.exception" class="text-label-small text-muted">
                  {{ log.exception }}
                </div>
              </td>
            </tr>
            <tr v-if="(data.logs ?? []).length === 0">
              <td colspan="3" class="text-center text-muted">
                {{ t('media.arr_system.logs.empty') }}
              </td>
            </tr>
          </tbody>
        </v-table>
      </v-card>
    </div>
  </v-container>
</template>

<style scoped>
.system-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.system-wide {
  grid-column: 1 / -1;
}
.system-empty {
  margin: 0;
  padding: 8px 0 14px;
  color: rgb(var(--v-theme-muted));
}
.system-disk {
  padding: 8px 0 12px;
}
.system-logs__message {
  word-break: break-all;
}
@media (max-width: 959px) {
  .system-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
