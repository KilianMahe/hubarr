<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Étape 3 de l'assistant (ticket #331) : connexion des services, avec la
// section « Services externes » des paramètres telle quelle (URL, clé, test
// avant enregistrement, plusieurs instances Radarr/Sonarr/Lidarr). Étape
// facultative : « Passer » tant qu'aucun service n'est connecté.
import { isInstanceType, SERVICE_IDS } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import ServicesSection from '../settings/ServicesSection.vue';
import { SETTINGS_KEY, fetchSettings } from '../settings/settings-api';
import { stepOf } from './setup-steps';

const { t } = useI18n();

const settings = useQuery({
  queryKey: SETTINGS_KEY,
  queryFn: ({ signal }) => fetchSettings(signal),
});

/** Au moins un service enregistré (instance comprise). */
const anyConnected = computed(() => {
  const data = settings.data.value;
  if (data === undefined) return false;
  return SERVICE_IDS.some((id) =>
    isInstanceType(id) ? data.instances[id].length > 0 : data.services[id].saved,
  );
});
</script>

<template>
  <v-card-text>
    <div class="text-label-large text-muted">{{ t('setup.eyebrow', stepOf('services')) }}</div>
    <h1 class="text-headline-small mb-1">{{ t('setup.step.services.title') }}</h1>
    <p class="text-body-medium text-muted mb-6">{{ t('setup.step.services.subtitle') }}</p>

    <v-alert v-if="settings.isError.value" type="error" variant="tonal">
      {{ t('error.generic.message') }}
    </v-alert>
    <v-progress-linear v-else-if="settings.data.value === undefined" indeterminate />
    <ServicesSection v-else :settings="settings.data.value" embedded />
  </v-card-text>
  <v-divider />
  <v-card-actions class="justify-end pa-4">
    <v-btn
      :to="{ name: 'setup-preferences' }"
      :variant="anyConnected ? 'flat' : 'text'"
      :color="anyConnected ? 'primary' : undefined"
      size="large"
      data-test="setup-services-next"
      >{{ t(anyConnected ? 'setup.step.next' : 'setup.step.services.skip') }}</v-btn
    >
  </v-card-actions>
</template>
