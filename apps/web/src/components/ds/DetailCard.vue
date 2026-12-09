<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte d'une fiche en page (synopsis, fichier, saisons, historique… ;
// design/cinema/DESIGN.md §4, `PC-Fiche-Film`) : carte au rayon 24, titre en
// Sora 17 (16 sur mobile) à icône facultative, actions à droite, contenu.
defineProps<{ title: string; icon?: string; titleColor?: string }>();
</script>

<template>
  <v-card variant="flat" border class="detail-card">
    <div class="detail-card__head">
      <h2 class="detail-card__title" :class="titleColor ? `text-${titleColor}` : undefined">
        <v-icon v-if="icon" :icon="icon" size="20" />
        {{ title }}
      </h2>
      <div v-if="$slots.actions" class="detail-card__actions"><slot name="actions" /></div>
    </div>
    <slot />
  </v-card>
</template>

<style scoped>
.detail-card {
  padding: var(--hb-card-padding);
}
.detail-card__head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.detail-card__title {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-family: var(--hb-font-heading);
  font-size: 17px;
  font-weight: 700;
}
.detail-card__actions {
  display: flex;
  align-items: center;
  gap: 4px;
}
@media (max-width: 959px) {
  .detail-card__title {
    font-size: 16px;
  }
}
</style>
