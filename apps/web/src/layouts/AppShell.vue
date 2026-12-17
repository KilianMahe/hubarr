<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Shell de l'application connectée (design/cinema/DESIGN.md §3) : il n'y a
// plus de barre du haut, chaque page porte son titre (`PageHeader`).
// Grand écran : barre latérale permanente. Mobile : dock flottant (Accueil,
// Films, Séries, Calendrier, Plus), hors du layout Vuetify : le contenu lui
// réserve sa place en bas (`--hb-dock-space`) ; bouton d'action flottant
// au-dessus, onglets des pages d'un service sous le titre de la page (ici, à
// défaut d'en-tête). Le dock s'efface pendant une sélection multiple (barre
// contextuelle en haut), sur une fiche (barre d'actions fixe) et quand une vue
// le masque (`useHideDock`).
// Pendant le rafraîchissement des données restaurées du cache persistant, un
// fin liseré en haut de l'écran signale la mise à jour.
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import { pageReadOnly, useServiceAccess } from '../app/access';
import { useDownloadWatchers } from '../app/download-watch';
import { dockHidden, libraryOfRoute, rememberInstance } from '../app/mobile-nav';
import { pageHeader } from '../app/page-header';
import { useRestoredRefreshing } from '../app/query-persist';
import { useRouteTabs } from '../app/route-tabs';
import { serviceOfRoute } from '../app/router/guards';
import { chrome, FAB_QUERY, type FabSpec } from '../app/service-chrome';
import ActionBar from '../components/ActionBar.vue';
import MobileNav from '../components/MobileNav.vue';
import NavDrawer from '../components/NavDrawer.vue';
import QuickAddDialog from '../components/QuickAddDialog.vue';
import QuickLookSheet from '../components/QuickLookSheet.vue';
import RouteTabs from '../components/RouteTabs.vue';
import SelectionTopBar from '../components/SelectionTopBar.vue';
import ServiceFab from '../components/ServiceFab.vue';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const { smAndDown } = useDisplay();
const refreshing = useRestoredRefreshing();

// Barre latérale : toujours ouverte (elle n'existe que sur grand écran).
const drawer = ref(true);
useDownloadWatchers();

// Films et Séries du dock rouvrent la dernière instance consultée.
watch(
  () => [libraryOfRoute(route), route.params.slug] as const,
  ([library, slug]) => {
    if (library !== null && typeof slug === 'string' && slug !== '')
      rememberInstance(library, slug);
  },
  { immediate: true },
);

// Lien d'évitement : place le focus sur le contenu (les barres sont sautées).
const main = ref<{ $el: HTMLElement } | null>(null);
function focusMain(): void {
  main.value?.$el.focus();
}
// Onglets d'un service : affichés par le shell seulement si la page n'a pas
// d'en-tête, et jamais sur une fiche (`:id`), qui a son retour et sa barre d'actions.
const tabs = useRouteTabs();
const shellTabs = computed(() =>
  smAndDown.value && pageHeader.owner === 0 && route.params.id === undefined ? tabs.value : [],
);
const selection = computed(() => (smAndDown.value ? chrome.selection.value : null));
// Droits sur le service de la page : en lecture seule, ni FAB (ajout, actions
// de la fiche) ni action d'écriture, sans autre indicateur.
const routeService = computed(() => serviceOfRoute(route));
const routeAccess = useServiceAccess(routeService, () =>
  typeof route.params.slug === 'string' ? route.params.slug : null,
);
// Audible : suivre est personnel, la lecture suffit pour agir (#459, #532).
const READ_ACTS = new Set(['audible']);
const readOnly = computed(
  () =>
    routeService.value !== null &&
    !READ_ACTS.has(routeService.value) &&
    routeAccess.canRead.value &&
    !routeAccess.canWrite.value,
);
watch(readOnly, (value) => (pageReadOnly.value = value), { immediate: true });
// Barre d'actions d'une fiche (mobile), absente en lecture seule : le dock revient.
const actionBar = computed(() =>
  smAndDown.value && !readOnly.value ? chrome.actionBar.value : null,
);
const dock = computed(
  () => smAndDown.value && !selection.value && !actionBar.value && !dockHidden.value,
);
// FAB : celui de la page (speed-dial des fiches…), sinon celui de la route,
// qui mène à la page d'index du service avec `?action=` (`useFabQueryAction`).
const fab = computed<FabSpec | null>(() => {
  if (!smAndDown.value || readOnly.value) return null;
  if (chrome.fab.value) return chrome.fab.value;
  const spec = [...route.matched].reverse().find((r) => r.meta.fab)?.meta.fab;
  if (!spec) return null;
  return {
    icon: spec.icon,
    label: t(spec.labelKey),
    testId: spec.testId,
    onClick: () => {
      const target = { name: spec.index, query: { [FAB_QUERY]: spec.action } };
      void (route.name === spec.index ? router.replace(target) : router.push(target));
    },
  };
});
</script>

<template>
  <!-- Lien d'évitement (P5.5) : premier arrêt du clavier, visible au focus. -->
  <a href="#main-content" class="skip-link" data-test="skip-link" @click.prevent="focusMain">{{
    t('common.labels.skip_to_content')
  }}</a>
  <div
    v-if="refreshing"
    class="restore-indicator"
    role="status"
    :aria-label="t('common.labels.refreshing_cache')"
    :title="t('common.labels.refreshing_cache')"
    data-test="cache-refreshing"
  >
    <v-progress-linear indeterminate color="primary" height="2" />
  </div>
  <NavDrawer v-if="!smAndDown" v-model="drawer" permanent />
  <SelectionTopBar v-if="selection" :selection="selection" />
  <v-main
    id="main-content"
    ref="main"
    tabindex="-1"
    class="main-content"
    :class="{ 'main-content--dock': dock || actionBar !== null }"
  >
    <RouteTabs v-if="shellTabs.length > 0" :items="shellTabs" class="shell-tabs" />
    <router-view />
  </v-main>
  <template v-if="smAndDown && !selection">
    <!-- Fiche : barre d'actions fixe à la place du dock et du FAB. -->
    <ActionBar v-if="actionBar" :bar="actionBar" />
    <template v-else>
      <MobileNav v-if="dock" />
      <ServiceFab v-if="fab" :fab="fab" :above-nav="dock" />
    </template>
  </template>
  <QuickLookSheet />
  <QuickAddDialog />
</template>

<style scoped>
.skip-link {
  position: fixed;
  top: 8px;
  left: 8px;
  z-index: 2000;
  padding: 8px 16px;
  border-radius: 8px;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-primary));
  transform: translateY(-200%);
  transition: transform 0.15s;
}
.skip-link:focus {
  transform: translateY(0);
}
.restore-indicator {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 2001;
  pointer-events: none;
}
.main-content:focus {
  outline: none;
}
/* Espace du dock, ou de la barre d'actions flottante d'une fiche, sous la fin
   de la page (tous deux flottent hors du layout). */
.main-content--dock {
  padding-bottom: calc(var(--v-layout-bottom, 0px) + var(--hb-dock-space));
}
.shell-tabs {
  margin: 0;
  padding-top: 8px;
}
</style>
