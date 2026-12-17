<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Ligne « Dans le dock » (lot 4B, `captures/B2-Parametres-Menu-*.png`) : résumé
// des entrées du dock du compte, puis fenêtre de choix : entrées épinglées
// (quatre au plus) à réordonner par la poignée ou par Monter/Descendre
// (alternative au clavier), entrées disponibles à épingler. Plus ferme
// toujours le dock. Une entrée épinglée devenue indisponible reste dans le
// réglage, signalée, jusqu'à ce qu'on la retire. Préférence du compte,
// enregistrée à la validation de la fenêtre.
import {
  DEFAULT_DOCK,
  DOCK_MAX_ENTRIES,
  userPreferencesSchema,
  type DockEntry,
} from '@hubarr/shared';
import { useMutation } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { api } from '../../app/api/client';
import { DOCK_CATALOG, dockCandidates, mobileNavItems } from '../../app/mobile-nav';
import { useReturnFocus } from '../../app/return-focus';
import { moveItem, useSortable } from '../../app/sortable';
import { useNotifyStore } from '../../app/stores/notify';
import { useSessionStore } from '../../app/stores/session';
import DialogTitle from '../../components/DialogTitle.vue';
import {
  msAdd,
  msArrowDownward,
  msArrowUpward,
  msClose,
  msDragIndicator,
  msMenu,
} from '../../components/symbols';

const { t } = useI18n();
const { smAndDown } = useDisplay();
const session = useSessionStore();
const notify = useNotifyStore();

const options = computed(() => ({ admin: session.isAdmin }));
/** Entrées proposables pour les services du compte, dans l'ordre du menu. */
const candidates = computed(() => dockCandidates(session.services, options.value));
/** Libellés du dock actuel, Plus compris (résumé de la ligne). */
const summary = computed(() =>
  mobileNavItems(session.services, session.userPreferences.dock, options.value).map((item) =>
    t(item.labelKey),
  ),
);

const open = ref(false);
// Fermée par Enregistrer : le focus revient au bouton d'ouverture (#560).
useReturnFocus(open);
const pinned = ref<DockEntry[]>([]);
const full = computed(() => pinned.value.length >= DOCK_MAX_ENTRIES);
const available = computed(() =>
  [...candidates.value.keys()].filter((key) => !pinned.value.includes(key)),
);
const label = (key: DockEntry) => t(DOCK_CATALOG[key].labelKey);
const usable = (key: DockEntry) => candidates.value.has(key);

function edit(): void {
  pinned.value = [...session.userPreferences.dock];
  open.value = true;
}
function pin(key: DockEntry): void {
  if (!full.value) pinned.value = [...pinned.value, key];
}
function unpin(key: DockEntry): void {
  pinned.value = pinned.value.filter((entry) => entry !== key);
}
function move(index: number, delta: number): void {
  const target = index + delta;
  if (target < 0 || target >= pinned.value.length) return;
  pinned.value = moveItem(pinned.value, index, target);
}
// Glisser-déposer par la poignée de la ligne (souris ou doigt).
const pinnedList = ref<HTMLElement | null>(null);
const sortable = useSortable(pinned, pinnedList);

const save = useMutation({
  mutationFn: () =>
    api.post(
      '/api/profil/preferences',
      { ...session.userPreferences, dock: pinned.value },
      userPreferencesSchema,
    ),
  onSuccess: (next) => {
    session.setUserPreferences(next);
    open.value = false;
    notify.success('profile.dock.saved');
  },
  onError: () => {
    notify.error('error.generic.message');
  },
});
</script>

