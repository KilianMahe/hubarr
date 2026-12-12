<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Réglages TrueNAS (admins) : seuils de la notification « processeur ou
// mémoire au-dessus du seuil » (pourcentages, durée continue avant l'envoi)
// et interfaces réseau affichées (les autres sont masquées de la page et du
// cumul réseau de l'historique) ; avec l'effacement des erreurs ZFS activé
// (#456), adresse et token de l'API posée sur le NAS (token jamais réaffiché :
// vide, il est conservé), avec « Tester ».
import type { TrueNasClearApiTest, TrueNasClearErrorsState, TrueNasSettings } from '@hubarr/shared';
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { apiErrorText } from '../../app/api/error-text';
import { useNotifyStore } from '../../app/stores/notify';
import PasswordField from '../../components/PasswordField.vue';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import {
  useTrueNasClearApi,
  useTrueNasClearApiSave,
  useTrueNasClearApiTest,
  useTrueNasSettingsSave,
} from './truenas-api';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{
  settings: TrueNasSettings;
  interfaces: string[];
  clearErrors: TrueNasClearErrorsState;
}>();
const { t } = useI18n();
const notify = useNotifyStore();
const save = useTrueNasSettingsSave();

/** Exemple d'adresse (une URL, pas un texte à traduire). */
const URL_PLACEHOLDER = 'http://192.168.1.10:8000';
const clearShown = computed(() => props.clearErrors !== 'off');
const clearApi = useTrueNasClearApi(() => open.value && clearShown.value);
const clearSave = useTrueNasClearApiSave();
const clearTest = useTrueNasClearApiTest();
const saving = computed(() => save.isPending.value || clearSave.isPending.value);
const clearForm = reactive({ url: '', token: '', tokenCleared: false });
const testResult = ref<TrueNasClearApiTest | null>(null);
function resetClearForm(): void {
  Object.assign(clearForm, { url: clearApi.data.value?.url ?? '', token: '', tokenCleared: false });
  testResult.value = null;
}
watch(() => clearApi.data.value, resetClearForm);
const hasToken = computed(() => clearApi.data.value?.hasToken === true && !clearForm.tokenCleared);
const isHttpUrl = (value: string) => {
  if (value === '') return true;
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};
const urlRule = (value: string) => isHttpUrl(value.trim()) || t('truenas.clear_api.url_invalid');
const clearDirty = computed(
  () =>
    clearShown.value &&
    clearApi.data.value !== undefined &&
    (clearForm.url.trim() !== clearApi.data.value.url ||
      clearForm.token.trim() !== '' ||
      clearForm.tokenCleared),
);
function clearToken(): void {
  clearForm.token = '';
  clearForm.tokenCleared = true;
}
async function testClearApi(): Promise<void> {
  testResult.value = null;
  try {
    testResult.value = await clearTest.mutateAsync({
      url: clearForm.url.trim(),
      ...(clearForm.tokenCleared ? {} : { token: clearForm.token.trim() }),
    });
  } catch (error) {
    notify.error('common.labels.text', { text: apiErrorText(error, t, 'error.generic.message') });
  }
}

const form = reactive<TrueNasSettings>({
  ...props.settings,
  hiddenInterfaces: [...props.settings.hiddenInterfaces],
});
watch(open, (value) => {
  if (!value) return;
  Object.assign(form, {
    ...props.settings,
    hiddenInterfaces: [...props.settings.hiddenInterfaces],
  });
  resetClearForm();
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
    inRange(form.minutes, 1, 120) &&
    isHttpUrl(clearForm.url.trim()),
);

async function submit(): Promise<void> {
  if (!valid.value) return;
  try {
    await save.mutateAsync({ ...form });
    if (clearDirty.value)
      await clearSave.mutateAsync({
        url: clearForm.url.trim(),
        ...(clearForm.tokenCleared
          ? { clearToken: true }
          : clearForm.token.trim() === ''
            ? {}
            : { token: clearForm.token.trim() }),
      });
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
          :data-interface-toggle="name"
          @update:model-value="(value) => toggleInterface(name, value === true)"
        />
      </template>
      <section v-if="clearShown" class="mt-6" data-test="truenas-clear-api">
        <h3 class="text-title-small mb-1">{{ t('truenas.clear_api.title') }}</h3>
        <p class="text-body-small text-muted mb-3">{{ t('truenas.clear_api.description') }}</p>
        <v-text-field
          v-model="clearForm.url"
          :label="t('truenas.clear_api.url')"
          :placeholder="URL_PLACEHOLDER"
          :rules="[urlRule]"
          spellcheck="false"
          autocapitalize="off"
          class="mb-2"
          data-test="truenas-clear-url"
        />
        <PasswordField
          v-model="clearForm.token"
          :label="t('truenas.clear_api.token')"
          :hint="hasToken ? t('admin.services.secret_saved') : undefined"
          persistent-hint
          autocomplete="off"
          data-test="truenas-clear-token"
        />
        <div class="d-flex flex-wrap align-center ga-2 mt-3">
          <v-btn
            variant="outlined"
            :loading="clearTest.isPending.value"
            data-test="truenas-clear-test"
            @click="testClearApi"
            >{{ t('admin.services.test') }}</v-btn
          >
          <v-btn
            v-if="hasToken"
            variant="text"
            data-test="truenas-clear-token-clear"
            @click="clearToken"
            >{{ t('truenas.clear_api.clear_token') }}</v-btn
          >
        </div>
        <v-alert
          v-if="testResult"
          :type="testResult.ok ? 'success' : 'error'"
          variant="tonal"
          density="compact"
          class="mt-3"
          role="status"
          data-test="truenas-clear-test-result"
          >{{ t(`truenas.clear_api.result.${testResult.category}`) }}</v-alert
        >
      </section>
    </v-form>
    <template #actions>
      <v-btn variant="text" @click="open = false">{{ t('common.action.cancel') }}</v-btn>
      <v-btn
        type="submit"
        form="truenas-settings"
        color="primary"
        variant="flat"
        :disabled="!valid"
        :loading="saving"
        data-test="truenas-settings-save"
        >{{ t('common.action.save') }}</v-btn
      >
    </template>
  </ResponsiveDialog>
</template>
