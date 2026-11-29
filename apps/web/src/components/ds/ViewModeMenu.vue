<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts" generic="T extends string">
// Sélecteur du mode d'affichage (P5c.2, V14 ; refonte §4) : sur grand écran,
// contrôle segmenté d'icônes (Grille / Mur / Liste / Tableau, chacune nommée
// pour les lecteurs d'écran) ; sur mobile, une icône qui ouvre le menu.
import { msCheck } from '../symbols';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import SegmentedControl from './SegmentedControl.vue';
import type { ViewModeOption } from './types';

const props = defineProps<{
  options: ViewModeOption<T>[];
  /** Libellé accessible du menu (« Affichage »). */
  label: string;
  /** Préfixe des `data-test` : `<testId>-menu`, puis `view-<mode>` pour chaque entrée. */
  testId: string;
}>();
const model = defineModel<T>({ required: true });
const { mdAndUp } = useDisplay();
const { t } = useI18n();
const accessibleLabel = computed(() =>
  t('common.labelled_value', { label: props.label, value: current.value?.label ?? '' }),
);
const choose = (option: ViewModeOption<T>) => {
  model.value = option.value;
};
const current = computed(
  () => props.options.find((option) => option.value === model.value) ?? props.options[0],
);
</script>

<template>
  <SegmentedControl
    v-if="mdAndUp"
    v-model="model"
    :options="
      options.map((option) => ({
        value: option.value,
        icon: option.icon,
        ariaLabel: option.label,
        dataTest: `view-${option.value}`,
      }))
    "
    :aria-label="label"
    :data-test="`${testId}-menu`"
  />
  <v-menu v-else location="bottom end">
    <template #activator="{ props: menuProps }">
      <v-btn
        v-bind="menuProps"
        :icon="current?.icon"
        variant="text"
        size="small"
        :aria-label="accessibleLabel"
        :title="current?.label"
        :data-test="`${testId}-menu`"
      />
    </template>
    <v-list density="compact" :selected="[model]" color="service-text" :aria-label="label">
      <v-list-subheader>{{ label }}</v-list-subheader>
      <v-list-item
        v-for="option in options"
        :key="option.value"
        :value="option.value"
        :prepend-icon="option.icon"
        :title="option.label"
        :data-test="`view-${option.value}`"
        @click="choose(option)"
      >
        <template v-if="option.value === model" #append>
          <v-icon :icon="msCheck" size="small" />
        </template>
      </v-list-item>
    </v-list>
  </v-menu>
</template>
