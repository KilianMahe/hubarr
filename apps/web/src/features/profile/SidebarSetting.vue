<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Ligne « Dans le menu » (ticket #408), sur PC : résumé du menu du compte,
// puis fenêtre de choix sur le modèle du dock (`DockSetting.vue`) : sections
// à réordonner et à masquer, entrées à réordonner et à masquer dans chaque
// section, par la poignée ou par Monter/Descendre. La tête du menu reste en
// tête et Accueil toujours visible. Le masquage global (Paramètres) et les
// droits restent prioritaires : seules les entrées du compte sont proposées.
// Préférence du compte, enregistrée à la validation de la fenêtre.
import {
  DEFAULT_SIDEBAR_LAYOUT,
  userPreferencesSchema,
  type SidebarLayout,
  type SidebarSection,
} from '@hubarr/shared';
import { useMutation } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { api } from '../../app/api/client';
import {
  applySidebarLayout,
  buildDrawerSections,
  SIDEBAR_HOME_KEY,
  type DrawerServiceItem,
  type DrawerMenuSection,
} from '../../app/drawer';
import { moveItem, useSortable } from '../../app/sortable';
import { useNotifyStore } from '../../app/stores/notify';
import { useSessionStore } from '../../app/stores/session';
import DialogTitle from '../../components/DialogTitle.vue';
import {
  msArrowDownward,
  msArrowUpward,
  msDragIndicator,
  msVisibility,
  msVisibilityOff,
} from '../../components/symbols';
import SidebarItemsEditor from './SidebarItemsEditor.vue';

const { t } = useI18n();
const session = useSessionStore();
const notify = useNotifyStore();

/** Sections du compte, après masquage global et droits, dans l'ordre par défaut. */
const defaults = computed(() => buildDrawerSections(session.services, { admin: session.isAdmin }));
const catalog = computed(
  () =>
    new Map<string, DrawerServiceItem>(
      defaults.value.flatMap((section) => section.items.map((item) => [item.key, item])),
    ),
);
const sectionsById = computed(
  () => new Map(defaults.value.map((section) => [section.id, section])),
);
const sectionTitle = (id: SidebarSection) => {
  const section = sectionsById.value.get(id);
  return section?.titleKey ? t(section.titleKey, { count: section.items.length }) : id;
};

const layout = computed(() => session.userPreferences.sidebar);
/** Clés des sections et entrées, dans l'ordre (comparaison avec le menu par défaut). */
const keysOf = (sections: readonly DrawerMenuSection[]) =>
  sections.flatMap((section) => [section.id, ...section.items.map((item) => item.key)]);
/**
 * Résumé : « Par défaut » tant que l'ordre est celui par défaut et que rien
 * n'est masqué parmi les entrées du compte ; sinon nombre d'entrées masquées.
 */
const summary = computed(() => {
  const shown = applySidebarLayout(defaults.value, layout.value);
  const ordered = applySidebarLayout(defaults.value, layout.value, { hide: false });
  const hidden = catalog.value.size - shown.reduce((sum, section) => sum + section.items.length, 0);
  const reordered = keysOf(ordered).join() !== keysOf(defaults.value).join();
  return reordered || hidden > 0
    ? t('profile.sidebar.summary_custom', { hidden })
    : t('profile.sidebar.summary_default');
});

const open = ref(false);
const headFixed = ref<DrawerServiceItem[]>([]);
const headOrder = ref<string[]>([]);
const sectionOrder = ref<SidebarSection[]>([]);
const itemOrders = ref<Record<SidebarSection, string[]>>({
  library: [],
  pipeline: [],
  infrastructure: [],
});
const hiddenItems = ref<string[]>([]);
const hiddenSections = ref<SidebarSection[]>([]);

function load(value: SidebarLayout): void {
  const ordered = applySidebarLayout(defaults.value, value, { hide: false });
  const head = ordered.find((section) => section.id === 'head');
  headFixed.value = head?.items.filter((item) => item.key === SIDEBAR_HOME_KEY) ?? [];
  headOrder.value =
    head?.items.filter((item) => item.key !== SIDEBAR_HOME_KEY).map((item) => item.key) ?? [];
  const others = ordered.filter(
    (section): section is DrawerMenuSection & { id: SidebarSection } => section.id !== 'head',
  );
  sectionOrder.value = others.map((section) => section.id);
  const orders: Record<SidebarSection, string[]> = {
    library: [],
    pipeline: [],
    infrastructure: [],
  };
  for (const section of others) orders[section.id] = section.items.map((item) => item.key);
  itemOrders.value = orders;
  hiddenItems.value = value.hiddenItems.filter((key) => catalog.value.has(key));
  hiddenSections.value = value.hiddenSections.filter((id) => sectionsById.value.has(id));
}

function edit(): void {
  load(layout.value);
  open.value = true;
}
const isSectionHidden = (id: SidebarSection) => hiddenSections.value.includes(id);
function toggleSection(id: SidebarSection): void {
  hiddenSections.value = isSectionHidden(id)
    ? hiddenSections.value.filter((s) => s !== id)
    : [...hiddenSections.value, id];
}
function moveSection(index: number, delta: number): void {
  const target = index + delta;
  if (target < 0 || target >= sectionOrder.value.length) return;
  sectionOrder.value = moveItem(sectionOrder.value, index, target);
}
const sectionList = ref<HTMLElement | null>(null);
const sortable = useSortable(sectionOrder, sectionList, '[data-sortable-section]');

/**
 * Réglage enregistré : ordre affiché, masquages choisis, et ceux des entrées
 * ou sections absentes aujourd'hui (service désactivé), gardés tels quels.
 */
function draft(): SidebarLayout {
  const absentItems = layout.value.hiddenItems.filter((key) => !catalog.value.has(key));
  const absentSections = layout.value.hiddenSections.filter((id) => !sectionsById.value.has(id));
  return {
    sectionOrder: sectionOrder.value,
    hiddenSections: [...hiddenSections.value, ...absentSections],
    itemOrder: [...headOrder.value, ...sectionOrder.value.flatMap((id) => itemOrders.value[id])],
    hiddenItems: [...hiddenItems.value, ...absentItems],
  };
}

const save = useMutation({
  mutationFn: () =>
    api.post(
      '/api/profil/preferences',
      { ...session.userPreferences, sidebar: draft() },
      userPreferencesSchema,
    ),
  onSuccess: (next) => {
    session.setUserPreferences(next);
    open.value = false;
    notify.success('profile.sidebar.saved');
  },
  onError: () => {
    notify.error('error.generic.message');
  },
});
</script>

<template>
  <div class="sidebar-setting" data-test="sidebar-setting">
    <div class="d-flex align-center flex-wrap ga-2">
      <span class="text-title-small flex-grow-1">{{ t('profile.sidebar.title') }}</span>
      <v-btn
        variant="tonal"
        rounded="pill"
        size="small"
        class="sidebar-setting__summary"
        :aria-label="t('profile.sidebar.edit', { summary })"
        data-test="sidebar-edit"
        @click="edit"
      >
        <span data-test="sidebar-summary">{{ summary }}</span>
      </v-btn>
    </div>
    <p class="text-body-small text-muted mt-1 mb-0">{{ t('profile.sidebar.hint') }}</p>

    <v-dialog v-model="open" max-width="600" scrollable>
      <v-card data-test="sidebar-dialog">
        <DialogTitle :title="t('profile.sidebar.dialog_title')" @close="open = false" />
        <v-card-text>
          <h3 class="text-title-small mb-1">{{ t('profile.sidebar.head') }}</h3>
          <SidebarItemsEditor
            v-model:order="headOrder"
            v-model:hidden="hiddenItems"
            :catalog="catalog"
            :fixed="headFixed"
            data-sidebar-section="head"
          />

          <div ref="sectionList">
            <section
              v-for="(id, index) in sectionOrder"
              :key="id"
              class="sidebar-section mt-3"
              :class="{ 'sidebar-section--dragging': sortable.dragging.value === index }"
              :data-sidebar-section="id"
              data-sortable-section
            >
              <div class="d-flex align-center ga-1">
                <v-icon
                  :icon="msDragIndicator"
                  class="drag-handle"
                  :aria-label="t('profile.sidebar.drag', { label: sectionTitle(id) })"
                  v-on="sortable.handle(index)"
                />
                <h3
                  class="text-title-small flex-grow-1"
                  :class="{ 'text-muted text-decoration-line-through': isSectionHidden(id) }"
                >
                  {{ sectionTitle(id) }}
                </h3>
                <v-btn
                  :icon="msArrowUpward"
                  :aria-label="t('profile.sidebar.move_up', { label: sectionTitle(id) })"
                  :disabled="index === 0"
                  variant="text"
                  size="small"
                  data-test="sidebar-section-up"
                  @click="moveSection(index, -1)"
                />
                <v-btn
                  :icon="msArrowDownward"
                  :aria-label="t('profile.sidebar.move_down', { label: sectionTitle(id) })"
                  :disabled="index === sectionOrder.length - 1"
                  variant="text"
                  size="small"
                  data-test="sidebar-section-down"
                  @click="moveSection(index, 1)"
                />
                <v-btn
                  :icon="isSectionHidden(id) ? msVisibilityOff : msVisibility"
                  :aria-label="
                    t(isSectionHidden(id) ? 'profile.sidebar.show' : 'profile.sidebar.hide', {
                      label: sectionTitle(id),
                    })
                  "
                  :aria-pressed="isSectionHidden(id)"
                  variant="text"
                  size="small"
                  data-test="sidebar-section-toggle"
                  @click="toggleSection(id)"
                />
              </div>
              <p
                v-if="isSectionHidden(id)"
                class="text-body-small text-muted mb-0 ms-7"
                data-test="sidebar-section-hidden"
              >
                {{ t('profile.sidebar.section_hidden') }}
              </p>
              <SidebarItemsEditor
                v-else
                v-model:order="itemOrders[id]"
                v-model:hidden="hiddenItems"
                :catalog="catalog"
              />
            </section>
          </div>
        </v-card-text>
        <v-card-actions class="flex-wrap ga-2 px-4 pb-4">
          <v-btn variant="text" data-test="sidebar-default" @click="load(DEFAULT_SIDEBAR_LAYOUT)">{{
            t('profile.sidebar.default')
          }}</v-btn>
          <v-spacer />
          <v-btn variant="text" @click="open = false">{{ t('common.action.cancel') }}</v-btn>
          <v-btn
            color="primary"
            variant="flat"
            :loading="save.isPending.value"
            data-test="sidebar-save"
            @click="save.mutate()"
            >{{ t('common.action.save') }}</v-btn
          >
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<style scoped>
.sidebar-setting__summary {
  text-transform: none;
  letter-spacing: normal;
  max-width: 100%;
}
.sidebar-section {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  padding-top: 8px;
}
.sidebar-section--dragging {
  background: rgba(var(--v-theme-primary), 0.08);
}
.drag-handle {
  cursor: grab;
  touch-action: none;
}
</style>
