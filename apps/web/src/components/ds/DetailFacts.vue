<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Chiffres clés d'une fiche (notes, qualité, taille…) en ligne, valeurs en
// chiffres tabulaires (« IMDb 8,1 · TMDB 70 % ») ; les valeurs absentes sont omises
// par l'appelant.
defineProps<{ facts: { key: string; label: string; value: string }[] }>();
</script>

<template>
  <dl v-if="facts.length > 0" class="detail-facts" data-test="detail-facts">
    <div v-for="fact in facts" :key="fact.key" class="detail-facts__item">
      <dt>{{ fact.label }}</dt>
      <dd class="num" :title="fact.value">{{ fact.value }}</dd>
    </div>
  </dl>
</template>

<style scoped>
.detail-facts {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin: 0;
  font-size: 0.8125rem;
}
.detail-facts__item {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
}
.detail-facts__item dt {
  color: rgb(var(--v-theme-muted));
}
.detail-facts__item dd {
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
