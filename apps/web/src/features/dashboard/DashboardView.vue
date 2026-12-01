<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Tableau de bord, l'accueil (`dashboard/index.html.twig`, routes n° 31 à 42 ;
// refonte §4) : bandeau fixe en tête (date, salutation, disposition, mise en
// avant et compteurs, `HomeHero`), puis les widgets de la disposition du compte (lot 9 : indicateurs, « À traiter », cartes). Chaque
// widget se charge seul et se masque sans son service ; un widget en panne
// n'affecte pas les autres.
//
// Mode édition (chaque compte, sa propre disposition) : déplacer et
// redimensionner les widgets (`HomeGrid`), en ajouter depuis le catalogue, en
// retirer, revenir à la disposition par défaut ; enregistrer ou annuler. Sur
// mobile, une colonne : ordre et présence seulement.
import type { HomeLayoutItem, HomeWidgetId } from '@hubarr/shared';
import { msAdd, msDashboardCustomize, msRestartAlt } from '../../components/symbols';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import GlobalSearch from '../../components/GlobalSearch.vue';
import NotificationCenter from '../../components/NotificationCenter.vue';
import { useNotifyStore } from '../../app/stores/notify';
import { useSessionStore } from '../../app/stores/session';
import WatchlistRow from './cards/WatchlistRow.vue';
import { dashboardApi } from './dashboard-api';
import HomeHero from './HomeHero.vue';
import HomeGrid from './HomeGrid.vue';
import HomeWidgetCatalog from './HomeWidgetCatalog.vue';
import { HOME_MEDIUM_MIN_SPAN, addWidget, catalog, mergeShown, sameLayout } from './home-grid';
import { HOME_WIDGET_DEFS } from './home-widgets';

const { t } = useI18n();
const session = useSessionStore();
const { smAndDown, lgAndUp } = useDisplay();
const notify = useNotifyStore();
const client = useQueryClient();

const page = useQuery({
  queryKey: ['dashboard', 'page'],
  queryFn: ({ signal }) => dashboardApi.page(signal),
  retry: false,
});

/** Widget utilisable par le compte (service lisible) ; il se masque aussi seul. */
function available(id: HomeWidgetId): boolean {
  const configured = page.data.value?.configured;
  return (
    configured !== undefined &&
    HOME_WIDGET_DEFS[id].available(configured, { admin: session.isAdmin })
  );
}

// Grille : une colonne sur mobile, 12 au-delà (au moins une demi-largeur
// par widget sur écran moyen).
const columns = computed(() => (smAndDown.value ? 1 : 12));
const minSpan = computed(() => (lgAndUp.value ? 1 : HOME_MEDIUM_MIN_SPAN));

// ── Mode édition ────────────────────────────────────────────────────────────
const editing = ref(false);
/** Disposition complète en cours de modification (widgets masqués compris). */
const draft = ref<HomeLayoutItem[]>([]);
const saved = computed(() => page.data.value?.home.layout.widgets ?? []);
const fallback = computed(() => page.data.value?.home.default.widgets ?? []);
const widgets = computed(() =>
  (editing.value ? draft.value : saved.value).filter((item) => available(item.id)),
);
function setWidgets(next: HomeLayoutItem[]): void {
  draft.value = mergeShown(draft.value, available, next);
}
const addable = computed(() => catalog(draft.value, available));

function startEdit(): void {
  draft.value = saved.value.map((item) => ({ ...item }));
  editing.value = true;
}
/** Fenêtre « Ajouter des widgets ». */
const catalogOpen = ref(false);
function add(ids: HomeWidgetId[]): void {
  draft.value = ids.reduce((list, id) => addWidget(list, id), draft.value);
}
function reset(): void {
  draft.value = fallback.value.map((item) => ({ ...item }));
}

const save = useMutation({
  // Revenir exactement à la disposition par défaut efface la disposition
  // propre du compte : il suivra ensuite celle de l'admin.
  mutationFn: () =>
    sameLayout(draft.value, fallback.value)
      ? dashboardApi.resetLayout()
      : dashboardApi.saveLayout({ version: 1, widgets: draft.value }),
  onSuccess: async () => {
    await client.invalidateQueries({ queryKey: ['dashboard', 'page'] });
    editing.value = false;
    notify.success('dashboard.layout.saved');
  },
  onError: () => {
    notify.error('error.generic.message');
  },
});

