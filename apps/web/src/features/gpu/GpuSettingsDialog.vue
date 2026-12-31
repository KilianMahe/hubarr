<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Réglages de la page Carte graphique (admins) : seuil de température et durée
// de la notification « Alerte de la carte graphique ».
import type { GpuSettings } from '@hubarr/shared';
import { computed, reactive, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { apiErrorText } from '../../app/api/error-text';
import { useNotifyStore } from '../../app/stores/notify';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import { useGpuSettingsSave } from './gpu-api';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{ settings: GpuSettings }>();
const { t } = useI18n();
const notify = useNotifyStore();
const save = useGpuSettingsSave();

const form = reactive<GpuSettings>({ ...props.settings });
watch(open, (value) => {
  if (value) Object.assign(form, props.settings);
});

/** Champs numériques : bornes du schéma partagé. */
const FIELDS = [
  { key: 'temperature', min: 40, max: 110, labelKey: 'gpu.temperature' },
  { key: 'minutes', min: 1, max: 120, labelKey: 'host.settings.minutes' },
] as const;
const inRange = (value: unknown, min: number, max: number) =>
  Number.isInteger(value) && Number(value) >= min && Number(value) <= max;
const between = (min: number, max: number) => (value: unknown) =>
  inRange(Number(value), min, max) || t('truenas.settings.range_error', { min, max });
const valid = computed(() =>
  FIELDS.every((field) => inRange(form[field.key], field.min, field.max)),
);

async function submit(): Promise<void> {
  if (!valid.value) return;
  try {
    await save.mutateAsync({ ...form });
    notify.success('gpu.settings.saved');
    open.value = false;
  } catch (error) {
    notify.error('common.labels.text', { text: apiErrorText(error, t, 'error.generic.message') });
  }
}
</script>

<template>
  <ResponsiveDialog v-model="open" :title="t('gpu.settings.title')">
    <p class="text-body-medium text-muted mb-4">{{ t('gpu.settings.description') }}</p>
    <v-form id="gpu-settings" @submit.prevent="submit">
      <v-text-field
        v-for="field in FIELDS"
        :key="field.key"
        v-model.number="form[field.key]"
        type="number"
        :min="field.min"
        :max="field.max"
        :label="t(field.labelKey)"
        :hint="field.key === 'minutes' ? t('truenas.settings.minutes_hint') : undefined"
        :persistent-hint="field.key === 'minutes'"
        :suffix="field.key === 'minutes' ? t('truenas.settings.minutes_unit') : '°C'"
        :rules="[between(field.min, field.max)]"
        class="mb-2"
        :data-test="`gpu-setting-${field.key}`"
      />
    </v-form>
    <template #actions>
      <v-btn variant="text" @click="open = false">{{ t('common.action.cancel') }}</v-btn>
      <v-btn
        type="submit"
        form="gpu-settings"
        color="primary"
        variant="flat"
        :disabled="!valid"
        :loading="save.isPending.value"
        data-test="gpu-settings-save"
        >{{ t('common.action.save') }}</v-btn
      >
    </template>
  </ResponsiveDialog>
</template>
