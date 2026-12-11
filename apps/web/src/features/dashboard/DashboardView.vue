<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Tableau de bord, l'accueil (`dashboard/index.html.twig`, routes n° 31 à 42 ;
// design/cinema/DESIGN.md §4) : zone de salutation fixe en tête (date,
// salutation, recherche et cloche sur mobile, disposition, mise en avant et
// chiffres, `HomeHero`), puis les widgets de la disposition du compte (lot 9 : indicateurs, « À traiter », cartes). Chaque
// widget se charge seul et se masque sans son service ; un widget en panne
// n'affecte pas les autres.
//
// Mode édition (chaque compte, sa propre disposition ; lot 6, planches
// `PC-Accueil-Edition` et `B2-Edit`) : déplacer et redimensionner les widgets
// (`HomeGrid`), en ajouter depuis le catalogue, en retirer, revenir à la
// disposition par défaut ; enregistrer ou annuler (brouillon local).
// - PC : barre sous la zone de salutation (aide, Ajouter un widget,
//   Réinitialiser, Annuler, Enregistrer).
// - Mobile : barre flottante à la place du dock (Ajouter, taille S/M/L du
//   widget sélectionné, menu ⋯ avec Annuler et Réinitialiser, Terminé =
//   Enregistrer) ; au-dessus, boutons avant/après du widget sélectionné
//   (alternative au glisser, WCAG 2.5.7).
import {
  HOME_LAYOUT_VERSION,
  HOME_MOBILE_SIZES,
  type HomeLayoutItem,
  type HomeMobileSize,
  type HomeWidgetId,
} from '@hubarr/shared';
import {
  msAdd,
  msChevronLeft,
  msChevronRight,
  msDashboardCustomize,
  msMoreHoriz,
  msRestartAlt,
} from '../../components/symbols';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import GlobalSearch from '../../components/GlobalSearch.vue';
import NotificationCenter from '../../components/NotificationCenter.vue';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import { useHideDock } from '../../app/mobile-nav';
import { useNotifyStore } from '../../app/stores/notify';
import { useSessionStore } from '../../app/stores/session';
import WatchlistRow from './cards/WatchlistRow.vue';
import { dashboardApi } from './dashboard-api';
import HomeHero from './HomeHero.vue';
import HomeGrid from './HomeGrid.vue';
import HomeWidgetCatalog from './HomeWidgetCatalog.vue';
import {
  HOME_MEDIUM_MIN_SPAN,
  addWidget,
  catalog,
  mergeShown,
  mobileSizes,
  resizeMobileTo,
  sameLayout,
} from './home-grid';
import { HOME_WIDGET_DEFS, canActOnAttention, widgetAvailable } from './home-widgets';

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

const viewer = computed(() => ({
  admin: session.isAdmin,
  act: canActOnAttention(session.isAdmin, session.can),
}));

/** Widget utilisable par le compte (service lisible) ; il se masque aussi seul. */
function available(id: HomeWidgetId): boolean {
  const configured = page.data.value?.configured;
  return configured !== undefined && widgetAvailable(id, configured, viewer.value);
}

// Grille : 2 colonnes sur mobile, 12 au-delà (au moins une demi-largeur
// par widget sur écran moyen).
const columns = computed(() => (smAndDown.value ? 2 : 12));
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

/** Widget sélectionné (barre mobile : taille, avant/après). */
const selected = ref<HomeWidgetId | null>(null);
const grid = ref<InstanceType<typeof HomeGrid> | null>(null);
// Le dock laisse sa place à la barre d'édition mobile.
useHideDock(() => editing.value && smAndDown.value);

function startEdit(): void {
  draft.value = saved.value.map((item) => ({ ...item }));
  selected.value = null;
  editing.value = true;
}
function cancel(): void {
  editing.value = false;
}
/** Fenêtre « Ajouter des widgets ». */
const catalogOpen = ref(false);
function add(ids: HomeWidgetId[], sizes: Partial<Record<HomeWidgetId, HomeMobileSize>>): void {
  draft.value = ids.reduce((list, id) => {
    const next = addWidget(list, id);
    const size = sizes[id];
    return size === undefined
      ? next
      : resizeMobileTo(
          next,
          next.findIndex((item) => item.id === id),
          size,
        );
  }, draft.value);
  selected.value = ids[ids.length - 1] ?? selected.value;
}
function reset(): void {
  draft.value = fallback.value.map((item) => ({ ...item }));
  selected.value = null;
}
// Un widget sélectionné qui disparaît (retiré, réinitialisé) n'est plus sélectionné.
watch(widgets, (list) => {
  if (selected.value !== null && !list.some((item) => item.id === selected.value))
    selected.value = null;
});

