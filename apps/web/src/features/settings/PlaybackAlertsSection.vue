<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Section « Alertes de lecture » (`section-playback-alerts`, lot 34), réglage
// global : trois règles sur les lectures en cours (Plex, Emby, Jellyfin,
// Tautulli, Tracearr, une lecture comptée une fois) — transcodages
// simultanés, bande passante totale, fichier 4K transcodé —, notifiées par
// l'événement « Alerte de lecture ». Le dernier relevé du sondeur s'affiche ;
// « Vérifier maintenant » en lance un, même sans règle active.
import {
  PLAYBACK_BANDWIDTH_MAX_MBPS,
  PLAYBACK_TRANSCODES_MAX,
  SERVICE_SETTINGS,
  playbackAlertsResponseSchema,
  type PlaybackAlertSettings,
  type PlaybackAlertsResponse,
} from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { api } from '../../app/api/client';
import { apiErrorText } from '../../app/api/error-text';
import { useFormat } from '../../app/format';
import { useNotifyStore } from '../../app/stores/notify';
import { msRefresh } from '../../components/symbols';

const PLAYBACK_ALERTS_KEY = ['admin', 'settings', 'playback-alerts'] as const;
const URL = '/api/admin/settings/playback-alerts';
const { t, n } = useI18n();
const format = useFormat();
const notify = useNotifyStore();
const queryClient = useQueryClient();

const query = useQuery({
  queryKey: PLAYBACK_ALERTS_KEY,
  queryFn: ({ signal }) => api.get(URL, playbackAlertsResponseSchema, signal),
});

const form = reactive<PlaybackAlertSettings>({
  transcodesEnabled: false,
  transcodesMax: 3,
  bandwidthEnabled: false,
  bandwidthMaxMbps: 100,
  transcode4kEnabled: false,
});
const saved = ref<PlaybackAlertSettings | null>(null);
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
  inRange(Number(value), min, max) || t('admin.playback_alerts.range_error', { min, max });
const valid = computed(
  () =>
    inRange(form.transcodesMax, 1, PLAYBACK_TRANSCODES_MAX) &&
    inRange(form.bandwidthMaxMbps, 1, PLAYBACK_BANDWIDTH_MAX_MBPS),
);
const dirty = computed(() => {
  const s = saved.value;
  return (
    s !== null &&
    (Object.keys(form) as (keyof PlaybackAlertSettings)[]).some((key) => form[key] !== s[key])
  );
});

const snapshot = computed(() => query.data.value?.snapshot ?? null);
const sources = computed(() =>
  (snapshot.value?.sources ?? []).map((id) => SERVICE_SETTINGS[id].label).join(', '),
);

const onError = (error: unknown) => {
  notify.error('common.labels.text', { text: apiErrorText(error, t, 'error.generic.message') });
};
const store = (data: PlaybackAlertsResponse) => {
  queryClient.setQueryData(PLAYBACK_ALERTS_KEY, data);
};

const save = useMutation({
  mutationFn: () => api.post(URL, { ...form }, playbackAlertsResponseSchema),
  onSuccess: (data) => {
    store(data);
    notify.success('admin.playback_alerts.saved');
  },
  onError,
});
const check = useMutation({
  mutationFn: () => api.post(`${URL}/check`, {}, playbackAlertsResponseSchema),
  onSuccess: (data) => {
    // Le relevé seul : les réglages en cours de saisie ne sont pas écrasés.
    queryClient.setQueryData(PLAYBACK_ALERTS_KEY, {
      settings: saved.value ?? data.settings,
      snapshot: data.snapshot,
    });
    notify.success('admin.playback_alerts.checked', undefined, { history: false });
  },
  onError,
});
</script>

