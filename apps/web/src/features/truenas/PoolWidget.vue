<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Widget d'un pool ZFS : état (point + libellé), anneau de l'espace utilisé,
// topologie des données (« 2 × RAIDZ1 · 3 disques par vdev »), capacité
// utile, espace libre, dernier scrub (date et durée) ou scrub en cours
// (barre de progression), puis la synthèse du stockage : disques en erreur,
// nombre de disques, vdevs de données, caches, logs, spares.
import type { TrueNasPool } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';
import RingGauge from '../../components/RingGauge.vue';
import StatusDot from '../../components/ds/StatusDot.vue';
import {
  meterTone,
  poolDisksWithErrors,
  poolTone,
  poolTopologyLabel,
  poolUsedPercent,
} from './truenas-api';

const props = defineProps<{ pool: TrueNasPool }>();
const i18n = useI18n();
const { t } = i18n;
const format = useFormat();

function statusText(status: string): string {
  const key = `truenas.pool.status.${status.toLowerCase()}`;
  return i18n.te(key) ? t(key) : status;
}
const used = computed(() => poolUsedPercent(props.pool));
const topology = computed(() => poolTopologyLabel(props.pool, t));
const withErrors = computed(() => poolDisksWithErrors(props.pool));
const duration = computed(() => {
  const seconds = props.pool.lastScrub?.durationSeconds ?? null;
  if (seconds === null) return null;
  const minutes = Math.round(seconds / 60);
  return t('truenas.pool.duration', { hours: Math.floor(minutes / 60), minutes: minutes % 60 });
});
</script>

<template>
  <v-card variant="flat" border class="widget" :data-pool="pool.name">
    <div class="widget__head">
      <h2 class="widget__title mono">{{ pool.name }}</h2>
      <StatusDot
        class="text-body-small ms-auto"
        :color="poolTone(pool)"
        :label="statusText(pool.status)"
        data-test="pool-status"
      />
    </div>
    <div class="pool__top">
      <dl class="pool__facts text-body-small">
        <dt class="text-muted">{{ t('truenas.pool.topology') }}</dt>
        <dd class="mono" data-test="pool-topology">{{ topology }}</dd>
        <dt class="text-muted">{{ t('truenas.pool.usable') }}</dt>
        <dd class="mono">{{ pool.size === null ? '—' : format.bytes(pool.size) }}</dd>
        <dt class="text-muted">{{ t('truenas.pool.free') }}</dt>
        <dd class="mono">{{ pool.free === null ? '—' : format.bytes(pool.free) }}</dd>
        <dt class="text-muted">{{ t('truenas.pool.last_scrub') }}</dt>
        <dd class="mono" data-test="pool-last-scrub">
          {{ pool.lastScrub?.at ? format.dateTime(pool.lastScrub.at) : '—' }}
        </dd>
        <template v-if="duration">
          <dt class="text-muted">{{ t('truenas.pool.scrub_duration') }}</dt>
          <dd class="mono">{{ duration }}</dd>
        </template>
      </dl>
      <RingGauge
        :value="used"
        :label="t('truenas.pool.used')"
        :caption="t('truenas.pool.used_short')"
        :tone="meterTone(used)"
        :size="100"
      />
    </div>
    <div v-if="pool.scan" class="pool__scan" data-test="pool-scan">
      <span class="text-body-small text-muted">{{
        t(`truenas.pool.scan.${pool.scan.function === 'RESILVER' ? 'resilver' : 'scrub'}`, {
          percent: pool.scan.percentage === null ? '…' : Math.floor(pool.scan.percentage),
        })
      }}</span>
      <v-progress-linear
        :model-value="pool.scan.percentage ?? 0"
        :indeterminate="pool.scan.percentage === null"
        color="info"
        rounded
        height="4"
        :aria-label="t('truenas.pool.scan_label', { pool: pool.name })"
      />
    </div>
    <dl class="pool__storage text-body-small" data-test="pool-storage">
      <div>
        <dt class="text-muted">{{ t('truenas.pool.disks_errors') }}</dt>
        <dd class="mono" :class="{ 'text-warning': withErrors > 0 }">
          {{ t('truenas.pool.of', { count: withErrors, total: pool.disks.length }) }}
        </dd>
      </div>
      <div>
        <dt class="text-muted">{{ t('truenas.pool.data_vdevs') }}</dt>
        <dd class="mono">{{ pool.topology.dataVdevs }}</dd>
      </div>
      <div>
        <dt class="text-muted">{{ t('truenas.pool.caches') }}</dt>
        <dd class="mono">{{ pool.topology.caches }}</dd>
      </div>
      <div>
        <dt class="text-muted">{{ t('truenas.pool.logs') }}</dt>
        <dd class="mono">{{ pool.topology.logs }}</dd>
      </div>
      <div>
        <dt class="text-muted">{{ t('truenas.pool.spares') }}</dt>
        <dd class="mono">{{ pool.topology.spares }}</dd>
      </div>
      <div>
        <dt class="text-muted">{{ t('truenas.pool.total_disks') }}</dt>
        <dd class="mono">{{ pool.disks.length }}</dd>
      </div>
    </dl>
  </v-card>
</template>

<style scoped>
.pool__top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.pool__facts {
  display: grid;
  flex: 1 1 200px;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 6px 12px;
  margin: 0;
}
.pool__facts dd {
  margin: 0;
}
.pool__scan {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 12px;
}
.pool__storage {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px 12px;
  margin: 16px 0 0;
  padding-top: 12px;
  border-top: 1px solid rgb(var(--v-theme-divider));
}
.pool__storage dd {
  margin: 0;
}
</style>
