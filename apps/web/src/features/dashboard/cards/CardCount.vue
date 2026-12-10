<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Compteur d'une case compacte (design/cinema/DESIGN.md §4) : nombre en
// Sora 40 et légende dessous, posés en bas de la carte. Sert aux widgets
// d'action en variante accent (Demandes, Files d'attente en S sur mobile),
// dont la flèche du titre (`DashCard`) mène à la page du service.
defineProps<{
  count: number;
  /** `data-test` du nombre. */
  countTest?: string | undefined;
}>();
</script>

<template>
  <p class="card-count">
    <span class="d-block hb-figure hb-figure--xl" :data-test="countTest">{{ count }}</span>
    <span class="card-count__caption"><slot /></span>
  </p>
</template>

<style scoped>
.card-count {
  margin: auto 0 0;
}
.card-count__caption {
  font-size: 13px;
}
</style>
