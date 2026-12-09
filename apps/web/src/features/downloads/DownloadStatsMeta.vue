<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Ligne de méta de la carte de statistiques (`DownloadStatsCard`,
// `PC-Telechargements`) : 13 px `muted` (12 px sur mobile), éléments espacés
// de 22 px sans séparateur, valeurs en gras (`<strong>`) à la couleur du texte.
</script>

<template>
  <div class="download-stats-meta">
    <slot />
  </div>
</template>

<style scoped>
.download-stats-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 22px;
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
}
.download-stats-meta > :slotted(*) {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}
.download-stats-meta :slotted(strong) {
  color: rgb(var(--v-theme-on-surface));
  font-weight: 700;
}
@media (min-width: 960px) {
  .download-stats-meta {
    font-size: 0.8125rem;
  }
}
</style>
