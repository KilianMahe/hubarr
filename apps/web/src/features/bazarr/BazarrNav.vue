<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Navigation de Bazarr (`bazarr/_nav.html.twig`) : recherchés, films, séries,
// historique. Sur mobile, les onglets de la route
// (`RouteTabs`, sous le titre) la remplacent (P5b.4). Onglets
// soulignés Cinéma (design/cinema/DESIGN.md §5).
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { useDisplay } from 'vuetify';
import { routeTabActive } from '../../app/navigation';
import { BAZARR_TABS } from './bazarr-nav';

const { t } = useI18n();
const route = useRoute();
const { smAndDown } = useDisplay();
const active = computed(
  () => BAZARR_TABS.find((tab) => routeTabActive(tab, route))?.to.name ?? null,
);
</script>

<template>
  <v-tabs
    v-if="!smAndDown"
    :model-value="active"
    slider-color="primary"
    show-arrows
    class="bazarr-nav"
    data-test="bazarr-nav"
  >
    <v-tab v-for="tab in BAZARR_TABS" :key="tab.to.name" :value="tab.to.name" :to="tab.to">{{
      t(tab.labelKey)
    }}</v-tab>
  </v-tabs>
</template>

<style scoped>
/* Onglets soulignés sans icône, sur un filet (comme `ArrNav`). */
.bazarr-nav {
  margin-bottom: 20px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
</style>
