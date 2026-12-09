<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Section « Téléchargements bloqués » (`section-stalled`), réglage global :
// durée sans progression avant qu'un téléchargement apparaisse dans « À
// traiter » (et soit notifié), et remplacement automatique facultatif
// (supprimer + liste noire + nouvelle recherche, pour un téléchargement suivi
// par Radarr ou Sonarr), un délai supplémentaire après le seuil.
// « Vérifier maintenant » lance un passage du sondeur.
import {
  stalledSettingsResponseSchema,
  type StalledSettings,
  type StalledSettingsResponse,
} from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { api } from '../../app/api/client';
import { apiErrorText } from '../../app/api/error-text';
import { useNotifyStore } from '../../app/stores/notify';
import SettingRow from '../../components/ds/SettingRow.vue';
import SettingsCard from '../../components/ds/SettingsCard.vue';
import { msHourglassTop, msRefresh } from '../../components/symbols';
import SettingsSectionHead from './SettingsSectionHead.vue';

const STALLED_KEY = ['admin', 'settings', 'stalled'] as const;
const URL = '/api/admin/settings/stalled';
const { t } = useI18n();
const notify = useNotifyStore();
const queryClient = useQueryClient();

const query = useQuery({
  queryKey: STALLED_KEY,
  queryFn: ({ signal }) => api.get(URL, stalledSettingsResponseSchema, signal),
});

const form = reactive<StalledSettings>({
  thresholdMinutes: 30,
  autoAction: false,
  autoActionMinutes: 60,
});
const saved = ref<StalledSettings | null>(null);
watch(
  () => query.data.value?.settings,
  (settings) => {
    if (settings === undefined) return;
    saved.value = settings;
    Object.assign(form, settings);
  },
  { immediate: true },
);

const inRange = (value: unknown, min: number, max: number) =>
  Number.isInteger(value) && Number(value) >= min && Number(value) <= max;
const between = (min: number, max: number) => (value: unknown) =>
  inRange(Number(value), min, max) || t('admin.stalled.range_error', { min, max });
const valid = computed(
  () => inRange(form.thresholdMinutes, 1, 1440) && inRange(form.autoActionMinutes, 15, 1440),
);
const dirty = computed(() => {
  const s = saved.value;
  return (
    s !== null &&
    (form.thresholdMinutes !== s.thresholdMinutes ||
      form.autoAction !== s.autoAction ||
      form.autoActionMinutes !== s.autoActionMinutes)
  );
});

const onError = (error: unknown) => {
  notify.error('common.labels.text', { text: apiErrorText(error, t, 'error.generic.message') });
};
const store = (data: StalledSettingsResponse) => {
  queryClient.setQueryData(STALLED_KEY, data);
};

const save = useMutation({
  mutationFn: () => api.post(URL, { ...form }, stalledSettingsResponseSchema),
  onSuccess: (data) => {
    store(data);
    notify.success('admin.stalled.saved');
  },
  onError,
});
const check = useMutation({
  mutationFn: () => api.post(`${URL}/check`, {}, stalledSettingsResponseSchema),
  onSuccess: () => {
    notify.success('admin.stalled.checked', undefined, { history: false });
    void queryClient.invalidateQueries({ queryKey: ['dashboard', 'attention'] });
  },
  onError,
});
</script>

<template>
  <section id="section-stalled" data-section="stalled">
    <SettingsSectionHead
      :title="t('admin.stalled.title')"
      :description="t('admin.stalled.description')"
    />

    <v-progress-linear v-if="query.isPending.value" indeterminate color="primary" />
    <v-alert v-else-if="query.isError.value" type="error" variant="tonal">{{
      t('error.generic.message')
    }}</v-alert>
    <v-form v-else class="hb-stack" @submit.prevent="valid && save.mutate()">
      <SettingsCard :title="t('admin.stalled.rules_title')" :icon="msHourglassTop">
        <SettingRow
          v-slot="{ labelId, helpId }"
          :title="t('admin.stalled.threshold')"
          :help="t('admin.stalled.threshold_hint')"
        >
          <v-text-field
            v-model.number="form.thresholdMinutes"
            type="number"
            :min="1"
            :max="1440"
            :aria-labelledby="labelId"
            :aria-describedby="helpId"
            :suffix="t('admin.stalled.minutes')"
            :rules="[between(1, 1440)]"
            density="compact"
            data-test="stalled-threshold"
            data-setting="stalled-threshold"
          />
        </SettingRow>
        <SettingRow
          v-slot="{ labelId, helpId }"
          :title="t('admin.stalled.auto_action')"
          :help="t('admin.stalled.auto_action_hint')"
          inline
        >
          <v-switch
            v-model="form.autoAction"
            :aria-labelledby="labelId"
            :aria-describedby="helpId"
            hide-details
            data-test="stalled-auto"
            data-setting="stalled-auto"
          />
        </SettingRow>
        <SettingRow
          v-if="form.autoAction"
          v-slot="{ labelId, helpId }"
          :title="t('admin.stalled.auto_action_minutes')"
          :help="t('admin.stalled.auto_action_minutes_hint')"
        >
          <v-text-field
            v-model.number="form.autoActionMinutes"
            type="number"
            :min="15"
            :max="1440"
            :aria-labelledby="labelId"
            :aria-describedby="helpId"
            :suffix="t('admin.stalled.minutes')"
            :rules="[between(15, 1440)]"
            density="compact"
            data-test="stalled-auto-minutes"
          />
        </SettingRow>
      </SettingsCard>
      <div class="d-flex flex-wrap justify-end ga-2">
        <v-btn
          variant="tonal"
          color="primary"
          :prepend-icon="msRefresh"
          :loading="check.isPending.value"
          data-test="stalled-check"
          @click="check.mutate()"
          >{{ t('admin.stalled.check') }}</v-btn
        >
        <v-btn
          type="submit"
          color="primary"
          variant="flat"
          :disabled="!dirty || !valid"
          :loading="save.isPending.value"
          data-test="stalled-save"
          >{{ t('common.action.save') }}</v-btn
        >
      </div>
    </v-form>
  </section>
</template>
