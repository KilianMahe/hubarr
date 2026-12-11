<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// En-tête de service et navigation de Prowlarr (`_prowlarr_nav.html.twig`) : onglets (indexeurs,
// recherche, historique, applications). Les pages « Paramètres » et « Système »
// s'ouvrent depuis les paramètres de Hubarr (P5c.4, D140) et affichent un lien
// de retour et les onglets des paramètres du service (P5d.3).
// Cinéma (design/cinema/DESIGN.md §4 Indexeurs, `PC-Indexeurs`) : onglets
// soulignés sans icônes sur PC, sur un filet `line` ; sur mobile, les onglets
// segmentés de l'en-tête (`RouteTabs`) les remplacent.
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { useDisplay } from 'vuetify';
import { useServiceAccess } from '../../app/access';
import { PROWLARR_PAGES } from './prowlarr-pages';
import ServiceSettingsNav from '../../components/ServiceSettingsNav.vue';
import { SERVICE_SETTINGS } from '@hubarr/shared';
import PageHeader from '../../components/ds/PageHeader.vue';

const { t } = useI18n();
const route = useRoute();
const { smAndDown } = useDisplay();
const { canWrite } = useServiceAccess('prowlarr');
// Onglets accessibles au compte : sans droit d'écriture, pas de recherche (#417).
const pages = computed(() =>
  PROWLARR_PAGES.filter((page) => page.requiresWrite !== true || canWrite.value),
);
const active = computed(() =>
  pages.value.some((page) => page.name === route.name) ? route.name : null,
);
const settingsPage = computed(() => route.meta.serviceSettings === true);
// Pages de l'utilisateur (indexeurs, historique) : « Indexeurs » (refonte §4) ;
// pages d'administration : le nom du service.
const title = computed(() =>
  settingsPage.value ? SERVICE_SETTINGS.prowlarr.label : t('sidebar.nav.indexers'),
);
</script>

<template>
  <PageHeader :service="settingsPage ? 'prowlarr' : undefined" :title="title">
    <template v-if="$slots.subtitle" #subtitle><slot name="subtitle" /></template>
    <template v-if="$slots.actions" #default><slot name="actions" /></template>
  </PageHeader>
  <ServiceSettingsNav v-if="settingsPage" />
  <div v-else-if="!smAndDown" class="prowlarr-nav" data-test="prowlarr-nav">
    <v-tabs :model-value="active" slider-color="primary" show-arrows class="prowlarr-nav__tabs">
      <v-tab v-for="page in pages" :key="page.name" :value="page.name" :to="{ name: page.name }">{{
        t(page.labelKey)
      }}</v-tab>
    </v-tabs>
  </div>
</template>

<style scoped>
.prowlarr-nav {
  margin-bottom: 20px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.prowlarr-nav__tabs {
  min-width: 0;
}
</style>