// Barre d'outils du mode édition : flèches gauche/droite entre ses boutons
// (motif « toolbar » de WAI-ARIA).
function onToolbarKey(event: KeyboardEvent): void {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  const bar = event.currentTarget as HTMLElement;
  const buttons = [...bar.querySelectorAll<HTMLElement>('button:not([disabled])')];
  const index = buttons.indexOf(document.activeElement as HTMLElement);
  if (index < 0) return;
  event.preventDefault();
  const next = (index + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
  buttons[next]?.focus();
}
</script>

<template>
  <v-container fluid class="py-4" data-test="dashboard-view">
    <HomeHero>
      <template #actions>
        <!-- Mobile : la cloche (sur grand écran, dans la barre latérale). -->
        <NotificationCenter v-if="smAndDown && session.user" />
        <template v-if="!editing && page.data.value">
          <!-- Mobile : bouton icône, pour laisser la place à la salutation. -->
          <v-btn
            v-if="smAndDown"
            :icon="msDashboardCustomize"
            variant="text"
            :aria-label="t('dashboard.layout.edit')"
            :title="t('dashboard.layout.edit')"
            data-test="layout-edit"
            @click="startEdit"
          />
          <v-btn
            v-else
            :prepend-icon="msDashboardCustomize"
            variant="outlined"
            data-test="layout-edit"
            @click="startEdit"
            >{{ t('dashboard.layout.edit') }}</v-btn
          >
        </template>
      </template>
    </HomeHero>
    <!-- Mobile : champ de recherche globale sous l'en-tête (MobileHome). -->
    <div v-if="smAndDown && session.user && !editing" class="home-search">
      <GlobalSearch sidebar />
    </div>

    <div
      v-if="editing"
      class="layout-toolbar"
      role="toolbar"
      :aria-label="t('dashboard.layout.toolbar')"
      data-test="layout-toolbar"
      @keydown="onToolbarKey"
    >
      <v-btn
        :prepend-icon="msAdd"
        variant="tonal"
        color="primary"
        :disabled="addable.length === 0"
        data-test="layout-add"
        @click="catalogOpen = true"
        >{{ t('dashboard.layout.add') }}</v-btn
      >
      <v-btn :prepend-icon="msRestartAlt" variant="text" data-test="layout-reset" @click="reset">{{
        t('dashboard.layout.reset')
      }}</v-btn>
      <v-spacer />
      <v-btn variant="text" data-test="layout-cancel" @click="editing = false">{{
        t('dashboard.layout.cancel')
      }}</v-btn>
      <v-btn
        color="primary"
        :loading="save.isPending.value"
        data-test="layout-save"
        @click="save.mutate()"
        >{{ t('dashboard.layout.save') }}</v-btn
      >
    </div>

    <v-progress-linear v-if="page.isPending.value" indeterminate color="primary" />
    <p
      v-else-if="page.data.value && widgets.length === 0"
      class="text-body-medium text-muted py-8 text-center"
      data-test="home-empty"
    >
      {{ t(editing ? 'dashboard.layout.empty_editing' : 'dashboard.layout.empty') }}
    </p>
    <HomeGrid
      :widgets="widgets"
      :editing="editing"
      :columns="columns"
      :min-span="minSpan"
      @update:widgets="setWidgets"
    >
      <template #default="{ id }"
        ><WatchlistRow
          v-if="id === 'watchlist'"
          :items="page.data.value?.watchlist ?? []" /><component
          :is="HOME_WIDGET_DEFS[id].component"
          v-else
      /></template>
    </HomeGrid>
    <HomeWidgetCatalog v-model="catalogOpen" :addable="addable" @add="add">
      <!-- Aperçu : même rendu que dans la grille. -->
      <template #preview="{ id }"
        ><WatchlistRow
          v-if="id === 'watchlist'"
          :items="page.data.value?.watchlist ?? []" /><component
          :is="HOME_WIDGET_DEFS[id].component"
          v-else
      /></template>
    </HomeWidgetCatalog>
  </v-container>
</template>

<style scoped>
.home-search {
  margin-bottom: 16px;
}
.home-search :deep(.sidebar-search) {
  height: 44px;
  font-size: 0.875rem;
}
.layout-toolbar {
  position: sticky;
  top: 0;
  z-index: 3;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 8px;
  margin-bottom: 20px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 16px;
  background: rgb(var(--v-theme-surface));
}
</style>
