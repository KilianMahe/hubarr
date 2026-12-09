<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts" generic="T extends string">
// Groupe du panneau de filtres (`FilterPanel`, `PC-Telechargements`) :
// micro-libellé (« État », « Catégorie »), puis une entrée de 44 px au rayon
// 14 par filtre (icône, libellé, compteur 13 px 700 en chiffres tabulaires,
// « — » s'il est inconnu) ; l'entrée active est en `surfaceActive` / `info`.
// Point de couleur d'un service à la place de l'icône (`dot`). Filtre
// exclusif : chaque entrée est un vrai bouton `aria-pressed`.
import { useI18n } from 'vue-i18n';
import ServiceDot from './ServiceDot.vue';
import type { FilterChipOption } from './types';

const model = defineModel<T>({ required: true });
withDefaults(
  defineProps<{
    label: string;
    options: FilterChipOption<T>[];
    testPrefix?: string | undefined;
    /** Affiche « — » quand le compteur d'une entrée est inconnu (`null`). */
    showUnknownCount?: boolean;
  }>(),
  { testPrefix: undefined, showUnknownCount: false },
);
const { n } = useI18n();
</script>

<template>
  <div class="filter-panel-group" role="group" :aria-label="label">
    <div class="filter-panel-group__label micro-label text-muted">{{ label }}</div>
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      class="filter-panel-group__item"
      :class="{ 'filter-panel-group__item--active': option.value === model }"
      :aria-pressed="option.value === model"
      :data-test="testPrefix ? `${testPrefix}-${option.value}` : undefined"
      @click="model = option.value"
    >
      <ServiceDot v-if="option.dot" :color="option.dot" class="filter-panel-group__dot" />
      <v-icon v-else-if="option.icon" :icon="option.icon" size="18" />
      <span class="filter-panel-group__text text-truncate">{{ option.label }}</span>
      <span
        v-if="option.count !== undefined && (option.count !== null || showUnknownCount)"
        class="filter-panel-group__count num"
        >{{ option.count === null ? '—' : n(option.count) }}</span
      >
    </button>
  </div>
</template>

<style scoped>
.filter-panel-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.filter-panel-group__label {
  padding: 4px 12px 6px;
}
.filter-panel-group__item {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  padding: 0 12px;
  border: 0;
  border-radius: 14px;
  background: none;
  color: rgb(var(--v-theme-on-surface));
  font: inherit;
  font-size: 0.875rem;
  font-weight: 600;
  text-align: start;
  cursor: pointer;
}
.filter-panel-group__item:hover {
  background: rgba(var(--v-theme-on-surface), 0.05);
}
.filter-panel-group__item:focus-visible {
  outline: var(--hb-focus-ring);
  outline-offset: calc(-1 * var(--hb-focus-offset));
}
.filter-panel-group__item--active,
.filter-panel-group__item--active:hover {
  background: rgb(var(--v-theme-surface-active));
  color: rgb(var(--v-theme-info));
}
.filter-panel-group__dot {
  margin-inline: 5px;
}
.filter-panel-group__text {
  flex: 1 1 auto;
  min-width: 0;
}
.filter-panel-group__count {
  flex: none;
  font-size: 0.8125rem;
  font-weight: 700;
}
</style>
