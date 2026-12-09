<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Choix de la couleur de repère d'une instance (refonte, plan des écarts A1) :
// « Par défaut » (couleur calculée) ou une teinte de la palette fixe, en
// groupe de boutons radio accessibles au clavier.
import {
  INSTANCE_COLOR_IDS,
  INSTANCE_PALETTE,
  readableOn,
  type InstanceColorId,
} from '@hubarr/shared';
import { useI18n } from 'vue-i18n';
import { useHubarrTheme } from '../../app/theme/controller';
import { msCheck } from '../../components/symbols';

const model = defineModel<InstanceColorId | null>({ required: true });
defineProps<{ defaultColor: string }>();
const { t } = useI18n();
const theme = useHubarrTheme();
const swatch = (id: InstanceColorId) => INSTANCE_PALETTE[id][theme.dark.value ? 'dark' : 'light'];
</script>

<template>
  <fieldset class="color-picker" data-test="instance-color">
    <legend class="color-picker__legend">{{ t('admin.instances.field.color') }}</legend>
    <div class="color-picker__row" role="radiogroup" :aria-label="t('admin.instances.field.color')">
      <button
        type="button"
        role="radio"
        class="color-picker__swatch"
        :aria-checked="model === null"
        :aria-label="t('admin.instances.field.color_default')"
        :title="t('admin.instances.field.color_default')"
        :style="{ background: defaultColor, color: readableOn(defaultColor) }"
        data-test="instance-color-default"
        @click="model = null"
      >
        <v-icon v-if="model === null" :icon="msCheck" size="16" />
      </button>
      <span class="color-picker__sep" aria-hidden="true" />
      <button
        v-for="id in INSTANCE_COLOR_IDS"
        :key="id"
        type="button"
        role="radio"
        class="color-picker__swatch"
        :aria-checked="model === id"
        :aria-label="t(`admin.instances.color.${id}`)"
        :title="t(`admin.instances.color.${id}`)"
        :style="{ background: swatch(id), color: readableOn(swatch(id)) }"
        :data-test="`instance-color-${id}`"
        @click="model = id"
      >
        <v-icon v-if="model === id" :icon="msCheck" size="16" />
      </button>
    </div>
  </fieldset>
</template>

<style scoped>
.color-picker {
  margin: 12px 0 4px;
  padding: 0;
  border: 0;
}
.color-picker__legend {
  margin-bottom: 8px;
  color: rgb(var(--v-theme-muted));
  font-size: 0.8125rem;
}
.color-picker__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.color-picker__swatch {
  display: inline-grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border: 2px solid transparent;
  border-radius: 8px;
  cursor: pointer;
}
.color-picker__swatch[aria-checked='true'] {
  border-color: rgb(var(--v-theme-on-surface));
}
.color-picker__swatch:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}
.color-picker__sep {
  width: 1px;
  height: 20px;
  margin: 0 2px;
  background: rgba(var(--v-border-color), var(--v-border-opacity));
}
@media (max-width: 959px) {
  .color-picker__swatch {
    width: 40px;
    height: 40px;
  }
}
</style>
