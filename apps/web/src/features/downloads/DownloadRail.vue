<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Rail d'avancement d'un téléchargement (design/cinema/DESIGN.md §4
// Téléchargements, `PC-Telechargements`, `B2-Telechargements`) : rail de 8 px
// `track` puis pourcentage en gras de la même couleur : `primary` en cours,
// `success` à 100 % ou en envoi, warning en pause, `error` en erreur.
import { computed } from 'vue';
import { progressColor, type ProgressTone } from '../../components/ds/progress';

const props = defineProps<{ value: number; tone: ProgressTone; label?: string | undefined }>();
const color = computed(() => progressColor(props.tone));
const percent = computed(() => Math.round(Math.min(100, Math.max(0, props.value))));
</script>

<template>
  <span class="download-rail" data-test="download-rail" :data-tone="tone">
    <v-progress-linear
      :model-value="percent"
      :color="color"
      class="download-rail__bar"
      :aria-label="label"
      role="progressbar"
      :aria-valuenow="percent"
      aria-valuemin="0"
      aria-valuemax="100"
    />
    <span class="download-rail__value num" :class="`text-${color}`">{{ percent }}%</span>
  </span>
</template>

<style scoped>
.download-rail {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.download-rail__bar {
  flex: 1 1 auto;
  min-width: 48px;
}
.download-rail__value {
  flex: none;
  min-width: 40px;
  font-size: 0.875rem;
  font-weight: 700;
  text-align: end;
}
</style>
