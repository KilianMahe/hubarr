<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts" generic="T extends string | number">
// Filtres exclusifs (design/cinema/DESIGN.md §5), compteur facultatif en
// chiffres tabulaires collé au libellé (« Tous 16 »), icône ou point de
// couleur (repère d'un service, décoratif) devant le libellé. Deux formes :
// - puces (par défaut) : rangée défilante sans barre visible, puces de 40 px
//   en pilule (44 px de zone tactile sous 960 px), active en `pill` ;
// - onglets (`variant="tabs"`, statuts d'une bibliothèque sur grand écran) :
//   onglets soulignés communs (48 px, soulignement 3 px à l'accent).
// Chaque filtre est un vrai bouton `aria-pressed`. Choix multiple :
// `ToggleChips`.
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
      <span
        v-else-if="option.dot"
        class="filter-chips__dot"
        :style="{ background: option.dot }"
        aria-hidden="true"
      />
      <span>{{ option.label }}</span>
      <span
        v-if="option.count !== undefined && option.count !== null"
        class="filter-chips__count num"
        :class="{ 'filter-chips__count--warn': option.value === warnValue && option.count > 0 }"
        >{{ option.count }}</span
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
  position: relative;
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 6px;
  border: 0;
  background: transparent;
  color: rgb(var(--v-theme-muted));
  font: inherit;
  white-space: nowrap;
  cursor: pointer;
}
.filter-chips__item:focus-visible {
  outline: var(--hb-focus-ring);
  outline-offset: -2px;
}
/* Puces */
.filter-chips--chips .filter-chips__item {
  height: var(--hb-chip-height);
  /* Zone tactile de 44 px (marge de la rangée). */
  margin-block: 2px;
  padding: 0 16px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--hb-radius-pill);
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  font-size: 0.8125rem;
  font-weight: 600;
}
.filter-chips--chips .filter-chips__item::before {
  position: absolute;
  inset: -2px 0;
  content: '';
}
.filter-chips--chips .filter-chips__item--active {
  border-color: rgb(var(--v-theme-pill));
  background: rgb(var(--v-theme-pill));
  color: rgb(var(--v-theme-on-pill));
  font-weight: 700;
}
/* Onglets : même forme que les onglets soulignés (design-system.css). */
.filter-chips--tabs {
  gap: 4px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.filter-chips--tabs .filter-chips__item {
  min-height: var(--hb-tab-height);
  margin-bottom: -1px;
  padding: 0 16px;
  border-bottom: var(--hb-tab-underline) solid transparent;
  font-size: 0.875rem;
  font-weight: 600;
}
.filter-chips--tabs .filter-chips__item--active {
  border-bottom-color: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-surface));
  font-weight: 700;
}
.filter-chips__dot {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
.filter-chips__count {
  color: inherit;
  font-weight: inherit;
}
.filter-chips--tabs .filter-chips__count {
  color: rgb(var(--v-theme-muted));
}
.filter-chips__count--warn,
.filter-chips--tabs .filter-chips__count--warn {
  color: rgb(var(--v-theme-warning));
}
.filter-chips--chips .filter-chips__item--active .filter-chips__count {
  color: inherit;
}
</style>
