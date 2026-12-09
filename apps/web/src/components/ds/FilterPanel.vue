<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Panneau de filtres de gauche des pages du pipeline sur grand écran
// (design/cinema/DESIGN.md §4 Téléchargements, `PC-Telechargements`) : carte
// au rayon 24, collée en haut au défilement, qui empile des groupes
// (`FilterPanelGroup` : micro-libellé puis entrées de 44 px).
defineProps<{ label?: string | undefined }>();
</script>

<template>
  <aside class="filter-panel" :aria-label="label">
    <slot />
  </aside>
</template>

<style scoped>
.filter-panel {
  position: sticky;
  top: var(--hb-page-margin);
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--hb-radius-card);
  background: rgb(var(--v-theme-surface));
}
</style>