<template>
  <div class="dock-setting" data-test="dock-setting">
    <div class="d-flex align-center flex-wrap ga-2">
      <span class="text-title-small flex-grow-1">{{ t('profile.dock.title') }}</span>
      <v-btn
        variant="tonal"
        rounded="pill"
        size="small"
        class="dock-setting__summary"
        :aria-label="t('profile.dock.edit', { entries: summary.join(', ') })"
        data-test="dock-edit"
        @click="edit"
      >
        <span data-test="dock-summary">{{ summary.join(' · ') }}</span>
      </v-btn>
    </div>
    <p class="text-body-small text-muted mt-1 mb-0">
      {{ t('profile.dock.hint', { max: DOCK_MAX_ENTRIES }) }}
    </p>

    <v-dialog
      v-model="open"
      :fullscreen="smAndDown"
      :max-width="smAndDown ? undefined : 520"
      scrollable
    >
      <v-card data-test="dock-dialog">
        <DialogTitle :title="t('profile.dock.dialog_title')" @close="open = false" />
        <v-card-text>
          <h3 class="text-title-small mb-1" data-test="dock-pinned-title">
            {{ t('profile.dock.pinned', { count: pinned.length, max: DOCK_MAX_ENTRIES }) }}
          </h3>
          <div ref="pinnedList">
            <v-list density="compact" class="bg-transparent dock-list" data-test="dock-pinned">
              <v-list-item
                v-for="(key, index) in pinned"
                :key="key"
                :data-dock-pinned="key"
                data-sortable-item
                :class="{ 'dock-row--dragging': sortable.dragging.value === index }"
              >
                <template #prepend>
                  <v-icon
                    :icon="msDragIndicator"
                    class="drag-handle me-1"
                    :aria-label="t('profile.dock.drag', { label: label(key) })"
                    v-on="sortable.handle(index)"
                  />
                  <v-icon :icon="DOCK_CATALOG[key].icon" />
                </template>
                <v-list-item-title :class="{ 'text-muted': !usable(key) }">{{
                  label(key)
                }}</v-list-item-title>
                <v-list-item-subtitle v-if="!usable(key)" data-test="dock-unusable">{{
                  t('profile.dock.unusable')
                }}</v-list-item-subtitle>
                <template #append>
                  <v-btn
                    :icon="msArrowUpward"
                    :aria-label="t('profile.dock.move_up', { label: label(key) })"
                    :disabled="index === 0"
                    variant="text"
                    size="small"
                    data-test="dock-move-up"
                    @click="move(index, -1)"
                  />
                  <v-btn
                    :icon="msArrowDownward"
                    :aria-label="t('profile.dock.move_down', { label: label(key) })"
                    :disabled="index === pinned.length - 1"
                    variant="text"
                    size="small"
                    data-test="dock-move-down"
                    @click="move(index, 1)"
                  />
                  <v-btn
                    :icon="msClose"
                    :aria-label="t('profile.dock.unpin', { label: label(key) })"
                    variant="text"
                    size="small"
                    data-test="dock-unpin"
                    @click="unpin(key)"
                  />
                </template>
              </v-list-item>
              <v-list-item data-dock-pinned="more">
                <template #prepend>
                  <v-icon :icon="msMenu" class="dock-list__more-icon" />
                </template>
                <v-list-item-title>{{ t('sidebar.mobile.more') }}</v-list-item-title>
                <v-list-item-subtitle>{{ t('profile.dock.more_fixed') }}</v-list-item-subtitle>
              </v-list-item>
            </v-list>
          </div>

          <h3 class="text-title-small mt-4 mb-1">{{ t('profile.dock.available') }}</h3>
          <p v-if="full" class="text-body-small text-muted mb-1" data-test="dock-full">
            {{ t('profile.dock.full', { max: DOCK_MAX_ENTRIES }) }}
          </p>
          <v-list
            v-if="available.length > 0"
            density="compact"
            class="bg-transparent dock-list"
            data-test="dock-available"
          >
            <v-list-item v-for="key in available" :key="key" :data-dock-available="key">
              <template #prepend>
                <v-icon :icon="DOCK_CATALOG[key].icon" />
              </template>
              <v-list-item-title>{{ label(key) }}</v-list-item-title>
              <template #append>
                <v-btn
                  :icon="msAdd"
                  :aria-label="t('profile.dock.pin', { label: label(key) })"
                  :disabled="full"
                  variant="text"
                  size="small"
                  data-test="dock-pin"
                  @click="pin(key)"
                />
              </template>
            </v-list-item>
          </v-list>
          <p v-else class="text-body-small text-muted">{{ t('profile.dock.none_available') }}</p>
        </v-card-text>
        <v-card-actions class="flex-wrap ga-2 px-4 pb-4">
          <v-btn variant="text" data-test="dock-default" @click="pinned = [...DEFAULT_DOCK]">{{
            t('profile.dock.default')
          }}</v-btn>
          <v-spacer />
          <v-btn variant="text" @click="open = false">{{ t('common.action.cancel') }}</v-btn>
          <v-btn
            color="primary"
            variant="flat"
            :loading="save.isPending.value"
            data-test="dock-save"
            @click="save.mutate()"
            >{{ t('common.action.save') }}</v-btn
          >
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<style scoped>
.dock-setting__summary {
  text-transform: none;
  letter-spacing: normal;
  max-width: 100%;
}
.dock-setting__summary :deep(.v-btn__content) {
  white-space: normal;
}
/* Icône et libellé rapprochés (l'espaceur de Vuetify vaut 32 px). */
.dock-list :deep(.v-list-item__spacer) {
  width: 12px;
}
/* Plus : aligné sur les icônes des entrées, après la place de la poignée. */
.dock-list__more-icon {
  margin-inline-start: 28px;
}
.drag-handle {
  cursor: grab;
  /* Le doigt déplace la ligne au lieu de faire défiler la page. */
  touch-action: none;
}
.dock-row--dragging {
  background: rgba(var(--v-theme-primary), 0.12);
  cursor: grabbing;
}
</style>