// ── Barre mobile : widget sélectionné ───────────────────────────────────────
const selectedItem = computed(() => widgets.value.find((item) => item.id === selected.value));
const selectedName = computed(() =>
  selected.value === null ? '' : t(HOME_WIDGET_DEFS[selected.value].labelKey),
);
const selectedIndex = computed(() => widgets.value.findIndex((item) => item.id === selected.value));
const sizeOptions = computed(() =>
  HOME_MOBILE_SIZES.map((m) => ({
    value: m,
    label: t(`dashboard.layout.mobile_size_short.${m}`),
    ariaLabel: t(`dashboard.layout.mobile_size.${m}`),
    disabled: selected.value === null || !mobileSizes(selected.value).includes(m),
    dataTest: `layout-size-${m}`,
  })),
);
function setSize(m: HomeMobileSize): void {
  if (selected.value !== null) grid.value?.setMobileSize(selected.value, m);
}
function step(delta: -1 | 1): void {
  if (selected.value !== null) grid.value?.step(selected.value, delta);
}

const save = useMutation({
  // Revenir exactement à la disposition par défaut efface la disposition
  // propre du compte : il suivra ensuite celle de l'admin.
  mutationFn: () =>
    sameLayout(draft.value, fallback.value)
      ? dashboardApi.resetLayout()
      : dashboardApi.saveLayout({ version: HOME_LAYOUT_VERSION, widgets: draft.value }),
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
  <v-container
    fluid
    class="dashboard hb-page"
    :class="{ 'dashboard--editing-mobile': editing && smAndDown }"
    data-test="dashboard-view"
  >
    <HomeHero :editing="editing">
      <!-- Boutons ronds translucides de la zone (design/cinema/DESIGN.md §4) :
           recherche (sans second raccourci Ctrl+K) et cloche sur mobile
           seulement (sur PC, ils sont dans l'en-tête de la barre latérale,
           ticket #330), puis disposition. -->
      <template #actions>
        <template v-if="session.user && smAndDown">
          <GlobalSearch no-shortcut />
          <NotificationCenter variant="hero" />
        </template>
        <template v-if="page.data.value">
          <!-- Mobile : bouton icône, pour laisser la place à la salutation ;
               en édition, blanc et enfoncé (« Édition en cours »). -->
          <v-btn
            v-if="smAndDown"
            :icon="msDashboardCustomize"
            :class="{ 'hb-on-image__active': editing }"
            :aria-label="t(editing ? 'dashboard.layout.editing' : 'dashboard.layout.edit')"
            :title="t(editing ? 'dashboard.layout.editing' : 'dashboard.layout.edit')"
            :aria-pressed="editing"
            data-test="layout-edit"
            @click="editing ? save.mutate() : startEdit()"
          />
          <v-btn
            v-else
            :prepend-icon="msDashboardCustomize"
            :class="{ 'hb-on-image__active': editing }"
            :aria-pressed="editing"
            data-test="layout-edit"
            @click="editing ? save.mutate() : startEdit()"
            >{{ t(editing ? 'dashboard.layout.editing' : 'dashboard.layout.edit') }}</v-btn
          >
        </template>
      </template>
    </HomeHero>

    <!-- PC : barre d'édition sous la zone de salutation. -->
    <div
      v-if="editing && !smAndDown"
      class="layout-toolbar"
      role="toolbar"
      :aria-label="t('dashboard.layout.toolbar')"
      data-test="layout-toolbar"
      @keydown="onToolbarKey"
    >
      <p class="layout-toolbar__hint">{{ t('dashboard.layout.hint') }}</p>
      <v-btn
        :prepend-icon="msAdd"
        variant="outlined"
        :disabled="addable.length === 0"
        data-test="layout-add"
        @click="catalogOpen = true"
        >{{ t('dashboard.layout.add') }}</v-btn
      >
      <v-btn
        :prepend-icon="msRestartAlt"
        variant="outlined"
        data-test="layout-reset"
        @click="reset"
        >{{ t('dashboard.layout.reset') }}</v-btn
      >
      <v-btn variant="text" data-test="layout-cancel" @click="cancel">{{
        t('dashboard.layout.cancel')
      }}</v-btn>
      <v-btn
        color="primary"
        variant="flat"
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
      ref="grid"
      v-model:selected="selected"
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
    <!-- Mobile : boutons avant/après du widget sélectionné, puis barre
         d'édition flottante à la place du dock. -->
    <template v-if="editing && smAndDown">
      <div
        v-if="selectedItem"
        class="layout-move"
        role="group"
        :aria-label="t('dashboard.layout.move', { name: selectedName })"
        data-test="layout-move"
      >
        <v-btn
          :icon="msChevronLeft"
          variant="text"
          :disabled="selectedIndex <= 0"
          :aria-label="t('dashboard.layout.move_before', { name: selectedName })"
          data-test="layout-move-before"
          @click="step(-1)"
        />
        <span class="layout-move__name">{{ selectedName }}</span>
        <v-btn
          :icon="msChevronRight"
          variant="text"
          :disabled="selectedIndex >= widgets.length - 1"
          :aria-label="t('dashboard.layout.move_after', { name: selectedName })"
          data-test="layout-move-after"
          @click="step(1)"
        />
      </div>
      <div
        class="layout-bar"
        role="toolbar"
        :aria-label="t('dashboard.layout.toolbar')"
        data-test="layout-toolbar"
        @keydown="onToolbarKey"
      >
        <v-btn
          :icon="msAdd"
          variant="outlined"
          class="layout-bar__add"
          :disabled="addable.length === 0"
          :aria-label="t('dashboard.layout.add')"
          :title="t('dashboard.layout.add')"
          data-test="layout-add"
          @click="catalogOpen = true"
        />
        <SegmentedControl
          :model-value="selectedItem?.m ?? 's'"
          :options="sizeOptions"
          :aria-label="
            selectedItem
              ? t('dashboard.layout.mobile_size_of', { name: selectedName })
              : t('dashboard.layout.mobile_size_none')
          "
          tone="primary"
          :class="{ 'layout-bar__sizes--none': !selectedItem }"
          data-test="layout-sizes"
          @update:model-value="setSize"
        />
        <v-spacer />
        <v-menu location="top end">
          <template #activator="{ props: menu }">
            <v-btn
              v-bind="menu"
              :icon="msMoreHoriz"
              variant="text"
              :aria-label="t('dashboard.layout.more')"
              :title="t('dashboard.layout.more')"
              data-test="layout-more"
            />
          </template>
          <v-list density="comfortable">
            <v-list-item
              :title="t('dashboard.layout.cancel')"
              data-test="layout-cancel"
              @click="cancel"
            />
            <v-list-item
              :prepend-icon="msRestartAlt"
              :title="t('dashboard.layout.reset')"
              data-test="layout-reset"
              @click="reset"
            />
          </v-list>
        </v-menu>
        <v-btn
          color="primary"
          variant="flat"
          class="layout-bar__done"
          :loading="save.isPending.value"
          data-test="layout-save"
          @click="save.mutate()"
          >{{ t('dashboard.layout.done') }}</v-btn
        >
      </div>
    </template>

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
/* Marges de page communes (`.hb-page`). En édition sur mobile, le dock est
   masqué : la page réserve la place de la barre flottante. */
.dashboard--editing-mobile {
  padding-bottom: var(--hb-dock-space);
}
/* Barre d'édition PC : `accent-soft`, rayon 24, padding 10 12 10 20. */
.layout-toolbar {
  position: sticky;
  top: 8px;
  z-index: 4;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
  padding: 10px 12px 10px 20px;
  border-radius: var(--hb-radius-card);
  background: rgb(var(--v-theme-accent-soft));
  color: rgb(var(--v-theme-on-accent-soft));
}
.layout-toolbar__hint {
  flex: 1 1 320px;
  margin: 0;
  font-size: 14px;
  font-weight: 700;
}
.layout-toolbar .v-btn--variant-outlined {
  background: rgb(var(--v-theme-control));
  color: rgb(var(--v-theme-on-surface));
}
.layout-toolbar .v-btn--variant-text {
  color: rgb(var(--v-theme-on-accent-soft));
}

/* Barre d'édition mobile : à la place du dock (12 px des bords pour loger
   ses cinq commandes de 44 px), 64 px de haut, `surface` bordée, ombre. */
.layout-bar {
  position: fixed;
  right: 12px;
  bottom: var(--hb-dock-bottom);
  left: 12px;
  z-index: 1006;
  display: flex;
  align-items: center;
  gap: 4px;
  height: var(--hb-dock-height);
  padding: 0 8px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: calc(var(--hb-dock-height) / 2);
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--hb-shadow-floating);
}
.layout-bar__add {
  width: 48px;
  height: 48px;
}
.layout-bar__sizes--none {
  opacity: 0.6;
}
.layout-bar__done {
  height: 48px;
  padding: 0 18px;
}
/* Avant/après du widget sélectionné : pilule `pill` centrée au-dessus de la barre. */
.layout-move {
  position: fixed;
  bottom: calc(var(--hb-dock-bottom) + var(--hb-dock-height) + 12px);
  left: 50%;
  z-index: 1006;
  display: flex;
  align-items: center;
  gap: 4px;
  max-width: calc(100% - 40px);
  height: 48px;
  padding: 0 2px;
  border-radius: 24px;
  background: rgb(var(--v-theme-pill));
  color: rgb(var(--v-theme-on-pill));
  box-shadow: var(--hb-shadow-floating-small);
  transform: translateX(-50%);
}
.layout-move .v-btn {
  color: inherit;
}
.layout-move__name {
  overflow: hidden;
  font-size: 13px;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
