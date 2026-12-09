<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Tuile de statistique (design/cinema/DESIGN.md §5) : libellé discret,
// valeur en chiffres tabulaires (DM Sans 800), ligne de détail facultative (`detail` ou slot).
// `color` (couleur du thème) pose un point d'état devant le libellé et teinte
// la ligne de détail : la valeur reste neutre. Cliquable (filtre) avec
// `clickable` ; `active` la met en avant (`aria-pressed`).
defineProps<{
  value: string | number;
  label: string;
  /** Libellé sur deux lignes au plus au lieu d'être tronqué (tuiles étroites). */
  wrap?: boolean;
  unit?: string | undefined;
  detail?: string | undefined;
  color?: string | undefined;
  icon?: string | undefined;
  active?: boolean;
  clickable?: boolean;
  dense?: boolean;
  /** Contenu centré dans la tuile (tuiles étirées des widgets de l'accueil). */
  centered?: boolean;
}>();
defineEmits<{ click: [] }>();
</script>

<template>
  <component
    :is="clickable ? 'button' : 'div'"
    :type="clickable ? 'button' : undefined"
    class="stat-tile"
    :class="{
      'stat-tile--active': active,
      'stat-tile--clickable': clickable,
      'stat-tile--dense': dense,
      'stat-tile--centered': centered,
    }"
    :style="color ? { '--stat-color': `rgb(var(--v-theme-${color}))` } : undefined"
    :aria-pressed="clickable ? active : undefined"
    data-test="stat-tile"
    @click="clickable && $emit('click')"
  >
    <span class="stat-tile__label text-muted">
      <span v-if="color" class="stat-tile__dot" aria-hidden="true" />
      <v-icon v-if="icon" :icon="icon" size="16" />
      <span :class="wrap ? 'stat-tile__text--wrap' : 'text-truncate'">{{ label }}</span>
    </span>
    <span class="stat-tile__value num">
      {{ value }}<small v-if="unit" class="stat-tile__unit text-muted">{{ unit }}</small>
    </span>
    <span
      v-if="detail || $slots.detail"
      class="stat-tile__detail"
      :class="{ 'text-muted': !color }"
      data-test="stat-tile-detail"
    >
      <slot name="detail">{{ detail }}</slot>
    </span>
  </component>
</template>

<style scoped>
.stat-tile {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  min-width: 0;
  padding: 16px 18px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--hb-radius-card);
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  font: inherit;
  text-align: left;
}
.stat-tile--centered {
  align-items: center;
  justify-content: center;
  text-align: center;
}
.stat-tile--dense {
  gap: 4px;
  min-height: 70px;
  padding: 10px 12px;
  border-radius: var(--hb-radius-tile);
}
.stat-tile--clickable {
  cursor: pointer;
}
.stat-tile--clickable:hover {
  background: rgb(var(--v-theme-surface-alt));
}
.stat-tile--clickable:focus-visible {
  outline: var(--hb-focus-ring);
  outline-offset: var(--hb-focus-offset);
}
.stat-tile--active,
.stat-tile--active:hover {
  border-color: rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-surface-active));
}
.stat-tile__label {
  display: flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  font-size: 0.75rem;
  line-height: 1.3;
}
.stat-tile__text--wrap {
  display: -webkit-box;
  min-height: 2.6em;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}
.stat-tile__dot {
  flex: none;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--stat-color);
}
.stat-tile__value {
  display: inline-flex;
  align-items: baseline;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 1.625rem;
  font-weight: 800;
  line-height: 1.15;
  white-space: nowrap;
}
.stat-tile--dense .stat-tile__label {
  font-size: 11px;
  font-weight: 600;
}
.stat-tile--dense .stat-tile__value {
  font-size: 1.375rem;
}
.stat-tile__unit {
  margin-left: 4px;
  font-size: 0.8125rem;
  font-weight: 400;
}
.stat-tile__detail {
  max-width: 100%;
  font-size: 0.75rem;
  color: var(--stat-color, inherit);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
