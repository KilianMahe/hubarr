<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Latence moyenne d'un service par tranche de la période choisie, en courbe
// d'aire ; une tranche sans sonde réussie coupe la courbe.
import type { MonitoringBucket } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import AreaChart from '../../components/AreaChart.vue';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{
  name: string;
  rangeLabel: string;
  buckets: MonitoringBucket[];
  start: string;
  bucketMinutes: number;
}>();
const { t } = useI18n();
const format = useFormat();

const daily = computed(() => props.bucketMinutes >= 24 * 60);
const labels = computed(() =>
  props.buckets.map((_, i) => {
    const at = Date.parse(props.start) + i * props.bucketMinutes * 60_000;
    const label = daily.value
      ? format.date(at)
      : props.bucketMinutes < 60 * 3
        ? format.time(at)
        : format.dayTime(at);
    return label ?? '';
  }),
);
const values = computed(() => props.buckets.map((bucket) => bucket.latencyMs));
const empty = computed(() => props.buckets.every((bucket) => bucket.latencyMs === null));
const ms = (value: number) => t('monitoring.latency_ms', { ms: value });
</script>

<template>
  <ResponsiveDialog
    v-model="open"
    :title="t('monitoring.latency_title', { service: name, range: rangeLabel })"
    :max-width="720"
  >
    <p v-if="empty" class="text-center text-muted py-6">{{ t('monitoring.strip.empty') }}</p>
    <AreaChart
      v-else
      :values="values"
      :labels="labels"
      :name="t('monitoring.latency_title', { service: name, range: rangeLabel })"
      :format="ms"
      :empty-text="t('monitoring.strip.no_data')"
      data-test="latency-chart"
    />
  </ResponsiveDialog>
</template>
