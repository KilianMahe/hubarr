<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Infobulle d'une barre de graphique (`useBarHover`) : posée au-dessus de la
// zone du graphique, centrée sur la barre active, calée au bord près des
// extrémités. Le contenu vient du slot ; annoncée aux lecteurs d'écran.
import { computed } from 'vue';
import { tipAlign } from '../app/chart-hover';

const props = defineProps<{ index: number; count: number }>();
const style = computed(() => tipAlign(props.index, props.count));
</script>

<template>
  <div class="chart-tooltip text-body-small" :style="style" role="status" data-test="chart-tooltip">
    <slot />
  </div>
</template>

<style scoped>
.chart-tooltip {
  position: absolute;
  top: 4px;
  z-index: 2;
  min-width: 140px;
  max-width: min(280px, 90%);
  padding: 8px 10px;
  border-radius: 8px;
  background: rgb(var(--v-theme-surface-alt, var(--v-theme-surface)));
  color: rgb(var(--v-theme-on-surface));
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25);
  pointer-events: none;
}
</style>
