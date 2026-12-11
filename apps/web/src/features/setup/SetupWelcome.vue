<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Étape 1 de l'assistant (`setup/welcome.html.twig`) : langue de l'instance,
// présentation de ce qu'offre Hubarr (ticket #331), puis le compte
// administrateur.
import { LOCALE_INFO, SUPPORTED_LOCALES, isLocale, type Locale } from '@hubarr/shared';
import {
  msDownload,
  msExplore,
  msLiveTv,
  msMonitorHeart,
  msPermMedia,
  msSubtitles,
} from '../../components/symbols';
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { api } from '../../app/api/client';
import { setLocale } from '../../app/plugins/i18n';
import { useNotifyStore } from '../../app/stores/notify';

const { t, locale } = useI18n();
const notify = useNotifyStore();
const saving = ref(false);

/** Grandes familles de Hubarr : titre et services concernés. */
const FEATURES = [
  { icon: msPermMedia, key: 'libraries' },
  { icon: msExplore, key: 'discovery' },
  { icon: msDownload, key: 'downloads' },
  { icon: msSubtitles, key: 'indexers' },
  { icon: msLiveTv, key: 'activity' },
  { icon: msMonitorHeart, key: 'monitoring' },
] as const;
// Chaque langue sous son nom natif, pour qu'on retrouve la sienne.
const languages = SUPPORTED_LOCALES.map((code) => ({
  value: code,
  title: LOCALE_INFO[code].nativeName,
}));

/** Langue gardée en session, puis promue langue de l'instance avec l'admin. */
async function changeLocale(value: string): Promise<void> {
  if (!isLocale(value)) return;
  const next: Locale = value;
  saving.value = true;
  try {
    await api.post('/api/setup/locale', { locale: next });
    await setLocale(next);
  } catch {
    notify.error('error.generic.message');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <v-card-text>
    <div class="d-flex justify-end">
      <v-select
        :model-value="locale"
        :items="languages"
        :label="t('setup.step.welcome.language_label')"
        :loading="saving"
        density="compact"
        hide-details
        variant="outlined"
        class="hb-setup-locale"
        data-test="setup-locale"
        @update:model-value="changeLocale"
      />
    </div>
    <div class="text-center py-6">
      <h1 class="text-headline-medium mb-2">{{ t('setup.step.welcome.title') }}</h1>
      <p class="hb-setup-lead text-body-large text-muted mx-auto">
        {{ t('setup.step.welcome.subtitle') }}
      </p>
    </div>
    <v-row density="compact">
      <v-col v-for="feature in FEATURES" :key="feature.key" cols="12" sm="6" md="4">
        <v-sheet
          color="surface-alt"
          class="hb-setup-feature d-flex ga-3 pa-3 h-100"
          :data-test="`setup-feature-${feature.key}`"
        >
          <v-icon :icon="feature.icon" color="primary" class="mt-1" />
          <div>
            <div class="text-label-large">
              {{ t(`setup.step.welcome.features.${feature.key}.title`) }}
            </div>
            <div class="text-body-small text-muted">
              {{ t(`setup.step.welcome.features.${feature.key}.text`) }}
            </div>
          </div>
        </v-sheet>
      </v-col>
    </v-row>
  </v-card-text>
  <v-divider />
  <v-card-actions class="justify-end pa-4">
    <v-btn
      :to="{ name: 'setup-admin' }"
      color="primary"
      variant="flat"
      size="large"
      data-test="setup-start"
      >{{ t('setup.step.welcome.cta') }}</v-btn
    >
  </v-card-actions>
</template>

<style scoped>
.hb-setup-locale {
  max-width: 180px;
}
.hb-setup-lead {
  max-width: 460px;
}
.hb-setup-feature {
  border-radius: var(--hb-radius-tile);
}
</style>
