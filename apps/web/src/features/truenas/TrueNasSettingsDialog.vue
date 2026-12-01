<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Réglages TrueNAS (admins) : seuils de la notification « processeur ou
// mémoire au-dessus du seuil » (pourcentages, durée continue avant l'envoi)
// et interfaces réseau affichées (les autres sont masquées de la page et du
// cumul réseau de l'historique).
import type { TrueNasSettings } from '@hubarr/shared';
import { computed, reactive, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { apiErrorText } from '../../app/api/error-text';
import { useNotifyStore } from '../../app/stores/notify';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import { useTrueNasSettingsSave } from './truenas-api';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{ settings: TrueNasSettings; interfaces: string[] }>();
const { t } = useI18n();
const notify = useNotifyStore();
const save = useTrueNasSettingsSave();

const form = reactive<TrueNasSettings>({
  ...props.settings,
  hiddenInterfaces: [...props.settings.hiddenInterfaces],
});
watch(open, (value) => {
  if (value)
    Object.assign(form, {
      ...props.settings,
      hiddenInterfaces: [...props.settings.hiddenInterfaces],
    });
});
/** Case cochée = interface affichée. */
function toggleInterface(name: string, shown: boolean): void {
  form.hiddenInterfaces = shown
    ? form.hiddenInterfaces.filter((item) => item !== name)
    : [...new Set([...form.hiddenInterfaces, name])];
}
const inRange = (value: unknown, min: number, max: number) =>
  Number.isInteger(value) && Number(value) >= min && Number(value) <= max;
const between = (min: number, max: number) => (value: unknown) =>
  inRange(Number(value), min, max) || t('truenas.settings.range_error', { min, max });
const valid = computed(
  () =>
    inRange(form.cpuPercent, 50, 100) &&
    inRange(form.memoryPercent, 50, 100) &&
    inRange(form.minutes, 1, 120),
);

async function submit(): Promise<void> {
  if (!valid.value) return;
  try {
    await save.mutateAsync({ ...form });
    notify.success('truenas.settings.saved');
    open.value = false;
  } catch (error) {
    notify.error('common.labels.text', { text: apiErrorText(error, t, 'error.generic.message') });
  }
}
</script>

<template>
  <ResponsiveDialog v-model="open" :title="t('truenas.settings.title')">
    <p class="text-body-medium text-muted mb-4">{{ t('truenas.settings.description') }}</p>
    <v-form id="truenas-settings" @submit.prevent="submit">
      <v-text-field
        v-model.number="form.cpuPercent"
        type="number"
        :min="50"
        :max="100"
        :label="t('truenas.settings.cpu')"
        suffix="%"
        :rules="[between(50, 100)]"
        class="mb-2"
        data-test="truenas-cpu-threshold"
      />
      <v-text-field
        v-model.number="form.memoryPercent"
        type="number"
        :min="50"
        :max="100"
        :label="t('truenas.settings.memory')"
        suffix="%"
        :rules="[between(50, 100)]"
        class="mb-2"
        data-test="truenas-memory-threshold"
      />
      <v-text-field
        v-model.number="form.minutes"
        type="number"
        :min="1"
        :max="120"
        :label="t('truenas.settings.minutes')"
        :hint="t('truenas.settings.minutes_hint')"
        persistent-hint
        :suffix="t('truenas.settings.minutes_unit')"
        :rules="[between(1, 120)]"
        data-test="truenas-minutes"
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
          class="mono"
          :data-interface-toggle="name"
          @update:model-value="(value) => toggleInterface(name, value === true)"
        />
      </template>
    </v-form>
    <template #actions>
      <v-btn variant="text" @click="open = false">{{ t('common.action.cancel') }}</v-btn>
      <v-btn
        type="submit"
        form="truenas-settings"
        color="primary"
        variant="flat"
        :disabled="!valid"
        :loading="save.isPending.value"
        data-test="truenas-settings-save"
        >{{ t('common.action.save') }}</v-btn
      >
    </template>
  </ResponsiveDialog>
</template>
