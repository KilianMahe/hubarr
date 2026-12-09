<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Étape 5 de l'assistant (ticket #331) : récapitulatif des services connectés,
// puis l'Accueil ou les Paramètres (Utilisateurs, Notifications…).
import { isInstanceType, SERVICE_IDS, SERVICE_SETTINGS } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { msCheckCircleFill } from '../../components/symbols';
import ServiceLogo from '../settings/ServiceLogo.vue';
import { SETTINGS_KEY, fetchSettings } from '../settings/settings-api';
import { stepOf } from './setup-steps';

const { t } = useI18n();

const settings = useQuery({
  queryKey: SETTINGS_KEY,
  queryFn: ({ signal }) => fetchSettings(signal),
});

/** Services enregistrés, avec le nombre d'instances le cas échéant. */
const connected = computed(() => {
  const data = settings.data.value;
  if (data === undefined) return [];
  return SERVICE_IDS.flatMap((id) => {
    const count = isInstanceType(id) ? data.instances[id].length : data.services[id].saved ? 1 : 0;
    return count > 0 ? [{ id, label: SERVICE_SETTINGS[id].label, count }] : [];
  });
});
</script>

<template>
  <v-card-text class="text-center">
    <div class="text-label-large text-muted">{{ t('setup.eyebrow', stepOf('done')) }}</div>
    <v-icon :icon="msCheckCircleFill" color="success" size="56" class="my-4" />
    <h1 class="text-headline-small mb-1">{{ t('setup.step.done.title') }}</h1>
    <p class="hb-setup-done__lead text-body-medium text-muted mx-auto mb-6">
      {{ t('setup.step.done.subtitle') }}
    </p>

    <template v-if="settings.data.value !== undefined">
      <div class="text-label-large mb-3" data-test="setup-done-count">
        {{ t('setup.step.done.connected', { count: connected.length }) }}
      </div>
      <div v-if="connected.length > 0" class="d-flex flex-wrap justify-center ga-2">
        <v-chip
          v-for="service in connected"
          :key="service.id"
          :data-test="`setup-done-${service.id}`"
          variant="tonal"
        >
          <template #prepend>
            <ServiceLogo :service="service.id" :size="20" class="me-2" />
          </template>
          {{
            service.count > 1
              ? t('setup.step.done.instances', { service: service.label, count: service.count })
              : service.label
          }}
        </v-chip>
      </div>
      <p v-else class="text-body-medium text-muted">{{ t('setup.step.done.none') }}</p>
    </template>
  </v-card-text>
  <v-divider />
  <v-card-actions class="flex-wrap justify-space-between ga-2 pa-4">
    <v-btn :to="{ name: 'setup-preferences' }" variant="text">{{ t('setup.step.back') }}</v-btn>
    <div class="d-flex flex-wrap ga-2">
      <v-btn
        :to="{ name: 'settings' }"
        variant="outlined"
        size="large"
        data-test="setup-done-settings"
      >
        {{ t('setup.step.done.settings') }}
      </v-btn>
      <v-btn
        :to="{ name: 'home' }"
        color="primary"
        variant="flat"
        size="large"
        data-test="setup-done-home"
      >
        {{ t('setup.step.done.home') }}
      </v-btn>
    </div>
  </v-card-actions>
</template>

<style scoped>
.hb-setup-done__lead {
  max-width: 460px;
}
</style>