<template>
  <section id="section-playback-alerts" data-section="playback-alerts">
    <h2 class="text-title-large mb-1">{{ t('admin.playback_alerts.title') }}</h2>
    <p class="text-body-medium text-muted mb-4">{{ t('admin.playback_alerts.description') }}</p>

    <v-progress-linear v-if="query.isPending.value" indeterminate color="primary" />
    <v-alert v-else-if="query.isError.value" type="error" variant="tonal">{{
      t('error.generic.message')
    }}</v-alert>
    <v-form v-else @submit.prevent="valid && save.mutate()">
      <v-card variant="outlined" class="mb-4">
        <v-card-text class="playback-rules">
          <div class="playback-rule">
            <v-switch
              v-model="form.transcodesEnabled"
              color="primary"
              :label="t('admin.playback_alerts.transcodes')"
              :hint="t('admin.playback_alerts.transcodes_hint')"
              persistent-hint
              inset
              data-test="playback-transcodes"
            />
            <v-text-field
              v-if="form.transcodesEnabled"
              v-model.number="form.transcodesMax"
              type="number"
              :min="1"
              :max="PLAYBACK_TRANSCODES_MAX"
              :label="t('admin.playback_alerts.transcodes_max')"
              :rules="[between(1, PLAYBACK_TRANSCODES_MAX)]"
              data-test="playback-transcodes-max"
            />
          </div>
          <div class="playback-rule">
            <v-switch
              v-model="form.bandwidthEnabled"
              color="primary"
              :label="t('admin.playback_alerts.bandwidth')"
              :hint="t('admin.playback_alerts.bandwidth_hint')"
              persistent-hint
              inset
              data-test="playback-bandwidth"
            />
            <v-text-field
              v-if="form.bandwidthEnabled"
              v-model.number="form.bandwidthMaxMbps"
              type="number"
              :min="1"
              :max="PLAYBACK_BANDWIDTH_MAX_MBPS"
              :label="t('admin.playback_alerts.bandwidth_max')"
              :suffix="t('admin.playback_alerts.mbps')"
              :rules="[between(1, PLAYBACK_BANDWIDTH_MAX_MBPS)]"
              data-test="playback-bandwidth-max"
            />
          </div>
          <v-switch
            v-model="form.transcode4kEnabled"
            color="primary"
            :label="t('admin.playback_alerts.transcode_4k')"
            :hint="t('admin.playback_alerts.transcode_4k_hint')"
            persistent-hint
            inset
            data-test="playback-4k"
          />
        </v-card-text>
      </v-card>

      <v-card variant="outlined" class="mb-4" data-test="playback-snapshot">
        <v-card-title class="text-title-small">{{
          t('admin.playback_alerts.snapshot.title')
        }}</v-card-title>
        <v-card-text v-if="snapshot === null" class="text-body-medium text-muted">{{
          t('admin.playback_alerts.snapshot.none')
        }}</v-card-text>
        <v-card-text v-else>
          <p class="text-body-medium mb-1" data-test="playback-snapshot-values">
            {{
              t('admin.playback_alerts.snapshot.values', {
                streams: snapshot.streams,
                transcodes: snapshot.transcodes,
                bandwidth: n(snapshot.bandwidthMbps, { maximumFractionDigits: 1 }),
                transcodes4k: snapshot.transcodes4k,
              })
            }}
          </p>
          <p class="text-body-small text-muted mb-0">
            {{
              snapshot.sources.length === 0
                ? t('admin.playback_alerts.snapshot.no_source', {
                    time: format.time(snapshot.at),
                  })
                : t('admin.playback_alerts.snapshot.sources', {
                    time: format.time(snapshot.at),
                    sources,
                  })
            }}
          </p>
          <div v-if="snapshot.breached.length > 0" class="d-flex flex-wrap ga-2 mt-2">
            <v-chip
              v-for="rule in snapshot.breached"
              :key="rule"
              color="warning"
              size="small"
              variant="tonal"
              data-test="playback-breached"
              >{{ t(`admin.playback_alerts.breached.${rule}`) }}</v-chip
            >
          </div>
        </v-card-text>
      </v-card>

      <div class="d-flex flex-wrap ga-2">
        <v-btn
          type="submit"
          color="primary"
          :disabled="!dirty || !valid"
          :loading="save.isPending.value"
          data-test="playback-save"
          >{{ t('common.action.save') }}</v-btn
        >
        <v-btn
          variant="tonal"
          :prepend-icon="msRefresh"
          :loading="check.isPending.value"
          data-test="playback-check"
          @click="check.mutate()"
          >{{ t('admin.playback_alerts.check') }}</v-btn
        >
      </div>
    </v-form>
  </section>
</template>

<style scoped>
.playback-rules {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
/* Interrupteur et seuil côte à côte sur desktop, l'un sous l'autre sur mobile. */
.playback-rule {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 12px 16px;
  align-items: start;
}
</style>
