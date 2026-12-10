<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Hubarr lui-même : processeur et mémoire de son conteneur (cgroup), mémoire
// du processus, délai de la boucle d'événements, taille de la base SQLite,
// durée de fonctionnement.
import type { HostOverview } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';
import ProgressRow from '../../components/ds/ProgressRow.vue';
import { uptimeParts } from '../truenas/truenas-api';
import { containerMemoryPercent } from './host-api';

const props = defineProps<{ hubarr: HostOverview['hubarr'] }>();
const { t } = useI18n();
const format = useFormat();

const memoryPercent = computed(() => containerMemoryPercent(props.hubarr));
const uptime = computed(() => {
  const parts = uptimeParts(props.hubarr.uptimeSeconds);
  return parts === null ? '—' : t('host.hubarr.duration', parts);
});
const ms = (value: number | null) => (value === null ? '—' : t('host.hubarr.ms', { value }));
</script>

<template>
  <v-card class="widget" data-test="host-hubarr">
    <h2 class="widget__title">{{ t('host.hubarr.title') }}</h2>
    <p class="widget__subtitle text-muted">{{ t('host.hubarr.subtitle') }}</p>
    <div class="hubarr__cpu">
      <span class="hb-figure" data-test="host-hubarr-cpu">{{
        hubarr.cpu === null ? '—' : `${String(hubarr.cpu)} %`
      }}</span>
      <span class="text-body-small text-muted">{{ t('host.hubarr.cpu') }}</span>
    </div>
    <ProgressRow v-if="memoryPercent !== null" :value="memoryPercent" color="primary" class="mb-3">
      <span class="num">{{
        t('host.hubarr.memory_of', {
          used: format.bytes(hubarr.memory),
          total: format.bytes(hubarr.memoryLimit),
        })
      }}</span>
    </ProgressRow>
    <dl class="hubarr__facts text-body-small">
      <template v-if="memoryPercent === null">
        <dt class="text-muted">{{ t('host.hubarr.memory') }}</dt>
        <dd class="num">{{ hubarr.memory === null ? '—' : format.bytes(hubarr.memory) }}</dd>
      </template>
      <dt class="text-muted">{{ t('host.hubarr.rss') }}</dt>
      <dd class="num">{{ format.bytes(hubarr.rss) }}</dd>
      <dt class="text-muted">{{ t('host.hubarr.heap') }}</dt>
      <dd class="num">{{ format.bytes(hubarr.heapUsed) }}</dd>
      <dt class="text-muted">{{ t('host.hubarr.event_loop') }}</dt>
      <dd class="num" data-test="host-event-loop">
        {{ ms(hubarr.eventLoopMs) }}
        <span class="text-muted"
          >· {{ t('host.hubarr.p99', { value: ms(hubarr.eventLoopP99Ms) }) }}</span
        >
      </dd>
      <dt class="text-muted">{{ t('host.hubarr.database') }}</dt>
      <dd class="num">
        {{ hubarr.databaseBytes === null ? '—' : format.bytes(hubarr.databaseBytes) }}
      </dd>
      <dt class="text-muted">{{ t('host.hubarr.uptime') }}</dt>
      <dd class="num">{{ uptime }}</dd>
    </dl>
  </v-card>
</template>

<style scoped>
.hubarr__cpu {
  display: flex;
  flex-direction: column;
  margin-bottom: 12px;
}
.hubarr__facts {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 6px 12px;
  margin: 0;
}
.hubarr__facts dd {
  margin: 0;
  overflow-wrap: anywhere;
}
</style>
