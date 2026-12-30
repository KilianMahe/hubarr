<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts" generic="V extends string | number">
// Groupe de boutons à choix unique (design/cinema/DESIGN.md §5) : vue,
// période, type… Conteneur en pilule sur `surface-alt`, segment actif en
// `pill` / `on-pill`. Segments de 34 px sur PC (lignes de réglage) et de
// 44 px sous 960 px ; `size="large"` (onglets mobiles d'une bibliothèque) :
// conteneur de 52 px sur `surface`, segments de 44 px. Chaque segment est un
// vrai bouton `aria-pressed`, le groupe porte son nom (`ariaLabel`). Un choix
// est toujours actif : recliquer le segment actif ne fait rien. Un segment
// `disabled` reste visible (opacité .4) sans être proposé ; `tone="primary"`
// met le segment actif en `primary` (tailles S / M / L de l'accueil) ;
// `tone="background"` le met en `background` / `on-background` (filtre par
// serveur de l'Activité, `B2-Activite`), avec un point de 8 px.
import type { SegmentedOption } from './types';

const props = defineProps<{
  modelValue: V;
  options: readonly SegmentedOption<V>[];
  ariaLabel?: string | undefined;
  /** Prend toute la largeur disponible, segments de même taille (mobile). */
  block?: boolean;
  /** Passe à la ligne quand les libellés ne tiennent pas (mobile, avec `block`). */
  wrap?: boolean;
  /** `large` : conteneur de 52 px, segments de 44 px. */
  size?: 'default' | 'large';
  /**
   * `primary` : segment actif en `primary` / `on-primary` au lieu de `pill` ;
   * `background` : en `background` / `on-background`.
   */
  tone?: 'pill' | 'primary' | 'background';
}>();
const emit = defineEmits<{ 'update:modelValue': [value: V] }>();

function select(value: V): void {
  if (value !== props.modelValue) emit('update:modelValue', value);
}
</script>

<template>
  <div
    class="segmented"
    :class="{
      'segmented--block': block,
      'segmented--wrap': wrap,
      'segmented--large': size === 'large',
      'segmented--primary': tone === 'primary',
      'segmented--background': tone === 'background',
    }"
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
      :disabled="option.disabled || undefined"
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
  --segment-height: var(--hb-segment-height);
  display: inline-flex;
  flex-wrap: nowrap;
  gap: 2px;
  max-width: 100%;
  padding: 3px;
  overflow-x: auto;
  scrollbar-width: none;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--hb-radius-pill);
  background: rgb(var(--v-theme-surface-alt));
}
.segmented::-webkit-scrollbar {
  display: none;
}
.segmented--large {
  --segment-height: var(--hb-touch-target);
  padding: 4px;
  background: rgb(var(--v-theme-surface));
}
.segmented--block {
  display: flex;
  width: 100%;
}
.segmented--block .segmented__item {
  flex: 1 1 0;
}
.segmented--wrap {
  flex-wrap: wrap;
  /* Arrondi d'une seule ligne, gardé sur plusieurs. */
  border-radius: calc(var(--segment-height) / 2 + 4px);
}
.segmented--wrap .segmented__item {
  flex: 1 1 auto;
}
.segmented__item {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  flex: none;
  min-width: var(--segment-height);
  height: var(--segment-height);
  padding: 0 14px;
  border: 0;
  border-radius: var(--hb-radius-pill);
  background: transparent;
  color: rgb(var(--v-theme-muted));
  font: inherit;
  font-size: 0.8125rem;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
}
.segmented--large .segmented__item {
  padding: 0 18px;
  font-size: 0.875rem;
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
  outline: var(--hb-focus-ring);
  outline-offset: -2px;
}
.segmented__item--active,
.segmented__item--active:hover {
  background: rgb(var(--v-theme-pill));
  color: rgb(var(--v-theme-on-pill));
}
.segmented--primary .segmented__item--active,
.segmented--primary .segmented__item--active:hover {
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-primary));
}
.segmented--background .segmented__item--active,
.segmented--background .segmented__item--active:hover {
  background: rgb(var(--v-theme-background));
  color: rgb(var(--v-theme-on-background));
}
.segmented--background .segmented__dot {
  width: 8px;
  height: 8px;
}
.segmented__item:disabled {
  opacity: 0.4;
  cursor: default;
}
.segmented__item:disabled:hover {
  color: rgb(var(--v-theme-muted));
}
/* Mobile : zones tactiles de 44 px (DESIGN.md §7). */
@media (max-width: 959px) {
  .segmented {
    --segment-height: var(--hb-touch-target);
  }
}
</style>
