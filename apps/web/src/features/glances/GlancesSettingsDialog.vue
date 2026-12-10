<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Réglages de la page Glances (admins) : nom affiché de la machine (Glances
// lancé dans un conteneur ne connaît que l'identifiant de ce conteneur) et
// interfaces réseau affichées (les autres sont masquées de la page et du
// cumul réseau de l'historique).
import type { GlancesSettings } from '@hubarr/shared';
import { reactive, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { apiErrorText } from '../../app/api/error-text';
import { useNotifyStore } from '../../app/stores/notify';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import { useGlancesSettingsSave } from './glances-api';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{ settings: GlancesSettings; interfaces: string[] }>();
const { t } = useI18n();
const notify = useNotifyStore();
const save = useGlancesSettingsSave();

const copy = (): GlancesSettings => ({
  ...props.settings,
  hiddenInterfaces: [...props.settings.hiddenInterfaces],
});
const form = reactive<GlancesSettings>(copy());
watch(open, (value) => {
  if (value) Object.assign(form, copy());
});
/** Case cochée = interface affichée. */
function toggleInterface(name: string, shown: boolean): void {
  form.hiddenInterfaces = shown
    ? form.hiddenInterfaces.filter((item) => item !== name)
    : [...new Set([...form.hiddenInterfaces, name])];
}
const nameRule = (value: unknown) =>
  (typeof value === 'string' ? value : '').trim().length <= 64 || t('glances.settings.name_error');

async function submit(): Promise<void> {
  if (form.name.trim().length > 64) return;
  try {
    await save.mutateAsync({ ...form, name: form.name.trim() });
    notify.success('glances.settings.saved');
    open.value = false;
  } catch (error) {
    notify.error('common.labels.text', { text: apiErrorText(error, t, 'error.generic.message') });
  }
}
</script>

<template>
  <ResponsiveDialog v-model="open" :title="t('glances.settings.title')">
    <v-form id="glances-settings" @submit.prevent="submit">
      <v-text-field
        v-model="form.name"
        :label="t('glances.settings.name')"
        :hint="t('glances.settings.name_hint')"
        persistent-hint
        :rules="[nameRule]"
        maxlength="64"
        clearable
        data-test="glances-setting-name"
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
        form="glances-settings"
        color="primary"
        variant="flat"
        :loading="save.isPending.value"
        data-test="glances-settings-save"
        >{{ t('common.action.save') }}</v-btn
      >
    </template>
  </ResponsiveDialog>
</template>
