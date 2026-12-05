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
    <h2 class="text-title-large mb-1">{{ t('monitoring.settings.title') }}</h2>
    <p class="text-body-medium text-muted mb-4">{{ t('monitoring.settings.description') }}</p>

    <v-progress-linear v-if="query.isPending.value" indeterminate color="primary" />
    <v-alert v-else-if="query.isError.value" type="error" variant="tonal">{{
      t('error.generic.message')
    }}</v-alert>
    <v-form v-else @submit.prevent="submit">
      <v-card variant="outlined" class="mb-4">
        <v-card-text class="monitoring-settings-grid">
          <v-text-field
            v-model.number="form.intervalSeconds"
            type="number"
            :min="30"
            :max="3600"
            :label="t('monitoring.settings.interval')"
            :hint="t('monitoring.settings.interval_hint')"
            persistent-hint
            :suffix="t('monitoring.settings.seconds')"
            :rules="[between(30, 3600)]"
            data-test="monitoring-interval"
          />
          <v-text-field
            v-model.number="form.downAfterMinutes"
            type="number"
            :min="1"
            :max="240"
            :label="t('monitoring.settings.down_after')"
            :hint="t('monitoring.settings.down_after_hint')"
            persistent-hint
            :suffix="t('monitoring.settings.minutes')"
            :rules="[between(1, 240)]"
            data-test="monitoring-down-after"
          />
          <v-text-field
            v-model.number="form.storageAlertDays"
            type="number"
            :min="1"
            :max="365"
            :label="t('monitoring.settings.storage_alert')"
            :hint="t('monitoring.settings.storage_alert_hint')"
            persistent-hint
            :suffix="t('monitoring.settings.days')"
            :rules="[between(1, 365)]"
            data-test="monitoring-storage-alert"
          />
          <div class="monitoring-settings-grid__full">
            <v-switch
              v-model="form.githubUpdates"
              color="primary"
              :label="t('monitoring.settings.github')"
              :hint="t('monitoring.settings.github_hint')"
              persistent-hint
              inset
              data-test="monitoring-github"
            />
          </div>
        </v-card-text>
      </v-card>
      <v-btn
        type="submit"
        color="primary"
        :disabled="!dirty || !valid"
        :loading="save.isPending.value"
        data-test="monitoring-settings-save"
        >{{ t('common.action.save') }}</v-btn
      >
    </v-form>
  </section>
</template>

<style scoped>
.monitoring-settings-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 16px;
}
.monitoring-settings-grid__full {
  grid-column: 1 / -1;
}
</style>
