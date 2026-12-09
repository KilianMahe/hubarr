<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Barre contextuelle d'une sélection multiple sur mobile (E3, DESIGN.md §5
// `SelectionBar`) : sortie de la sélection, nombre d'éléments sélectionnés,
// « tout sélectionner ». Les actions restent en bas (`BulkActionBar`).
// Habillage Cinéma (design/cinema/DESIGN.md §5) : fond `surface` bordé,
// boutons ronds secondaires, compteur en Sora.
import { useI18n } from 'vue-i18n';
import type { SelectionState } from '../app/service-chrome';
import { msClose, msSelectAll } from './symbols';

defineProps<{ selection: SelectionState }>();
const { t } = useI18n();
</script>

<template>
  <v-app-bar
    color="surface"
    flat
    density="comfortable"
    class="selection-bar"
    data-test="selection-bar"
  >
    <template #prepend>
      <v-btn
        :icon="msClose"
        variant="outlined"
        :aria-label="t('common.ds.clear_selection')"
        data-test="selection-bar-clear"
        @click="selection.clear()"
      />
    </template>
    <v-app-bar-title>
      <span class="selection-bar__count num" role="status" data-test="selection-bar-count">{{
        t('common.ds.selected', { count: selection.count })
      }}</span>
    </v-app-bar-title>
    <template #append>
      <v-btn
        v-if="selection.selectAll"
        :icon="msSelectAll"
        variant="outlined"
        :aria-label="selection.selectAllLabel ?? t('common.ds.select_all')"
        :title="selection.selectAllLabel ?? t('common.ds.select_all')"
        data-test="selection-bar-all"
        @click="selection.selectAll()"
      />
    </template>
  </v-app-bar>
</template>

<style scoped>
.selection-bar {
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.selection-bar :deep(.v-toolbar__prepend),
.selection-bar :deep(.v-toolbar__append) {
  margin-inline: 8px;
}
.selection-bar__count {
  font-family: var(--hb-font-heading);
  font-size: 17px;
  font-weight: 700;
}
</style>
