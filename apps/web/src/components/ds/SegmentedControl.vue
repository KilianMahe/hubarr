<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts" generic="V extends string | number">
// Groupe de boutons à choix unique (design/refonte/DESIGN.md §5) : vue,
// période, type… Le segment actif se détache sur `control` ; chaque segment
// est un vrai bouton `aria-pressed`, le groupe porte son nom (`ariaLabel`).
// Un choix est toujours actif : recliquer le segment actif ne fait rien.
import type { SegmentedOption } from './types';

const props = defineProps<{
  modelValue: V;
  options: readonly SegmentedOption<V>[];
  ariaLabel?: string | undefined;
  /** Prend toute la largeur disponible, segments de même taille (mobile). */
  block?: boolean;
}>();
const emit = defineEmits<{ 'update:modelValue': [value: V] }>();

function select(value: V): void {
  if (value !== props.modelValue) emit('update:modelValue', value);
}
</script>

<template>
  <div
    class="segmented"
    :class="{ 'segmented--block': block }"
    role="group"
    :aria-label="ariaLabel"
    data-test="segmented-control"
  >
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      class="segmented__item"
      :class="{ 'segmented__item--active': option.value === modelValue }"
      :aria-pressed="option.value === modelValue"
      :aria-label="option.ariaLabel"
      :title="option.label ? undefined : option.ariaLabel"
      :data-test="option.dataTest"
      @click="select(option.value)"
    >
      <v-icon v-if="option.icon" :icon="option.icon" size="18" />
      <span
        v-if="option.dot"
        class="segmented__dot"
        :style="{ background: option.dot }"
        aria-hidden="true"
      />
      <span v-if="option.label">{{ option.label }}</span>
    </button>
  </div>
</template>

<style scoped>
.segmented {
  display: inline-flex;
  flex-wrap: nowrap;
  gap: 2px;
  max-width: 100%;
  padding: 3px;
  overflow-x: auto;
  scrollbar-width: none;
  border: 1px solid rgb(var(--v-theme-control));
  border-radius: var(--hb-radius-control);
  background: rgb(var(--v-theme-surface));
}
.segmented::-webkit-scrollbar {
  display: none;
}
.segmented--block {
  display: flex;
  width: 100%;
}
.segmented--block .segmented__item {
  flex: 1 1 0;
}
.segmented__item {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  flex: none;
  min-width: 34px;
  height: 32px;
  padding: 0 12px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: rgb(var(--v-theme-muted));
  font: inherit;
  font-size: 0.8125rem;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
}
.segmented__dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}
.segmented__item:has(> .v-icon:only-child) {
  padding: 0;
}
.segmented__item:hover {
  color: rgb(var(--v-theme-on-surface));
}
.segmented__item:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: -2px;
}
.segmented__item--active {
  background: rgb(var(--v-theme-control));
  color: rgb(var(--v-theme-on-surface));
}
/* Mobile : zones tactiles de 44 px (DESIGN.md §7). */
@media (max-width: 959px) {
  .segmented__item {
    min-width: 44px;
    height: 44px;
  }
}
</style>
