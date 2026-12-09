<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Bouton flottant étendu d'une page sur mobile (design/cinema/DESIGN.md §3,
// `B2-Films` : « Filtrer · Trier ») : pilule de 48 px `pill` / `on-pill`,
// centrée au-dessus du dock (98 px du bas, `--hb-dock-space`), ombre des
// flottants. `count` : pastille du nombre de filtres actifs, reprise dans le
// nom accessible. La page réserve sa place sous le contenu (`.hb-page--fab`).
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps<{ icon: string; label: string; count?: number; testId?: string }>();
const emit = defineEmits<{ click: [] }>();
const { t } = useI18n();
const accessibleName = computed(() =>
  props.count
    ? t('common.labelled_value', { label: props.label, value: String(props.count) })
    : undefined,
);
</script>

<template>
  <button
    type="button"
    class="extended-fab"
    :aria-label="accessibleName"
    :data-test="testId ?? 'extended-fab'"
    @click="emit('click')"
  >
    <v-icon :icon="icon" size="20" />
    <span>{{ label }}</span>
    <span v-if="count" class="extended-fab__count num" aria-hidden="true">{{ count }}</span>
  </button>
</template>

<style scoped>
.extended-fab {
  position: fixed;
  bottom: var(--hb-dock-space);
  left: 50%;
  z-index: 1004;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  height: 48px;
  padding: 0 22px;
  border: 0;
  border-radius: 24px;
  background: rgb(var(--v-theme-pill));
  box-shadow: var(--hb-shadow-floating);
  color: rgb(var(--v-theme-on-pill));
  font: inherit;
  font-size: 0.875rem;
  font-weight: 700;
  white-space: nowrap;
  transform: translateX(-50%);
  cursor: pointer;
}
.extended-fab:focus-visible {
  outline-offset: 3px;
}
.extended-fab__count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  height: 22px;
  padding: 0 6px;
  border-radius: 11px;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-primary));
  font-size: 0.75rem;
}
</style>
