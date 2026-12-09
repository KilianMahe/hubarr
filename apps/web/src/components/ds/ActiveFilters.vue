<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Filtres actifs d'une bibliothèque (design/cinema/DESIGN.md §4
// Films) : une puce supprimable par filtre (« Qualité : 1080p »), puis
// « Tout effacer ». Rien n'est affiché sans filtre.
import { useI18n } from 'vue-i18n';

defineProps<{ chips: { key: string; label: string }[] }>();
const emit = defineEmits<{ remove: [key: string]; clear: [] }>();
const { t } = useI18n();
</script>

<template>
  <div v-if="chips.length > 0" class="active-filters" data-test="active-filters">
    <v-chip
      v-for="chip in chips"
      :key="chip.key"
      size="small"
      variant="tonal"
      color="primary"
      closable
      :close-label="t('media.library.remove_filter', { filter: chip.label })"
      :data-test="`active-filter-${chip.key}`"
      @click:close="emit('remove', chip.key)"
      >{{ chip.label }}</v-chip
    >
    <v-btn variant="text" size="small" data-test="active-filters-clear" @click="emit('clear')">{{
      t('media.library.clear_filters')
    }}</v-btn>
  </div>
</template>

<style scoped>
.active-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
</style>
