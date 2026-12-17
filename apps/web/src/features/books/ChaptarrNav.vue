<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// En-tête et navigation des pages de Chaptarr (page Livres, lot 36, instance
// unique) : en-tête de service (surtitre « Livres » et sélecteur Chaptarr /
// BookOrbit s'il est affiché aussi, #508, titre « Chaptarr » ; sur mobile,
// titre « Livres » et sélecteur sous le titre, comme `ArrNav`), sous-titre de la page,
// version et dossiers racine sur grand écran, point d'état), actions de la
// page, puis onglets (livres, auteurs, séries, sorties, file d'attente) sur
// grand écran ; sur mobile, `RouteTabs` les affiche sous le titre (`meta.tabs`). Administration (lot 36b) :
// engrenage des paramètres de Chaptarr pour les admins (lot 23) ; sur ces
// pages (`serviceSettings`), retour et onglets des paramètres à la place.
// Cinéma : méta et état en toutes lettres, onglets soulignés sans icône,
// comme `ArrNav` (design/cinema/DESIGN.md §4 bis).
import { SERVICE_SETTINGS, formatBytes, libraryInfoSchema } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { useDisplay } from 'vuetify';
import { api } from '../../app/api/client';
import { healthColor } from '../../app/drawer';
import { useServicesHealth } from '../../app/health';
import { serviceSettingsEntry } from '../../app/service-admin';
import { shownBookServices } from '../../app/services';
import { useSessionStore } from '../../app/stores/session';
import ServiceSettingsNav from '../../components/ServiceSettingsNav.vue';
import { msSettings } from '../../components/symbols';
import PageHeader from '../../components/ds/PageHeader.vue';
import ServiceFamilySwitcher from '../../components/ServiceFamilySwitcher.vue';
import { CHAPTARR_PAGES } from './chaptarr-pages';

defineProps<{
  /** Complément du sous-titre (total de la bibliothèque…). */
  subtitle?: string | null | undefined;
}>();
const { t, locale } = useI18n();
const route = useRoute();
const { smAndDown } = useDisplay();

const healthQuery = useServicesHealth();
const health = computed(() => healthColor(healthQuery.data.value, { service: 'chaptarr' }));
// Version et dossiers racine (comme les bibliothèques *arr), grand écran.
const info = useQuery({
  queryKey: ['library-info', 'chaptarr'],
  queryFn: ({ signal }) => api.get('/api/livres/info', libraryInfoSchema, signal),
  enabled: computed(() => !smAndDown.value),
  staleTime: 10 * 60_000,
  retry: false,
});
const infoParts = computed(() => {
  const data = info.data.value;
  if (!data) return [];
  const [first, ...others] = data.rootFolders;
  return [
    data.version ? `v${data.version}` : null,
    first ? (others.length > 0 ? `${first.path} +${others.length}` : first.path) : null,
    first?.freeSpace != null
      ? t('media.library.free_space', { size: formatBytes(first.freeSpace, locale.value) })
      : null,
  ].filter((part): part is string => part !== null);
});
const session = useSessionStore();
// Chaptarr et BookOrbit affichés tous deux : sélecteur de la famille Livres (#508).
const switchable = computed(() => shownBookServices(session.services).length > 1);
const settingsPage = computed(() => route.meta.serviceSettings === true);
// Engrenage de l'en-tête : paramètres de Chaptarr, admins seulement ; leur
// bouton retour ramène ici (`admin-return.ts`).
const settingsEntry = computed(() =>
  session.isAdmin && !settingsPage.value ? serviceSettingsEntry('chaptarr') : null,
);
const settingsLabel = computed(() =>
  t('admin.service_admin.open_instance', { name: SERVICE_SETTINGS.chaptarr.label }),
);
const activeTab = computed(() =>
  CHAPTARR_PAGES.some((page) => page.name === route.name) ? route.name : null,
);
</script>

<template>
  <div data-test="chaptarr-nav">
    <PageHeader
      :service="smAndDown ? undefined : 'chaptarr'"
      :title="smAndDown ? t('sidebar.nav.books') : SERVICE_SETTINGS.chaptarr.label"
    >
      <!-- Surtitre : famille, puis sélecteur Chaptarr / BookOrbit (grand écran). -->
      <template #breadcrumb>
        <span>{{ t('sidebar.nav.books') }}</span>
        <template v-if="switchable">
          <span class="text-neutral" aria-hidden="true">/</span>
          <ServiceFamilySwitcher family="books" current="chaptarr" />
        </template>
      </template>
      <template v-if="subtitle || health || infoParts.length > 0" #subtitle>
        <span v-if="subtitle" class="num">{{ subtitle }}</span>
        <template v-if="infoParts.length > 0 && !smAndDown">
          <span v-if="subtitle" aria-hidden="true">·</span>
          <span
            class="num"
            :title="info.data.value?.rootFolders.map((folder) => folder.path).join('\n')"
            data-test="arr-library-info"
            >{{ infoParts.join(' · ') }}</span
          >
        </template>
        <template v-if="health && !smAndDown">
          <span aria-hidden="true">·</span>
          <span
            class="chaptarr-nav__health"
            :class="health === 'success' ? 'text-success' : 'text-error'"
            >{{
              health === 'success' ? t('topbar.health.status.ok') : t('topbar.health.status.down')
            }}</span
          >
        </template>
      </template>
      <template v-if="$slots.default || settingsEntry" #default>
        <slot />
        <v-tooltip v-if="settingsEntry" :text="settingsLabel" location="bottom">
          <template #activator="{ props: tooltip }">
            <v-btn
              v-bind="tooltip"
              :to="settingsEntry"
              :icon="msSettings"
              variant="outlined"
              :aria-label="settingsLabel"
              data-test="arr-settings"
            />
          </template>
        </v-tooltip>
      </template>
      <template v-if="smAndDown && switchable" #below>
        <ServiceFamilySwitcher family="books" current="chaptarr" />
      </template>
    </PageHeader>
    <ServiceSettingsNav v-if="settingsPage" />
    <!-- Onglets soulignés sans icône (comme `ArrNav`, design/cinema/DESIGN.md §5). -->
    <v-tabs
      v-else-if="!smAndDown"
      :model-value="activeTab"
      slider-color="primary"
      show-arrows
      class="chaptarr-nav__tabs"
    >
      <v-tab
        v-for="page in CHAPTARR_PAGES"
        :key="page.name"
        :value="page.name"
        :to="{ name: page.name }"
        >{{ t(page.labelKey) }}</v-tab
      >
    </v-tabs>
  </div>
</template>

<style scoped>
.chaptarr-nav__health {
  font-weight: 700;
}
.chaptarr-nav__tabs {
  margin-bottom: 20px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
</style>
