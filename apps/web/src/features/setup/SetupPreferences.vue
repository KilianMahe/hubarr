<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Étape 4 de l'assistant (ticket #331) : préférences de l'instance les plus
// utiles au départ (page d'accueil, fuseau, formats de date et d'heure),
// reprises de « Paramètres → Affichage » où tout le reste se règle. Le thème
// reste propre à chaque navigateur (bascule en haut de l'écran). Rien n'est
// enregistré si aucune valeur ne change.
import {
  DISPLAY_OPTIONS,
  displayOptionLabelKey,
  formatDate,
  formatTime,
  type SettingsResponse,
} from '@hubarr/shared';
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useNotifyStore } from '../../app/stores/notify';
import { useSessionStore } from '../../app/stores/session';
import { SETTINGS_KEY, fetchSettings, saveSettings } from '../settings/settings-api';
import { stepOf } from './setup-steps';

/** Préférences proposées par l'assistant, dans l'ordre d'affichage. */
const KEYS = [
  'display_home_page',
  'display_timezone',
  'display_date_format',
  'display_time_format',
] as const;
type PreferenceKey = (typeof KEYS)[number];

const { t } = useI18n();
const router = useRouter();
const notify = useNotifyStore();
const session = useSessionStore();
const queryClient = useQueryClient();

const settings = useQuery({
  queryKey: SETTINGS_KEY,
  queryFn: ({ signal }) => fetchSettings(signal),
});

const values = reactive<Record<PreferenceKey, string>>({
  display_home_page: DISPLAY_OPTIONS.display_home_page.default,
  display_timezone: DISPLAY_OPTIONS.display_timezone.default,
  display_date_format: DISPLAY_OPTIONS.display_date_format.default,
  display_time_format: DISPLAY_OPTIONS.display_time_format.default,
});
watch(
  () => settings.data.value,
  (data) => {
    if (data !== undefined) for (const key of KEYS) values[key] = data.display[key];
  },
  { immediate: true },
);

function itemsOf(key: 'display_home_page' | 'display_date_format' | 'display_time_format') {
  return DISPLAY_OPTIONS[key].options.map((value) => ({
    value,
    title: t(displayOptionLabelKey(key, value)),
  }));
}

const timezoneItems = computed(() => {
  const data = settings.data.value;
  if (data === undefined) return [];
  return [
    { value: '', title: t('admin.display.timezone.system', { timezone: data.systemTimezone }) },
    ...data.timezones.map((zone) => ({ value: zone, title: zone })),
  ];
});

/** « Aperçu : 21/04/2026 · 14:30 » selon les choix en cours. */
const preview = computed(() => {
  const prefs = {
    dateFormat: values.display_date_format,
    timeFormat: values.display_time_format,
    timezone:
      values.display_timezone === ''
        ? (settings.data.value?.systemTimezone ?? '')
        : values.display_timezone,
  };
  const now = new Date();
  return t('admin.display.preview', {
    value: `${formatDate(now, prefs) ?? ''} · ${formatTime(now, prefs) ?? ''}`,
  });
});

const saving = ref(false);

/** Préférences enregistrées : cache des paramètres, préférences du shell. */
function received(next: SettingsResponse): void {
  queryClient.setQueryData(SETTINGS_KEY, next);
  session.setPreferences({
    ...next.display,
    display_timezone:
      next.display.display_timezone === '' ? next.systemTimezone : next.display.display_timezone,
  });
}

async function next(): Promise<void> {
  const saved = settings.data.value;
  const changed = KEYS.filter((key) => saved !== undefined && values[key] !== saved.display[key]);
  if (changed.length > 0) {
    saving.value = true;
    try {
      received(
        await saveSettings({
          display: Object.fromEntries(changed.map((key) => [key, values[key]])),
        }),
      );
    } catch {
      notify.error('error.generic.message');
      return;
    } finally {
      saving.value = false;
    }
  }
  await router.push({ name: 'setup-done' });
}
</script>

<template>
  <v-form @submit.prevent="next">
    <v-card-text>
      <div class="text-label-large text-muted">
        {{ t('setup.eyebrow', stepOf('preferences')) }}
      </div>
      <h1 class="text-headline-small mb-1">{{ t('setup.step.preferences.title') }}</h1>
      <p class="text-body-medium text-muted mb-6">{{ t('setup.step.preferences.subtitle') }}</p>

      <v-alert v-if="settings.isError.value" type="error" variant="tonal">
        {{ t('error.generic.message') }}
      </v-alert>
      <v-progress-linear v-else-if="settings.data.value === undefined" indeterminate />
      <template v-else>
        <v-select
          v-model="values.display_home_page"
          :items="itemsOf('display_home_page')"
          :label="t(DISPLAY_OPTIONS.display_home_page.labelKey)"
          :hint="t('admin.display.home_page.help')"
          persistent-hint
          class="mb-4"
          data-test="setup-home-page"
        />
        <v-autocomplete
          v-model="values.display_timezone"
          :items="timezoneItems"
          :label="t(DISPLAY_OPTIONS.display_timezone.labelKey)"
          :hint="t('admin.display.timezone.help')"
          persistent-hint
          class="mb-4"
          data-test="setup-timezone"
        />
        <v-row>
          <v-col cols="12" sm="6">
            <v-select
              v-model="values.display_date_format"
              :items="itemsOf('display_date_format')"
              :label="t(DISPLAY_OPTIONS.display_date_format.labelKey)"
              hide-details
              data-test="setup-date-format"
            />
          </v-col>
          <v-col cols="12" sm="6">
            <v-select
              v-model="values.display_time_format"
              :items="itemsOf('display_time_format')"
              :label="t(DISPLAY_OPTIONS.display_time_format.labelKey)"
              hide-details
              data-test="setup-time-format"
            />
          </v-col>
        </v-row>
        <p class="text-body-small text-muted mt-2" data-test="setup-preview">{{ preview }}</p>
        <p class="text-body-small text-muted mt-4">{{ t('setup.step.preferences.later') }}</p>
      </template>
    </v-card-text>
    <v-divider />
    <v-card-actions class="justify-space-between pa-4">
      <v-btn :to="{ name: 'setup-services' }" variant="text">{{ t('setup.step.back') }}</v-btn>
      <v-btn
        type="submit"
        color="primary"
        variant="flat"
        size="large"
        :loading="saving"
        :disabled="settings.data.value === undefined"
        data-test="setup-preferences-next"
        >{{ t('setup.step.next') }}</v-btn
      >
    </v-card-actions>
  </v-form>
</template>
