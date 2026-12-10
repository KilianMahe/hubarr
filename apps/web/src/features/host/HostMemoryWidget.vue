<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Mémoire de l'hôte : total en grand, répartition en donut (programmes,
// cache et tampons rendus à la demande, libre), puis le swap utilisé.
import type { HostOverview } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';
import DonutChart, { type DonutSegment } from '../../components/DonutChart.vue';
import ProgressRow from '../../components/ds/ProgressRow.vue';

const props = defineProps<{ memory: HostOverview['memory'] }>();
const { t } = useI18n();
const format = useFormat();

const segments = computed<DonutSegment[]>(() => {
  const { used, cache, free } = props.memory;
  if (used === null || cache === null || free === null) return [];
  return [
    { key: 'used', label: t('host.memory.used'), value: used, color: 'warning' },
    { key: 'cache', label: t('host.memory.cache'), value: cache, color: 'primary' },
    { key: 'free', label: t('host.memory.free'), value: free, color: 'info' },
  ].map((segment) => ({ ...segment, text: format.bytes(segment.value) }));
});
const swapPercent = computed(() => {
  const { swapTotal, swapUsed } = props.memory;
  return swapTotal !== null && swapUsed !== null && swapTotal > 0
    ? (swapUsed / swapTotal) * 100
    : null;
});
</script>

<template>
  <v-card class="widget" data-test="host-memory">
    <h2 class="widget__title">{{ t('host.memory.title') }}</h2>
    <div class="memory__total">
      <span class="hb-figure" data-test="host-memory-total">{{
        memory.total === null ? '—' : format.bytes(memory.total)
      }}</span>
      <span class="text-body-small text-muted">{{ t('host.memory.total') }}</span>
    </div>
    <DonutChart v-if="segments.length > 0" :segments="segments" />
    <p v-else class="text-body-small text-muted mb-0">{{ t('host.memory.unavailable') }}</p>
    <div class="memory__swap" data-test="host-swap">
      <span class="text-body-small text-muted">{{ t('host.memory.swap') }}</span>
      <ProgressRow v-if="swapPercent !== null" :value="swapPercent" color="warning">
        <span class="num">{{
          t('host.used_of', {
            used: format.bytes(memory.swapUsed),
            total: format.bytes(memory.swapTotal),
          })
        }}</span>
      </ProgressRow>
      <span v-else class="text-body-small">{{ t('host.memory.no_swap') }}</span>
    </div>
  </v-card>
</template>

<style scoped>
.memory__total {
  display: flex;
  flex-direction: column;
  margin-bottom: 12px;
}
.memory__swap {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 16px;
}
</style>
