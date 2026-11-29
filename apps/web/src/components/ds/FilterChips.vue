<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts" generic="T extends string | number">
// Filtres exclusifs (design/refonte/DESIGN.md §4 et §4 bis), compteur
// facultatif en mono. Deux formes :
// - puces (par défaut) : rangée défilante sans barre visible, puce active
//   pleine (texte sur fond clair), 34 px de haut (44 px de zone tactile) ;
// - onglets (`variant="tabs"`, statuts d'une bibliothèque sur grand écran) :
//   libellés soulignés à l'accent sur la ligne de séparation.
// Chaque filtre est un vrai bouton `aria-pressed`.
import type { FilterChipOption } from './types';

const model = defineModel<T>({ required: true });
withDefaults(
  defineProps<{
    options: FilterChipOption<T>[];
    testPrefix?: string | undefined;
    variant?: 'chips' | 'tabs';
    /** Nom du groupe pour les lecteurs d'écran. */
    label?: string | undefined;
    /** Valeur dont le compteur est mis en avant (orange : manquants). */
    warnValue?: T | null;
  }>(),
  { testPrefix: undefined, variant: 'chips', label: undefined, warnValue: null },
);
</script>

<template>
  <div
    class="filter-chips"
    :class="`filter-chips--${variant}`"
    role="group"
    :aria-label="label"
    data-test="filter-chips"
  >
    <button
      v-for="option in options"
      :key="String(option.value)"
      type="button"
      class="filter-chips__item"
      :class="{ 'filter-chips__item--active': option.value === model }"
      :aria-pressed="option.value === model"
      :data-test="testPrefix ? `${testPrefix}-${option.value}` : undefined"
      @click="model = option.value"
    >
      <v-icon v-if="option.icon" :icon="option.icon" size="16" />
      <span>{{ option.label }}</span>
      <span
        v-if="option.count !== undefined && option.count !== null"
        class="filter-chips__count mono"
        :class="{ 'filter-chips__count--warn': option.value === warnValue && option.count > 0 }"
        >{{ variant === 'chips' ? `· ${option.count}` : option.count }}</span
      >
    </button>
  </div>
</template>

<style scoped>
.filter-chips {
  display: flex;
  gap: 8px;
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: none;
}
.filter-chips::-webkit-scrollbar {
  display: none;
}
.filter-chips__item {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 6px;
  border: 0;
  background: transparent;
  color: rgb(var(--v-theme-subtle));
  font: inherit;
  white-space: nowrap;
  cursor: pointer;
}
.filter-chips__item:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: -2px;
}
/* Puces */
.filter-chips--chips .filter-chips__item {
  height: 34px;
  margin-block: 5px;
  padding: 0 14px;
  border: 1px solid rgb(var(--v-theme-control));
  border-radius: 17px;
  font-size: 0.8125rem;
  font-weight: 500;
}
.filter-chips--chips .filter-chips__item--active {
  border-color: rgb(var(--v-theme-on-surface));
  background: rgb(var(--v-theme-on-surface));
  color: rgb(var(--v-theme-surface));
}
/* Onglets */
.filter-chips--tabs {
  gap: 4px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.filter-chips--tabs .filter-chips__item {
  min-height: 44px;
  margin-bottom: -1px;
  padding: 0 14px;
  border-bottom: 2px solid transparent;
  font-size: 0.875rem;
  font-weight: 500;
}
.filter-chips--tabs .filter-chips__item--active {
  border-bottom-color: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-surface));
  font-weight: 600;
}
.filter-chips__count {
  color: rgb(var(--v-theme-faint));
  font-size: 0.8125rem;
  font-weight: 400;
}
.filter-chips--chips .filter-chips__item--active .filter-chips__count {
  color: inherit;
}
.filter-chips__count--warn {
  color: rgb(var(--v-theme-warning));
}
</style>
