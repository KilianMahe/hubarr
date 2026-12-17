<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts" generic="Section extends string">
// Onglets d'une page de service à plusieurs parties (Tracearr, Tautulli) sur
// grand écran (D143) ; sur mobile, les onglets de la route
// (`RouteTabs`, sous le titre) les remplacent.
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';

defineProps<{
  section: Section;
  sections: readonly Section[];
  routes: Record<Section, { name: string }>;
  /** Préfixe des clés i18n des libellés (`<prefix>.<section>`). */
  labelPrefix: string;
  /** Clé i18n d'un libellé, à la place du préfixe (« Mon Plex »). */
  labelKey?: (section: Section) => string;
}>();
const { t } = useI18n();
const { smAndDown } = useDisplay();
</script>

<template>
  <v-tabs
    v-if="!smAndDown"
    :model-value="section"
    color="service-text"
    density="compact"
    show-arrows
    class="mb-3"
  >
    <v-tab v-for="item in sections" :key="item" :value="item" :to="{ name: routes[item].name }">{{
      t(labelKey?.(item) ?? `${labelPrefix}.${item}`)
    }}</v-tab>
  </v-tabs>
</template>
