<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Section « Monitoring » des paramètres (groupe Automatisations, lot 13),
// réglage global : intervalle des sondes, durée d'indisponibilité avant la
// notification « service injoignable », et vérification des mises à jour sur
// GitHub (désactivée : aucun appel sortant), seuil de la notification
// « stockage bientôt plein » (lot 38). La page Monitoring y mène.
import type { MonitoringSettings } from '@hubarr/shared';
import { computed, reactive, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { apiErrorText } from '../../app/api/error-text';
import { useNotifyStore } from '../../app/stores/notify';
import SettingRow from '../../components/ds/SettingRow.vue';
import SettingsCard from '../../components/ds/SettingsCard.vue';
import { msMonitorHeart } from '../../components/symbols';
import SettingsSectionHead from '../settings/SettingsSectionHead.vue';
import { useMonitoringSettings, useMonitoringSettingsSave } from './monitoring-api';

const { t } = useI18n();
const notify = useNotifyStore();
const query = useMonitoringSettings();
const save = useMonitoringSettingsSave();

const form = reactive<MonitoringSettings>({
  intervalSeconds: 60,
  downAfterMinutes: 5,
  githubUpdates: false,
  storageAlertDays: 30,
});
watch(
  () => query.data.value,
  (settings) => {
    if (settings !== undefined) Object.assign(form, settings);
  },
  { immediate: true },
);

const inRange = (value: unknown, min: number, max: number) =>
  Number.isInteger(Number(value)) && Number(value) >= min && Number(value) <= max;
const valid = computed(
  () =>
    inRange(form.intervalSeconds, 30, 3600) &&
    inRange(form.downAfterMinutes, 1, 240) &&
    inRange(form.storageAlertDays, 1, 365),
);
const dirty = computed(() => {
  const saved = query.data.value;
  return (
    saved !== undefined &&
    (form.intervalSeconds !== saved.intervalSeconds ||
      form.downAfterMinutes !== saved.downAfterMinutes ||
      form.githubUpdates !== saved.githubUpdates ||
      form.storageAlertDays !== saved.storageAlertDays)
  );
});

const between = (min: number, max: number) => (value: unknown) =>
  inRange(value, min, max) || t('monitoring.settings.range_error', { min, max });

async function submit(): Promise<void> {
  if (!valid.value) return;
  try {
    await save.mutateAsync({
      intervalSeconds: form.intervalSeconds,
      downAfterMinutes: form.downAfterMinutes,
      githubUpdates: form.githubUpdates,
      storageAlertDays: form.storageAlertDays,
    });
    notify.success('monitoring.settings.saved');
  } catch (error) {
    notify.error('common.labels.text', { text: apiErrorText(error, t, 'error.generic.message') });
  }
}
</script>

<template>
  <section id="section-monitoring" data-section="monitoring">
    <SettingsSectionHead
      :title="t('monitoring.settings.title')"
      :description="t('monitoring.settings.description')"
    />

    <v-progress-linear v-if="query.isPending.value" indeterminate color="primary" />
    <v-alert v-else-if="query.isError.value" type="error" variant="tonal">{{
      t('error.generic.message')
    }}</v-alert>
    <v-form v-else class="hb-stack" @submit.prevent="submit">
      <SettingsCard :title="t('monitoring.settings.checks_title')" :icon="msMonitorHeart">
        <SettingRow
          v-slot="{ labelId, helpId }"
          :title="t('monitoring.settings.interval')"
          :help="t('monitoring.settings.interval_hint')"
        >
          <v-text-field
            v-model.number="form.intervalSeconds"
            type="number"
            :min="30"
            :max="3600"
            :aria-labelledby="labelId"
            :aria-describedby="helpId"
            :suffix="t('monitoring.settings.seconds')"
            :rules="[between(30, 3600)]"
            density="compact"
            data-test="monitoring-interval"
            data-setting="monitoring-interval"
          />
        </SettingRow>
        <SettingRow
          v-slot="{ labelId, helpId }"
          :title="t('monitoring.settings.down_after')"
          :help="t('monitoring.settings.down_after_hint')"
        >
          <v-text-field
            v-model.number="form.downAfterMinutes"
            type="number"
            :min="1"
            :max="240"
            :aria-labelledby="labelId"
            :aria-describedby="helpId"
            :suffix="t('monitoring.settings.minutes')"
            :rules="[between(1, 240)]"
            density="compact"
            data-test="monitoring-down-after"
            data-setting="monitoring-down-after"
          />
        </SettingRow>
        <SettingRow
          v-slot="{ labelId, helpId }"
          :title="t('monitoring.settings.storage_alert')"
          :help="t('monitoring.settings.storage_alert_hint')"
        >
          <v-text-field
            v-model.number="form.storageAlertDays"
            type="number"
            :min="1"
            :max="365"
            :aria-labelledby="labelId"
            :aria-describedby="helpId"
            :suffix="t('monitoring.settings.days')"
            :rules="[between(1, 365)]"
            density="compact"
            data-test="monitoring-storage-alert"
            data-setting="monitoring-storage-alert"
          />
        </SettingRow>
        <SettingRow
          v-slot="{ labelId, helpId }"
          :title="t('monitoring.settings.github')"
          :help="t('monitoring.settings.github_hint')"
          inline
        >
          <v-switch
            v-model="form.githubUpdates"
            :aria-labelledby="labelId"
            :aria-describedby="helpId"
            hide-details
            data-test="monitoring-github"
            data-setting="monitoring-github"
          />
        </SettingRow>
      </SettingsCard>
      <div class="d-flex justify-end">
        <v-btn
          type="submit"
          color="primary"
          variant="flat"
          :disabled="!dirty || !valid"
          :loading="save.isPending.value"
          data-test="monitoring-settings-save"
          >{{ t('common.action.save') }}</v-btn
        >
      </div>
    </v-form>
  </section>
</template>
