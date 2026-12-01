<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Jauge en anneau (SVG) : une mesure en pourcentage, valeur et libellé au
// centre. `role="meter"` (une mesure, pas une progression) avec sa valeur
// écrite ; teinte du thème selon les seuils (`tone`), jamais seule porteuse
// de l'information.
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{
    /** Pourcentage (0 à 100), `null` si inconnu. */
    value: number | null;
    /** Nom accessible. */
    label: string;
    /** Texte sous la valeur (« Moyenne »). */
    caption?: string;
    /** Couleur du thème de l'arc. */
    tone?: string;
    size?: number;
  }>(),
  { caption: '', tone: 'primary', size: 112 },
);
const RADIUS = 42;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const clamped = computed(() => Math.min(100, Math.max(0, props.value ?? 0)));
const text = computed(() => (props.value === null ? '—' : `${String(Math.round(props.value))} %`));
</script>

<template>
  <div
    class="ring"
    :style="{ width: `${size}px`, height: `${size}px` }"
    v-bind="
      value === null
        ? {}
        : {
            role: 'meter',
            'aria-valuemin': 0,
            'aria-valuemax': 100,
            'aria-valuenow': Math.round(value),
            'aria-valuetext': text,
          }
    "
    :aria-label="label"
    data-test="ring-gauge"
  >
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" :r="RADIUS" class="ring__track" />
      <circle
        cx="50"
        cy="50"
        :r="RADIUS"
        class="ring__arc"
        :style="{ stroke: `rgb(var(--v-theme-${tone}))` }"
        :stroke-dasharray="`${(clamped / 100) * CIRCUMFERENCE} ${CIRCUMFERENCE}`"
      />
    </svg>
    <span class="ring__center">
      <span class="ring__value mono">{{ text }}</span>
      <span v-if="caption" class="ring__caption text-muted">{{ caption }}</span>
    </span>
  </div>
</template>

<style scoped>
.ring {
  position: relative;
  flex: none;
}
.ring svg {
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}
.ring__track,
.ring__arc {
  fill: none;
  stroke-width: 9;
}
.ring__track {
  stroke: rgb(var(--v-theme-surface-alt));
}
.ring__arc {
  stroke-linecap: round;
  transition: stroke-dasharray 0.4s ease;
}
@media (prefers-reduced-motion: reduce) {
  .ring__arc {
    transition: none;
  }
}
.ring__center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
}
.ring__value {
  font-size: 1.375rem;
  font-weight: 500;
  line-height: 1.1;
}
.ring__caption {
  font-size: 0.75rem;
}
</style>
