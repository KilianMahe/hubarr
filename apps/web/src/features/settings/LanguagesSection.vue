<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Section « Langues » (`section-languages`) : langue de Hubarr et des
// métadonnées TMDB, puis langue de l'interface de chaque service connecté
// (Radarr et Sonarr par instance, Prowlarr, Seerr). Un service injoignable est
// signalé sans bloquer les autres.
import {
  DEFAULT_LOCALE,
  LANGUAGES_SECTION_METADATA,
  LOCALE_INFO,
  SUPPORTED_LOCALES,
  displayOptionLabelKey,
  isLocale,
  languagesResponseSchema,
  languagesSaveResponseSchema,
  type LanguagesResponse,
  type LanguagesSaveRequest,
} from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { reactive, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { api } from '../../app/api/client';
import { arrLanguageName, languageNameFromCode } from '../../app/language-names';
import { setLocale } from '../../app/plugins/i18n';
import { useNotifyStore } from '../../app/stores/notify';
import { useSessionStore } from '../../app/stores/session';
import SettingRow from '../../components/ds/SettingRow.vue';
import SettingsCard from '../../components/ds/SettingsCard.vue';
import { msLan, msTranslate } from '../../components/symbols';
import { SETTINGS_KEY } from './settings-api';
import SettingsSectionHead from './SettingsSectionHead.vue';

const LANGUAGES_KEY = ['admin', 'settings', 'languages'] as const;
const { t, locale } = useI18n();
const notify = useNotifyStore();
const session = useSessionStore();
const queryClient = useQueryClient();

const languages = useQuery({
  queryKey: LANGUAGES_KEY,
  queryFn: ({ signal }) =>
    api.get('/api/admin/settings/languages', languagesResponseSchema, signal),
});

interface LanguagesForm {
  hubarrUi: string;
  hubarrMetadata: string;
  radarrUi: Record<string, number | null>;
  radarrInfo: Record<string, number | null>;
  sonarrUi: Record<string, number | null>;
  prowlarrUi: string | null;
  seerrUi: string | null;
}

const form = reactive<LanguagesForm>({
  hubarrUi: DEFAULT_LOCALE,
  hubarrMetadata: 'en-US',
  radarrUi: {},
  radarrInfo: {},
  sonarrUi: {},
  prowlarrUi: null,
  seerrUi: null,
});

function reset(data: LanguagesResponse): void {
  form.hubarrUi = data.hubarr.ui;
  form.hubarrMetadata = data.hubarr.metadata;
  form.radarrUi = Object.fromEntries(data.radarr.map((row) => [row.slug, row.current]));
  form.radarrInfo = Object.fromEntries(data.radarr.map((row) => [row.slug, row.currentInfo]));
  form.sonarrUi = Object.fromEntries(data.sonarr.map((row) => [row.slug, row.current]));
  form.prowlarrUi = data.prowlarr.current;
  form.seerrUi = data.seerr.current;
}
watch(
  () => languages.data.value,
  (data) => {
    if (data) reset(data);
  },
  { immediate: true },
);

/** Valeurs choisies seulement (un service injoignable n'envoie rien). */
function definedIds(map: Record<string, number | null>): Record<string, number> {
  return Object.fromEntries(
    Object.entries(map).filter((entry): entry is [string, number] => typeof entry[1] === 'number'),
  );
}

function request(data: LanguagesResponse): LanguagesSaveRequest {
  const reachable = (rows: { slug: string; error: boolean }[]) =>
    new Set(rows.filter((row) => !row.error).map((row) => row.slug));
  const radarr = reachable(data.radarr);
  const sonarr = reachable(data.sonarr);
  const only = (map: Record<string, number>, slugs: Set<string>) =>
    Object.fromEntries(Object.entries(map).filter(([slug]) => slugs.has(slug)));
  return {
    hubarrUi: form.hubarrUi,
    hubarrMetadata: form.hubarrMetadata,
    radarrUi: only(definedIds(form.radarrUi), radarr),
    radarrInfo: only(definedIds(form.radarrInfo), radarr),
    sonarrUi: only(definedIds(form.sonarrUi), sonarr),
    ...(data.prowlarr.configured && !data.prowlarr.error && form.prowlarrUi !== null
      ? { prowlarrUi: form.prowlarrUi }
      : {}),
    ...(data.seerr.configured && !data.seerr.error && form.seerrUi !== null
      ? { seerrUi: form.seerrUi }
      : {}),
  };
}

const save = useMutation({
  mutationFn: (data: LanguagesResponse) =>
    api.post('/api/admin/settings/languages/save', request(data), languagesSaveResponseSchema),
  onSuccess: async (result) => {
    if (result.failed.length === 0) notify.success('admin.languages.saved_success');
    else notify.error('admin.languages.partial_error', { services: result.failed.join(', ') });
    if (isLocale(result.locale)) {
      await setLocale(result.locale);
      session.setPreferences({
        ...session.preferences,
        display_language: result.locale,
        display_metadata_language: form.hubarrMetadata,
      });
    }
    await queryClient.invalidateQueries({ queryKey: LANGUAGES_KEY });
    await queryClient.invalidateQueries({ queryKey: SETTINGS_KEY, exact: true });
  },
  onError: () => {
    notify.error('error.generic.message');
  },
});

// Langues de Hubarr sous leur nom natif (comme l'assistant), pour qu'on
// retrouve la sienne. Celles des services : noms dans la langue de
// l'interface, quelle que soit leur source (codes de Prowlarr et Seerr ;
// noms anglais de Radarr et Sonarr).
const uiItems = SUPPORTED_LOCALES.map((value) => ({
  value,
  title: LOCALE_INFO[value].nativeName,
}));
const metadataItems = LANGUAGES_SECTION_METADATA.map((value) => ({
  value,
  title: t(displayOptionLabelKey('display_metadata_language', value)),
}));
const idItems = (available: { id: number; name: string }[]) =>
  available.map((row) => ({ value: row.id, title: arrLanguageName(row.name, locale.value, t) }));
const codeItems = (available: Record<string, string>) =>
  Object.entries(available).map(([value, title]) => ({
    value,
    title: languageNameFromCode(value, locale.value) ?? title,
  }));
</script>

<template>
  <section id="section-languages" data-section="languages">
    <SettingsSectionHead
      :title="t('admin.languages.tab_label')"
      :description="t('admin.languages.description')"
    />

    <v-progress-linear v-if="languages.isPending.value" indeterminate color="primary" />
    <v-alert v-else-if="languages.isError.value" type="error" variant="tonal">{{
      t('error.generic.message')
    }}</v-alert>
    <form
      v-else-if="languages.data.value"
      class="hb-stack"
      @submit.prevent="languages.data.value && save.mutate(languages.data.value)"
    >
      <SettingsCard :title="t('admin.languages.hubarr_section')" :icon="msTranslate">
        <SettingRow
          v-slot="{ labelId, helpId }"
          :title="t('admin.languages.hubarr_ui_label')"
          :help="t('admin.languages.hubarr_ui_help')"
        >
          <v-select
            v-model="form.hubarrUi"
            :items="uiItems"
            :aria-labelledby="labelId"
            :aria-describedby="helpId"
            density="compact"
            hide-details
            data-test="hubarr-ui"
            data-setting="hubarr-ui"
          />
        </SettingRow>
        <SettingRow
          v-slot="{ labelId, helpId }"
          :title="t('admin.languages.hubarr_metadata_label')"
          :help="t('admin.languages.hubarr_metadata_help')"
        >
          <v-select
            v-model="form.hubarrMetadata"
            :items="metadataItems"
            :aria-labelledby="labelId"
            :aria-describedby="helpId"
            density="compact"
            hide-details
            data-setting="hubarr-metadata"
          />
        </SettingRow>
      </SettingsCard>

      <SettingsCard
        :title="t('admin.languages.services_section')"
        :icon="msLan"
        :description="t('admin.languages.info_existing_items')"
        data-setting="services-languages"
      >
        <h4 class="hb-micro-label languages-family">Radarr</h4>
        <p v-if="languages.data.value.radarr.length === 0" class="languages-note">
          {{ t('admin.languages.not_configured') }}
        </p>
        <SettingRow
          v-for="row in languages.data.value.radarr"
          :key="row.slug"
          :title="row.name"
          :help="row.error ? undefined : t('admin.languages.radarr_info_help')"
          :data-language-row="`radarr:${row.slug}`"
        >
          <span v-if="row.error" class="text-error">{{ t('admin.languages.unreachable') }}</span>
          <div v-else class="languages-controls">
            <v-select
              :model-value="form.radarrUi[row.slug] ?? null"
              :items="idItems(row.available)"
              :label="t('admin.languages.radarr_ui_label')"
              density="compact"
              hide-details
              @update:model-value="(value: number | null) => (form.radarrUi[row.slug] = value)"
            />
            <v-select
              :model-value="form.radarrInfo[row.slug] ?? null"
              :items="idItems(row.available)"
              :label="t('admin.languages.radarr_info_label')"
              density="compact"
              hide-details
              @update:model-value="(value: number | null) => (form.radarrInfo[row.slug] = value)"
            />
          </div>
        </SettingRow>

        <h4 class="hb-micro-label languages-family">Sonarr</h4>
        <p v-if="languages.data.value.sonarr.length === 0" class="languages-note">
          {{ t('admin.languages.not_configured') }}
        </p>
        <SettingRow
          v-for="row in languages.data.value.sonarr"
          :key="row.slug"
          :title="row.name"
          :help="row.error ? undefined : t('admin.languages.sonarr_info_unavailable')"
          :data-language-row="`sonarr:${row.slug}`"
        >
          <span v-if="row.error" class="text-error">{{ t('admin.languages.unreachable') }}</span>
          <v-select
            v-else
            :model-value="form.sonarrUi[row.slug] ?? null"
            :items="idItems(row.available)"
            :label="t('admin.languages.sonarr_ui_label')"
            density="compact"
            hide-details
            @update:model-value="(value: number | null) => (form.sonarrUi[row.slug] = value)"
          />
        </SettingRow>

        <h4 class="hb-micro-label languages-family">{{ t('admin.languages.other_services') }}</h4>
        <SettingRow
          v-for="service in ['prowlarr', 'seerr'] as const"
          :key="service"
          :title="service === 'prowlarr' ? 'Prowlarr' : 'Seerr'"
          :help="
            service === 'seerr' && languages.data.value.seerr.configured
              ? t('admin.languages.info_jellyseerr_global')
              : undefined
          "
          :data-language-row="service"
        >
          <span v-if="!languages.data.value[service].configured" class="text-muted">
            {{ t('admin.languages.not_configured') }}
          </span>
          <span v-else-if="languages.data.value[service].error" class="text-error">
            {{ t('admin.languages.unreachable') }}
          </span>
          <v-select
            v-else-if="service === 'prowlarr'"
            v-model="form.prowlarrUi"
            :items="codeItems(languages.data.value.prowlarr.available)"
            :label="t('admin.languages.prowlarr_ui_label')"
            density="compact"
            hide-details
          />
          <v-select
            v-else
            v-model="form.seerrUi"
            :items="codeItems(languages.data.value.seerr.available)"
            :label="t('admin.languages.jellyseerr_ui_label')"
            density="compact"
            hide-details
          />
        </SettingRow>
      </SettingsCard>

      <div class="d-flex justify-end">
        <v-btn
          type="submit"
          color="primary"
          variant="flat"
          :loading="save.isPending.value"
          data-test="languages-save"
        >
          {{ t('admin.languages.save_btn') }}
        </v-btn>
      </div>
    </form>
  </section>
</template>

<style scoped>
/* Familles de services en micro-libellés ; deux listes empilées pour Radarr. */
.languages-family {
  margin-top: 16px;
}
.languages-family:first-child {
  margin-top: 12px;
}
.languages-note {
  margin: 8px 0;
  color: rgb(var(--v-theme-muted));
  font-size: var(--hb-text-secondary);
}
.languages-controls {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
</style>
