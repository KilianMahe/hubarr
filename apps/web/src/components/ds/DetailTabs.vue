<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts" generic="T extends string">
// Onglets d'une fiche, sous le bandeau : onglets soulignés communs
// (design/cinema/DESIGN.md §5, `design-system.css`), défilants sur mobile,
// `data-test="detail-tab-<valeur>"`. Sans flèches sur mobile : la rangée défile au doigt.
import { useDisplay } from 'vuetify';
defineProps<{ tabs: { value: T; label: string }[] }>();
const { mdAndUp } = useDisplay();
const model = defineModel<T>({ required: true });
</script>

<template>
  <v-tabs v-model="model" :show-arrows="mdAndUp" class="detail-tabs" data-test="detail-tabs">
    <v-tab
      v-for="tab in tabs"
      :key="tab.value"
      :value="tab.value"
      :data-test="`detail-tab-${tab.value}`"
      >{{ tab.label }}</v-tab
    >
  </v-tabs>
</template>
