<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Frise de disponibilité d'un service : une tranche par intervalle de la
// période (verte : toutes les sondes ont réussi, orange : une partie, rouge :
// aucune, neutre : pas de sonde). Infobulle de la tranche (dates,
// disponibilité, latence moyenne) au survol, au clic, à l'appui ou au clavier
// (`useBarHover`, comme les graphiques en barres). Le nom accessible porte un
// résumé textuel (disponibilité de la période, tranches avec incident) : la
// frise ne repose pas sur les seules couleurs.
import type { MonitoringBucket } from '@hubarr/shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useBarHover } from '../../app/chart-hover';
import { useFormat } from '../../app/format';
import ChartTooltip from '../../components/ChartTooltip.vue';
import { bucketTone, formatUptime } from './monitoring-api';

const props = defineProps<{
  buckets: MonitoringBucket[];
  /** Début de la première tranche (ISO). */
  start: string;
  bucketMinutes: number;
  /** Nom accessible (service et période). */
  name: string;
}>();
const { t, locale } = useI18n();
const format = useFormat();
const root = ref<HTMLElement | null>(null);
const hover = useBarHover(root, () => props.buckets.length);

const cells = computed(() => props.buckets.map((bucket) => bucketTone(bucket)));
const label = computed(() => {
  const known = props.buckets.flatMap((bucket) => (bucket.uptime === null ? [] : [bucket.uptime]));
  if (known.length === 0) return t('monitoring.strip.summary_empty', { name: props.name });
  const uptime = known.reduce((sum, value) => sum + value, 0) / known.length;
  const incidents = known.filter((value) => value < 1).length;
  return t('monitoring.strip.summary', {
    name: props.name,
    uptime: formatUptime(uptime, locale.value),
    incidents,
  });
});
const tip = computed(() => {
  const index = hover.active.value;
  const bucket = index === null ? undefined : props.buckets[index];
  if (index === null || bucket === undefined) return null;
  const from = Date.parse(props.start) + index * props.bucketMinutes * 60_000;
  const to = from + props.bucketMinutes * 60_000;
  const daily = props.bucketMinutes >= 24 * 60;
  return {
    index,
    period: daily
      ? format.date(from)
      : t('monitoring.strip.period', { from: format.dayTime(from), to: format.time(to) }),
    uptime:
      bucket.uptime === null
        ? t('monitoring.strip.no_data')
        : t('monitoring.strip.uptime', { value: formatUptime(bucket.uptime, locale.value) }),
    latency:
      bucket.latencyMs === null ? null : t('monitoring.latency_ms', { ms: bucket.latencyMs }),
  };
});
</script>

<template>
  <div ref="root" class="strip" data-test="availability-strip">
    <div
      class="strip__cells"
      role="img"
      tabindex="0"
      :aria-label="label"
      :style="{ gridTemplateColumns: `repeat(${Math.max(1, cells.length)}, minmax(0, 1fr))` }"
      v-on="hover.listeners"
    >
      <span
        v-for="(tone, i) in cells"
        :key="i"
        class="strip__cell"
        :class="{ 'strip__cell--dim': hover.active.value !== null && hover.active.value !== i }"
        :style="tone === 'neutral' ? undefined : { background: `rgb(var(--v-theme-${tone}))` }"
        :data-tone="tone"
      />
    </div>
    <ChartTooltip v-if="tip" :index="tip.index" :count="cells.length">
      <div class="font-weight-medium mb-1">{{ tip.period }}</div>
      <div>{{ tip.uptime }}</div>
      <div v-if="tip.latency" class="num">{{ tip.latency }}</div>
    </ChartTooltip>
  </div>
</template>

<style scoped>
.strip {
  position: relative;
}
.strip__cells {
  display: grid;
  gap: 2px;
  height: 22px;
  cursor: pointer;
  outline: none;
}
.strip__cells:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
  border-radius: 4px;
}
/* Tranche sans sonde : rail `track` (design/cinema/DESIGN.md §5). */
.strip__cell {
  border-radius: 3px;
  background: rgb(var(--v-theme-track));
}
.strip__cell--dim {
  opacity: 0.55;
}
/* L'infobulle passe sous la frise (la carte n'a pas de place au-dessus). */
.strip :deep(.chart-tooltip) {
  top: 28px;
}
</style>
