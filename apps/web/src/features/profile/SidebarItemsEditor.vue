<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Entrées d'une section du menu PC dans la fenêtre « Dans le menu » (ticket
// #408) : à réordonner par la poignée ou par Monter/Descendre (alternative au
// clavier), à masquer ou réafficher. Une entrée ne quitte pas sa section.
import { useI18n } from 'vue-i18n';
import { ref } from 'vue';
import type { DrawerServiceItem } from '../../app/drawer';
import { moveItem, useSortable } from '../../app/sortable';
import {
  msArrowDownward,
  msArrowUpward,
  msDragIndicator,
  msVisibility,
  msVisibilityOff,
} from '../../components/symbols';

const order = defineModel<string[]>('order', { required: true });
const hidden = defineModel<string[]>('hidden', { required: true });
defineProps<{
  catalog: ReadonlyMap<string, DrawerServiceItem>;
  /** Entrées fixes affichées avant les autres, sans commande (Accueil). */
  fixed?: DrawerServiceItem[];
}>();
const { t } = useI18n();

const label = (item: DrawerServiceItem | undefined) =>
  item === undefined ? '' : (item.label ?? (item.labelKey ? t(item.labelKey) : item.key));
const isHidden = (key: string) => hidden.value.includes(key);
function toggle(key: string): void {
  hidden.value = isHidden(key) ? hidden.value.filter((k) => k !== key) : [...hidden.value, key];
}
function move(index: number, delta: number): void {
  const target = index + delta;
  if (target < 0 || target >= order.value.length) return;
  order.value = moveItem(order.value, index, target);
}
const list = ref<HTMLElement | null>(null);
const sortable = useSortable(order, list);
</script>

<template>
  <div ref="list">
    <v-list density="compact" class="bg-transparent sidebar-items">
      <v-list-item v-for="item in fixed ?? []" :key="item.key" :data-sidebar-item="item.key">
        <template #prepend>
          <v-icon :icon="item.icon" class="sidebar-items__fixed-icon" />
        </template>
        <v-list-item-title>{{ label(item) }}</v-list-item-title>
        <v-list-item-subtitle>{{ t('profile.sidebar.always_shown') }}</v-list-item-subtitle>
      </v-list-item>
      <v-list-item
        v-for="(key, index) in order"
        :key="key"
        :data-sidebar-item="key"
        data-sortable-item
        :class="{ 'sidebar-row--dragging': sortable.dragging.value === index }"
      >
        <template #prepend>
          <v-icon
            :icon="msDragIndicator"
            class="drag-handle me-1"
            :aria-label="t('profile.sidebar.drag', { label: label(catalog.get(key)) })"
            v-on="sortable.handle(index)"
          />
          <v-icon :icon="catalog.get(key)?.icon" :class="{ 'text-muted': isHidden(key) }" />
        </template>
        <v-list-item-title :class="{ 'text-muted text-decoration-line-through': isHidden(key) }">{{
          label(catalog.get(key))
        }}</v-list-item-title>
        <template #append>
          <v-btn
            :icon="msArrowUpward"
            :aria-label="t('profile.sidebar.move_up', { label: label(catalog.get(key)) })"
            :disabled="index === 0"
            variant="text"
            size="small"
            data-test="sidebar-item-up"
            @click="move(index, -1)"
          />
          <v-btn
            :icon="msArrowDownward"
            :aria-label="t('profile.sidebar.move_down', { label: label(catalog.get(key)) })"
            :disabled="index === order.length - 1"
            variant="text"
            size="small"
            data-test="sidebar-item-down"
            @click="move(index, 1)"
          />
          <v-btn
            :icon="isHidden(key) ? msVisibilityOff : msVisibility"
            :aria-label="
              t(isHidden(key) ? 'profile.sidebar.show' : 'profile.sidebar.hide', {
                label: label(catalog.get(key)),
              })
            "
            :aria-pressed="isHidden(key)"
            variant="text"
            size="small"
            data-test="sidebar-item-toggle"
            @click="toggle(key)"
          />
        </template>
      </v-list-item>
    </v-list>
  </div>
</template>

<style scoped>
/* Icône et libellé rapprochés (l'espaceur de Vuetify vaut 32 px). */
.sidebar-items :deep(.v-list-item__spacer) {
  width: 12px;
}
/* Entrée fixe : alignée sur les icônes des autres, après la place de la poignée. */
.sidebar-items__fixed-icon {
  margin-inline-start: 28px;
}
.drag-handle {
  cursor: grab;
  touch-action: none;
}
.sidebar-row--dragging {
  background: rgba(var(--v-theme-primary), 0.12);
  cursor: grabbing;
}
</style>
