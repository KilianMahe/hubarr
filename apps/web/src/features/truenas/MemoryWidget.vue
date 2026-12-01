<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Widget mémoire : mémoire totale disponible en grand, et sa répartition en
// donut : libre, cache ZFS (ARC, rendu à la demande), services (le reste).
import type { TrueNasOverview } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';
import DonutChart, { type DonutSegment } from '../../components/DonutChart.vue';

const props = defineProps<{ memory: TrueNasOverview['memory'] }>();
const { t } = useI18n();
const format = useFormat();

const segments = computed<DonutSegment[]>(() => {
  const { free, zfsCache, services } = props.memory;
  if (free === null || zfsCache === null || services === null) return [];
  return [
    { key: 'free', label: t('truenas.memory.free'), value: free, color: 'info' },
    { key: 'zfs', label: t('truenas.memory.zfs'), value: zfsCache, color: 'primary' },
    { key: 'services', label: t('truenas.memory.services'), value: services, color: 'warning' },
  ].map((segment) => ({ ...segment, text: format.bytes(segment.value) }));
});
</script>

<template>
  <v-card variant="flat" border class="widget" data-test="truenas-memory">
    <h2 class="widget__title">{{ t('truenas.memory.title') }}</h2>
    <div class="memory__total">
      <span class="memory__value mono" data-test="memory-total">{{
        memory.total === null ? '—' : format.bytes(memory.total)
      }}</span>
      <span class="text-body-small text-muted">{{ t('truenas.memory.total') }}</span>
    </div>
    <DonutChart v-if="segments.length > 0" :segments="segments" />
    <p v-else class="text-body-small text-muted mb-0">{{ t('truenas.memory.unavailable') }}</p>
  </v-card>
</template>

<style scoped>
.memory__total {
  display: flex;
  flex-direction: column;
  margin-bottom: 12px;
}
.memory__value {
  font-size: 1.75rem;
  font-weight: 500;
  line-height: 1.2;
}
</style>
