<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Donut (SVG) : répartition d'un total en segments (mémoire libre, cache,
// services…), avec sa légende à côté (point, libellé, valeur écrite). Le nom
// accessible résume la répartition : l'information ne repose pas sur les
// seules couleurs.
import { computed } from 'vue';

export interface DonutSegment {
  key: string;
  label: string;
  value: number;
  /** Texte de la valeur (« 13,4 Gio »). */
  text: string;
  /** Couleur du thème. */
  color: string;
}

const props = withDefaults(defineProps<{ segments: DonutSegment[]; size?: number }>(), {
  size: 140,
});
const RADIUS = 38;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const total = computed(() => props.segments.reduce((sum, segment) => sum + segment.value, 0));
const arcs = computed(() => {
  let offset = 0;
  return props.segments.map((segment) => {
    const length = total.value > 0 ? (segment.value / total.value) * CIRCUMFERENCE : 0;
    const arc = { ...segment, length, offset };
    offset += length;
    return arc;
  });
});
const summary = computed(() =>
  props.segments.map((segment) => `${segment.label} : ${segment.text}`).join(', '),
);
</script>

<template>
  <div class="donut" data-test="donut-chart">
    <svg
      :width="size"
      :height="size"
      viewBox="0 0 100 100"
      role="img"
      :aria-label="summary"
      class="donut__svg"
    >
      <circle cx="50" cy="50" :r="RADIUS" class="donut__track" />
      <circle
        v-for="arc in arcs"
        :key="arc.key"
        cx="50"
        cy="50"
        :r="RADIUS"
        class="donut__arc"
        :style="{ stroke: `rgb(var(--v-theme-${arc.color}))` }"
        :stroke-dasharray="`${arc.length} ${CIRCUMFERENCE - arc.length}`"
        :stroke-dashoffset="-arc.offset"
      />
    </svg>
    <ul class="donut__legend">
      <li v-for="segment in segments" :key="segment.key" :data-segment="segment.key">
        <span
          class="donut__dot"
          :style="{ background: `rgb(var(--v-theme-${segment.color}))` }"
          aria-hidden="true"
        />
        <span class="text-muted">{{ segment.label }}</span>
        <span class="mono ms-auto">{{ segment.text }}</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.donut {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
}
.donut__svg {
  flex: none;
  transform: rotate(-90deg);
}
.donut__track,
.donut__arc {
  fill: none;
  stroke-width: 16;
}
.donut__track {
  stroke: rgb(var(--v-theme-surface-alt));
}
.donut__legend {
  display: flex;
  flex: 1 1 140px;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  font-size: 0.8125rem;
  list-style: none;
}
.donut__legend li {
  display: flex;
  align-items: center;
  gap: 8px;
}
.donut__dot {
  width: 8px;
  height: 8px;
  border-radius: 2px;
  flex: none;
}
</style>
