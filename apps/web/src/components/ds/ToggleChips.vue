<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts" generic="T extends string | number">
// Puces à cocher (choix multiple, design/cinema/DESIGN.md §5) : 38 px en
// pilule, cochée en `accent-soft` bordée d'accent avec une coche ; chaque
// puce est un vrai bouton `aria-pressed` (44 px de zone tactile sous 960 px).
// Choix unique : `FilterChips`.
import { msCheck } from '../symbols';
import type { ToggleChipOption } from './types';

const model = defineModel<T[]>({ required: true });
defineProps<{
  options: readonly ToggleChipOption<T>[];
  /** Nom du groupe pour les lecteurs d'écran. */
  label?: string | undefined;
}>();

function toggle(value: T): void {
  model.value = model.value.includes(value)
    ? model.value.filter((item) => item !== value)
    : [...model.value, value];
}
</script>

<template>
  <div class="toggle-chips" role="group" :aria-label="label" data-test="toggle-chips">
    <button
      v-for="option in options"
      :key="String(option.value)"
      type="button"
      class="toggle-chips__item"
      :class="{ 'toggle-chips__item--on': model.includes(option.value) }"
      :aria-pressed="model.includes(option.value)"
      :data-test="option.dataTest"
      @click="toggle(option.value)"
    >
      <v-icon v-if="model.includes(option.value)" :icon="msCheck" size="16" />
      <span>{{ option.label }}</span>
    </button>
  </div>
</template>

<style scoped>
.toggle-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.toggle-chips__item {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: var(--hb-toggle-chip-height);
  margin-block: 3px;
  padding: 0 13px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--hb-radius-pill);
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  font: inherit;
  font-size: 0.8125rem;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
}
/* Zone tactile de 44 px. */
.toggle-chips__item::before {
  position: absolute;
  inset: -3px 0;
  content: '';
}
.toggle-chips__item--on {
  border-color: rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-accent-soft));
  color: rgb(var(--v-theme-on-accent-soft));
}
.toggle-chips__item:focus-visible {
  outline: var(--hb-focus-ring);
  outline-offset: var(--hb-focus-offset);
}
</style>
