<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Tuiles « le plus vu » des statistiques (Tautulli, Plex) : libellé discret,
// titre (film, série, utilisateur…) et détail en chiffres tabulaires (« 12 lectures »).
// Quatre sur une rangée sur grand écran, deux colonnes en dessous.
defineProps<{
  tiles: { key: string; label: string; value: string | null; detail: string | null | undefined }[];
}>();
</script>

<template>
  <div class="top-tiles">
    <div v-for="tile in tiles" :key="tile.key" class="top-tile" :data-tile="tile.key">
      <div class="top-tile__label">{{ tile.label }}</div>
      <div class="top-tile__value text-truncate" :title="tile.value ?? ''">
        {{ tile.value ?? '—' }}
      </div>
      <div v-if="tile.detail" class="top-tile__detail num text-truncate">
        {{ tile.detail }}
      </div>
    </div>
  </div>
</template>

<style scoped>
.top-tiles {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
.top-tile {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding: 16px 18px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 14px;
  background: rgb(var(--v-theme-surface));
}
.top-tile__label {
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
}
.top-tile__value {
  font-size: 1.0625rem;
  font-weight: 600;
}
.top-tile__detail {
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
}
@media (max-width: 1279px) {
  .top-tiles {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 959px) {
  .top-tile {
    padding: 12px 14px;
  }
  .top-tile__value {
    font-size: 0.9375rem;
  }
}
</style>
