<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts" generic="T extends string">
// Onglets d'une fiche (design/refonte/DESIGN.md §4, plan des écarts C1),
// sous le bandeau : défilants sur mobile, `data-test="detail-tab-<valeur>"`.
defineProps<{ tabs: { value: T; label: string }[] }>();
const model = defineModel<T>({ required: true });
</script>

<template>
  <v-tabs
    v-model="model"
    show-arrows
    density="comfortable"
    class="detail-tabs"
    data-test="detail-tabs"
  >
    <v-tab
      v-for="tab in tabs"
      :key="tab.value"
      :value="tab.value"
      :data-test="`detail-tab-${tab.value}`"
      >{{ tab.label }}</v-tab
    >
  </v-tabs>
</template>

<style scoped>
.detail-tabs :deep(.v-tab) {
  text-transform: none;
  letter-spacing: 0;
  font-weight: 500;
}
</style>
