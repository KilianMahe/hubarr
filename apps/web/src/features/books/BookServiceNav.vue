<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// En-tête des pages d'une bibliothèque de lecture de la famille Livres
// (BookOrbit, #508 ; Audiobookshelf, #618), sur le modèle de `ChaptarrNav` et
// d'`ArrNav` : surtitre « Livres » et sélecteur des services de livres s'il y
// en a plusieurs, titre (nom du service) et vignette ; sur mobile, titre
// « Livres » et sélecteur sous le titre. Méta (`summary`) et état en toutes
// lettres sur grand écran. Puis onglets soulignés sans icône sur grand écran,
// comme Chaptarr ; sur mobile, `RouteTabs` les affiche sous le titre
// (`meta.tabs`).
import { SERVICE_SETTINGS } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { useDisplay } from 'vuetify';
import { healthColor } from '../../app/drawer';
import { useServicesHealth } from '../../app/health';
import type { ArrPage } from '../../app/navigation';
import { shownBookServices, type BookService } from '../../app/services';
import { useSessionStore } from '../../app/stores/session';
import PageHeader from '../../components/ds/PageHeader.vue';
import ServiceFamilySwitcher from '../../components/ServiceFamilySwitcher.vue';

const props = defineProps<{
  service: Extract<BookService, 'bookorbit' | 'audiobookshelf'>;
  pages: readonly ArrPage[];
  /** Onglet dont relève chaque fiche (livre, auteur, série). */
  parentOf: Readonly<Record<string, string>>;
  /** Méta sous le titre (livres et taille ou durée des bibliothèques). */
  summary: string | null;
}>();

const { t } = useI18n();
const { smAndDown } = useDisplay();
const route = useRoute();
const session = useSessionStore();

// Onglet actif : la page, ou l'onglet dont relève la fiche (livre, auteur, série).
const activeTab = computed(() => {
  const name = String(route.name);
  return props.pages.some((page) => page.name === name) ? name : (props.parentOf[name] ?? null);
});
const switchable = computed(() => shownBookServices(session.services).length > 1);
const healthQuery = useServicesHealth();
const health = computed(() => healthColor(healthQuery.data.value, { service: props.service }));
</script>

<template>
  <div :data-test="`${service}-nav`">
    <PageHeader
      :service="smAndDown ? undefined : service"
      :title="smAndDown ? t('sidebar.nav.books') : SERVICE_SETTINGS[service].label"
    >
      <!-- Surtitre : famille, puis sélecteur des services de livres (grand écran). -->
      <template #breadcrumb>
        <span>{{ t('sidebar.nav.books') }}</span>
        <template v-if="switchable">
          <span class="text-neutral" aria-hidden="true">/</span>
          <ServiceFamilySwitcher family="books" :current="service" />
        </template>
      </template>
      <template v-if="summary || health" #subtitle>
        <span v-if="summary" class="num" :data-test="`${service}-summary`">{{ summary }}</span>
        <template v-if="health && !smAndDown">
          <span v-if="summary" aria-hidden="true">·</span>
          <span
            class="book-service-nav__health"
            :class="health === 'success' ? 'text-success' : 'text-error'"
            >{{
              health === 'success' ? t('topbar.health.status.ok') : t('topbar.health.status.down')
            }}</span
          >
        </template>
      </template>
      <template v-if="$slots.default" #default><slot /></template>
      <template v-if="smAndDown && switchable" #below>
        <ServiceFamilySwitcher family="books" :current="service" />
      </template>
    </PageHeader>
    <!-- Onglets soulignés sans icône (comme `ChaptarrNav`, design/cinema/DESIGN.md §5). -->
    <v-tabs
      v-if="!smAndDown"
      :model-value="activeTab"
      slider-color="primary"
      show-arrows
      class="book-service-nav__tabs"
      :data-test="`${service}-tabs`"
    >
      <v-tab
        v-for="page in pages"
        :key="page.name"
        :value="page.name"
        :to="{ name: page.name }"
        :data-test="`${service}-tab-${page.name}`"
        >{{ t(page.labelKey) }}</v-tab
      >
    </v-tabs>
  </div>
</template>

<style scoped>
.book-service-nav__tabs {
  margin-bottom: 20px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.book-service-nav__health {
  font-weight: 700;
}
</style>
