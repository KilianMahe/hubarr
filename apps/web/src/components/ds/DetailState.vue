<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// État d'un titre dans le bandeau d'une fiche (design/cinema/DESIGN.md §4,
// « Manquant · Surveillé ») : pilule de 26 px (24 px sur mobile), fond de la
// couleur de l'état à 20 %, texte de cette couleur en 12 px 700 ; icône, libellé
// puis la précision (suivi, qualité, taille). Le bandeau étant toujours sombre,
// les couleurs sont celles du thème sombre. `tip` : explication au survol.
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
  height: 26px;
  padding: 0 12px;
  overflow: hidden;
  border-radius: 13px;
  font-size: 0.75rem;
  font-weight: 700;
  white-space: nowrap;
}
.detail-state::before {
  content: '';
  position: absolute;
  inset: 0;
  background: currentColor;
  opacity: 0.2;
}
.detail-state > * {
  position: relative;
}
.detail-state__title {
  flex: none;
}
.detail-state__sub {
  overflow: hidden;
  text-overflow: ellipsis;
}
@media (max-width: 959px) {
  .detail-state {
    height: 24px;
    padding: 0 10px;
    border-radius: 12px;
  }
}
</style>
