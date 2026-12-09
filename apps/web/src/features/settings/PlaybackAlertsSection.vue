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
import SettingRow from '../../components/ds/SettingRow.vue';
import SettingsCard from '../../components/ds/SettingsCard.vue';
import { msLiveTv, msMonitorHeart, msRefresh } from '../../components/symbols';
import SettingsSectionHead from './SettingsSectionHead.vue';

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
    <SettingsSectionHead
      :title="t('admin.playback_alerts.title')"
      :description="t('admin.playback_alerts.description')"
    />

    <v-progress-linear v-if="query.isPending.value" indeterminate color="primary" />
    <v-alert v-else-if="query.isError.value" type="error" variant="tonal">{{
      t('error.generic.message')
    }}</v-alert>
    <v-form v-else class="hb-stack" @submit.prevent="valid && save.mutate()">
      <SettingsCard :title="t('admin.playback_alerts.rules_title')" :icon="msLiveTv">
        <SettingRow
          v-slot="{ labelId, helpId }"
          :title="t('admin.playback_alerts.transcodes')"
          :help="t('admin.playback_alerts.transcodes_hint')"
          inline
        >
          <v-switch
            v-model="form.transcodesEnabled"
            :aria-labelledby="labelId"
            :aria-describedby="helpId"
            hide-details
            data-test="playback-transcodes"
            data-setting="playback-transcodes"
          />
        </SettingRow>
        <SettingRow
          v-if="form.transcodesEnabled"
          v-slot="{ labelId }"
          :title="t('admin.playback_alerts.transcodes_max')"
        >
          <v-text-field
            v-model.number="form.transcodesMax"
            type="number"
            :min="1"
            :max="PLAYBACK_TRANSCODES_MAX"
            :aria-labelledby="labelId"
            :rules="[between(1, PLAYBACK_TRANSCODES_MAX)]"
            density="compact"
            data-test="playback-transcodes-max"
          />
        </SettingRow>
        <SettingRow
          v-slot="{ labelId, helpId }"
          :title="t('admin.playback_alerts.bandwidth')"
          :help="t('admin.playback_alerts.bandwidth_hint')"
          inline
        >
          <v-switch
            v-model="form.bandwidthEnabled"
            :aria-labelledby="labelId"
            :aria-describedby="helpId"
            hide-details
            data-test="playback-bandwidth"
            data-setting="playback-bandwidth"
          />
        </SettingRow>
        <SettingRow
          v-if="form.bandwidthEnabled"
          v-slot="{ labelId }"
          :title="t('admin.playback_alerts.bandwidth_max')"
        >
          <v-text-field
            v-model.number="form.bandwidthMaxMbps"
            type="number"
            :min="1"
            :max="PLAYBACK_BANDWIDTH_MAX_MBPS"
            :aria-labelledby="labelId"
            :suffix="t('admin.playback_alerts.mbps')"
            :rules="[between(1, PLAYBACK_BANDWIDTH_MAX_MBPS)]"
            density="compact"
            data-test="playback-bandwidth-max"
          />
        </SettingRow>
        <SettingRow
          v-slot="{ labelId, helpId }"
          :title="t('admin.playback_alerts.transcode_4k')"
          :help="t('admin.playback_alerts.transcode_4k_hint')"
          inline
        >
          <v-switch
            v-model="form.transcode4kEnabled"
            :aria-labelledby="labelId"
            :aria-describedby="helpId"
            hide-details
            data-test="playback-4k"
            data-setting="playback-4k"
          />
        </SettingRow>
      </SettingsCard>

      <SettingsCard
        :title="t('admin.playback_alerts.snapshot.title')"
        :icon="msMonitorHeart"
        data-test="playback-snapshot"
      >
        <p v-if="snapshot === null" class="playback-snapshot__text text-muted">
          {{ t('admin.playback_alerts.snapshot.none') }}
        </p>
        <div v-else class="playback-snapshot">
          <p class="playback-snapshot__text" data-test="playback-snapshot-values">
            {{
              t('admin.playback_alerts.snapshot.values', {
                streams: snapshot.streams,
                transcodes: snapshot.transcodes,
                bandwidth: n(snapshot.bandwidthMbps, { maximumFractionDigits: 1 }),
                transcodes4k: snapshot.transcodes4k,
              })
            }}
          </p>
          <p class="playback-snapshot__meta">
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
        </div>
      </SettingsCard>

      <div class="d-flex flex-wrap justify-end ga-2">
        <v-btn
          variant="tonal"
          color="primary"
          :prepend-icon="msRefresh"
          :loading="check.isPending.value"
          data-test="playback-check"
          @click="check.mutate()"
          >{{ t('admin.playback_alerts.check') }}</v-btn
        >
        <v-btn
          type="submit"
          color="primary"
          variant="flat"
          :disabled="!dirty || !valid"
          :loading="save.isPending.value"
          data-test="playback-save"
          >{{ t('common.action.save') }}</v-btn
        >
      </div>
    </v-form>
  </section>
</template>

<style scoped>
/* Dernier relevé : valeurs en chiffres tabulaires, sources en 13 px `muted`. */
.playback-snapshot {
  padding: 4px 0 14px;
}
.playback-snapshot__text {
  margin: 0 0 4px;
  font-size: 0.875rem;
  font-variant-numeric: tabular-nums;
}
p.playback-snapshot__text.text-muted {
  padding: 4px 0 14px;
}
.playback-snapshot__meta {
  margin: 0;
  color: rgb(var(--v-theme-muted));
  font-size: var(--hb-text-secondary);
}
</style>
