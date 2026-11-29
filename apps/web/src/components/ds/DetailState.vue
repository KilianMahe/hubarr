<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// État d'un titre dans le bandeau d'une fiche (design/refonte/DESIGN.md §4,
// « Manquant · surveillé ») : pastille teintée de la couleur de l'état,
// icône, libellé, puis la précision (suivi, qualité, taille) atténuée.
// `tip` : explication complète au survol.
defineProps<{ color: string; icon: string; title: string; subtitle?: string; tip?: string }>();
</script>

<template>
  <span class="detail-state" :class="`text-${color}`" :title="tip">
    <v-icon :icon="icon" size="14" />
    <span class="detail-state__title">{{ title }}</span>
    <span v-if="subtitle" class="detail-state__sub">· {{ subtitle }}</span>
    <slot />
  </span>
</template>

<style scoped>
.detail-state {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  min-height: 26px;
  padding: 3px 10px;
  overflow: hidden;
  border-radius: 7px;
  font-size: 0.75rem;
  font-weight: 500;
}
.detail-state::before {
  content: '';
  position: absolute;
  inset: 0;
  background: currentColor;
  opacity: 0.14;
}
.detail-state > * {
  position: relative;
}
.detail-state__sub {
  overflow: hidden;
  color: rgb(var(--v-theme-subtle));
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
