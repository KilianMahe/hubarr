<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// En-tête des pages BookOrbit de la famille Livres (#508), sur le modèle de
// `ChaptarrNav` et d'`ArrNav` : surtitre « Livres » et sélecteur Chaptarr /
// BookOrbit s'il y a les deux, titre « BookOrbit » et vignette ; sur mobile,
// titre « Livres » et sélecteur sous le titre. Méta : livres et taille des
// bibliothèques visibles par la clé, état en toutes lettres sur grand écran.
// Puis onglets (livres, lecture, auteurs, séries) soulignés sans icône sur
// grand écran, comme Chaptarr ; sur mobile, `RouteTabs` les affiche sous le
// titre (`meta.tabs`).
import { SERVICE_SETTINGS } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { useDisplay } from 'vuetify';
import { healthColor } from '../../app/drawer';
import { useFormat } from '../../app/format';
import { useServicesHealth } from '../../app/health';
import { shownBookServices } from '../../app/services';
import { useSessionStore } from '../../app/stores/session';
import PageHeader from '../../components/ds/PageHeader.vue';
import ServiceFamilySwitcher from '../../components/ServiceFamilySwitcher.vue';
import { useBookorbitLibraries } from './bookorbit-api';
import { BOOKORBIT_PAGES, BOOKORBIT_PARENT_OF } from './bookorbit-pages';

const { t } = useI18n();
const format = useFormat();
const { smAndDown } = useDisplay();

const route = useRoute();
const session = useSessionStore();
// Onglet actif : la page, ou l'onglet dont relève la fiche (livre, auteur, série).
const activeTab = computed(() => {
  const name = String(route.name);
  return BOOKORBIT_PAGES.some((page) => page.name === name)
    ? name
    : (BOOKORBIT_PARENT_OF[name] ?? null);
});
const switchable = computed(() => shownBookServices(session.services).length > 1);
const healthQuery = useServicesHealth();
const health = computed(() => healthColor(healthQuery.data.value, { service: 'bookorbit' }));
const libraries = useBookorbitLibraries();
const summary = computed(() => {
  const rows = libraries.data.value?.libraries;
  if (rows === undefined) return null;
  const books = rows.reduce((sum, row) => sum + row.books, 0);
  const size = rows.reduce((sum, row) => sum + row.sizeBytes, 0);
  return `${t('books.library.books_count', { count: books })} · ${format.bytes(size)}`;
});
</script>

<template>
  <div data-test="bookorbit-nav">
    <PageHeader
      :service="smAndDown ? undefined : 'bookorbit'"
      :title="smAndDown ? t('sidebar.nav.books') : SERVICE_SETTINGS.bookorbit.label"
    >
      <!-- Surtitre : famille, puis sélecteur Chaptarr / BookOrbit (grand écran). -->
      <template #breadcrumb>
        <span>{{ t('sidebar.nav.books') }}</span>
        <template v-if="switchable">
          <span class="text-neutral" aria-hidden="true">/</span>
          <ServiceFamilySwitcher family="books" current="bookorbit" />
        </template>
      </template>
      <template v-if="summary || health" #subtitle>
        <span v-if="summary" class="num" data-test="bookorbit-summary">{{ summary }}</span>
        <template v-if="health && !smAndDown">
          <span v-if="summary" aria-hidden="true">·</span>
          <span
            class="bookorbit-nav__health"
            :class="health === 'success' ? 'text-success' : 'text-error'"
            >{{
              health === 'success' ? t('topbar.health.status.ok') : t('topbar.health.status.down')
            }}</span
          >
        </template>
      </template>
      <template v-if="$slots.default" #default><slot /></template>
      <template v-if="smAndDown && switchable" #below>
        <ServiceFamilySwitcher family="books" current="bookorbit" />
      </template>
    </PageHeader>
    <!-- Onglets soulignés sans icône (comme `ChaptarrNav`, design/cinema/DESIGN.md §5). -->
    <v-tabs
      v-if="!smAndDown"
      :model-value="activeTab"
      slider-color="primary"
      show-arrows
      class="bookorbit-nav__tabs"
      data-test="bookorbit-tabs"
    >
      <v-tab
        v-for="page in BOOKORBIT_PAGES"
        :key="page.name"
        :value="page.name"
        :to="{ name: page.name }"
        :data-test="`bookorbit-tab-${page.name}`"
        >{{ t(page.labelKey) }}</v-tab
      >
    </v-tabs>
  </div>
</template>

<style scoped>
.bookorbit-nav__tabs {
  margin-bottom: 20px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.bookorbit-nav__health {
  font-weight: 700;
}
</style>
