<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// En-tête d'une sous-page de service (historique, liste de blocage,
// manquants, onglets de Prowlarr ; design/cinema/DESIGN.md §4 bis, modèle
// Indexeurs) : titre de section en Sora et compteur en pilule neutre à
// gauche, actions à droite ; actions empilées sous le titre sur mobile
// (`.hb-toolbar`).
defineProps<{
  title: string;
  count?: number | null | undefined;
  /** Attribut `data-test` du titre. */
  titleTest?: string | undefined;
}>();
</script>

<template>
  <div class="hb-toolbar sub-page-head" data-test="sub-page-head">
    <div class="sub-page-head__title">
      <h2 class="hb-section-title" :data-test="titleTest">{{ title }}</h2>
      <span v-if="count !== undefined && count !== null" class="hb-count num">{{ count }}</span>
    </div>
    <div v-if="$slots.default" class="hb-toolbar__controls sub-page-head__actions">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.sub-page-head__title {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  min-height: 40px;
}
@media (max-width: 959px) {
  /* Actions courtes (boutons) : alignées sur une rangée qui passe à la ligne. */
  .sub-page-head__actions {
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
  }
}
</style>
