<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// État d'un élément (design/refonte/DESIGN.md §1.5 et §5) : point de couleur
// suivi de son libellé, jamais la couleur seule. `color` (couleur du thème)
// remplace celle de l'état pour les cas hors liste (en ligne, injoignable…).
import { computed } from 'vue';
import { STATUS_COLORS, type StatusKind } from './status';

const props = withDefaults(
  defineProps<{
    label: string;
    status?: StatusKind | undefined;
    color?: string | undefined;
    size?: number;
  }>(),
  { status: undefined, color: undefined, size: 6 },
);
const tone = computed(
  () => props.color ?? (props.status ? STATUS_COLORS[props.status] : 'neutral'),
);
</script>

<template>
  <span
    class="status-dot"
    :style="{ '--dot-color': `rgb(var(--v-theme-${tone}))`, '--dot-size': `${size}px` }"
    :data-status="status"
    data-test="status-dot"
  >
    <span class="status-dot__point" aria-hidden="true" />
    <span class="status-dot__label">{{ label }}</span>
  </span>
</template>

<style scoped>
.status-dot {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.status-dot__point {
  flex: none;
  width: var(--dot-size);
  height: var(--dot-size);
  border-radius: 50%;
  background: var(--dot-color);
}
.status-dot__label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
