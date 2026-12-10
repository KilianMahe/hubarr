<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Réglages de la page Hôte (admins) : seuils de la notification « Alerte de
// l'hôte » (processeur, mémoire et température au-dessus du seuil pendant la
// durée choisie ; volume plein) et interfaces réseau affichées (les autres
// sont masquées de la page et du cumul réseau de l'historique).
import type { HostSettings } from '@hubarr/shared';
import { computed, reactive, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { apiErrorText } from '../../app/api/error-text';
import { useNotifyStore } from '../../app/stores/notify';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import { useHostSettingsSave } from './host-api';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{ settings: HostSettings; interfaces: string[] }>();
const { t } = useI18n();
const notify = useNotifyStore();
const save = useHostSettingsSave();

const copy = (): HostSettings => ({
  ...props.settings,
  hiddenInterfaces: [...props.settings.hiddenInterfaces],
});
const form = reactive<HostSettings>(copy());
watch(open, (value) => {
  if (value) Object.assign(form, copy());
});
/** Case cochée = interface affichée. */
function toggleInterface(name: string, shown: boolean): void {
  form.hiddenInterfaces = shown
    ? form.hiddenInterfaces.filter((item) => item !== name)
    : [...new Set([...form.hiddenInterfaces, name])];
}

/** Champs numériques : bornes du schéma partagé. */
const FIELDS = [
  { key: 'cpuPercent', min: 50, max: 100, suffix: '%' },
  { key: 'memoryPercent', min: 50, max: 100, suffix: '%' },
  { key: 'temperature', min: 40, max: 110, suffix: '°C' },
  { key: 'minutes', min: 1, max: 120, suffix: null },
  { key: 'diskPercent', min: 50, max: 99, suffix: '%' },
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
    notify.success('host.settings.saved');
    open.value = false;
  } catch (error) {
    notify.error('common.labels.text', { text: apiErrorText(error, t, 'error.generic.message') });
  }
}
</script>

<template>
  <ResponsiveDialog v-model="open" :title="t('host.settings.title')">
    <p class="text-body-medium text-muted mb-4">{{ t('host.settings.description') }}</p>
    <v-form id="host-settings" @submit.prevent="submit">
      <v-text-field
        v-for="field in FIELDS"
        :key="field.key"
        v-model.number="form[field.key]"
        type="number"
        :min="field.min"
        :max="field.max"
        :label="t(`host.settings.${field.key}`)"
        :hint="field.key === 'minutes' ? t('truenas.settings.minutes_hint') : undefined"
        :persistent-hint="field.key === 'minutes'"
        :suffix="field.suffix ?? t('truenas.settings.minutes_unit')"
        :rules="[between(field.min, field.max)]"
        :class="field.key === 'minutes' ? 'mb-4' : 'mb-2'"
        :data-test="`host-setting-${field.key}`"
      />
      <template v-if="interfaces.length > 0">
        <h3 class="text-title-small mt-6 mb-1">{{ t('truenas.settings.interfaces') }}</h3>
        <p class="text-body-small text-muted mb-1">{{ t('truenas.settings.interfaces_hint') }}</p>
        <v-checkbox
          v-for="name in interfaces"
          :key="name"
          :model-value="!form.hiddenInterfaces.includes(name)"
          :label="name"
          color="primary"
          density="compact"
          hide-details
          :data-interface-toggle="name"
          @update:model-value="(value) => toggleInterface(name, value === true)"
        />
      </template>
    </v-form>
    <template #actions>
      <v-btn variant="text" @click="open = false">{{ t('common.action.cancel') }}</v-btn>
      <v-btn
        type="submit"
        form="host-settings"
        color="primary"
        variant="flat"
        :disabled="!valid"
        :loading="save.isPending.value"
        data-test="host-settings-save"
        >{{ t('common.action.save') }}</v-btn
      >
    </template>
  </ResponsiveDialog>
</template>
