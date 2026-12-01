<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Section « Fichiers orphelins » des paramètres (groupe Automatisations,
// lot 16) : correspondances de chemins entre les serveurs média et
// Radarr/Sonarr (détectées au calcul quand aucune n'est réglée pour un
// serveur), et chemins ignorés. Le calcul est la tâche planifiée « Fichiers
// orphelins » ; la page du même nom montre le résultat.
import type { OrphanExclusion, OrphanPathMapping, OrphanSettings } from '@hubarr/shared';
import { MEDIA_SERVERS } from '@hubarr/shared';
import { computed, reactive, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { apiErrorText } from '../../app/api/error-text';
import { useNotifyStore } from '../../app/stores/notify';
import { msAdd, msClose, msFolderOpen, msSchedule } from '../../components/symbols';
import { settingsLocation } from '../settings/sections';
import { useOrphanSettings, useOrphanSettingsSave, useOrphans } from './orphans-api';

const { t } = useI18n();
const notify = useNotifyStore();
const query = useOrphanSettings();
const save = useOrphanSettingsSave();
const orphans = useOrphans();

const form = reactive<OrphanSettings>({ pathMappings: [], exclusions: [] });
const reset = () => {
  const saved = query.data.value?.settings;
  if (saved !== undefined) {
    Object.assign(form, {
      pathMappings: saved.pathMappings.map((mapping) => ({ ...mapping })),
      exclusions: [...saved.exclusions],
    });
  }
};
watch(() => query.data.value, reset, { immediate: true });

const serverItems = computed(() =>
  MEDIA_SERVERS.map((server) => ({ value: server, title: t(`orphans.server.${server}`) })),
);
/** Correspondances détectées au dernier calcul, hors celles déjà gardées dans le formulaire. */
const detected = computed(() =>
  (orphans.data.value?.result?.mappings ?? []).filter(
    (mapping) =>
      mapping.detected &&
      !form.pathMappings.some(
        (kept) =>
          kept.server === mapping.server && kept.from === mapping.from && kept.to === mapping.to,
      ),
  ),
);

const required = (value: unknown) =>
  (typeof value === 'string' && value.trim() !== '') || t('orphans.settings.required');
const valid = computed(() =>
  form.pathMappings.every((mapping) => mapping.from.trim() !== '' && mapping.to.trim() !== ''),
);
const dirty = computed(() => {
  const saved = query.data.value?.settings;
  return saved !== undefined && JSON.stringify(saved) !== JSON.stringify(form);
});

function addMapping(): void {
  form.pathMappings = [...form.pathMappings, { server: 'plex', from: '', to: '' }];
}
function removeMapping(index: number): void {
  form.pathMappings = form.pathMappings.filter((_, position) => position !== index);
}
function useDetected(mapping: OrphanPathMapping): void {
  form.pathMappings = [
    ...form.pathMappings,
    { server: mapping.server, from: mapping.from, to: mapping.to },
  ];
}
function removeExclusion(entry: OrphanExclusion): void {
  form.exclusions = form.exclusions.filter((item) => item.key !== entry.key);
}

async function submit(): Promise<void> {
  if (!valid.value) return;
  try {
    await save.mutateAsync({
      pathMappings: form.pathMappings.map((mapping) => ({
        server: mapping.server,
        from: mapping.from.trim(),
        to: mapping.to.trim(),
      })),
      exclusions: form.exclusions,
    });
    notify.success('orphans.settings.saved');
  } catch (error) {
    notify.error('common.labels.text', { text: apiErrorText(error, t, 'error.generic.message') });
  }
}
</script>

<template>
  <section id="section-orphans" data-section="orphans">
    <h2 class="text-title-large mb-1">{{ t('orphans.settings.title') }}</h2>
    <p class="text-body-medium text-muted mb-2">{{ t('orphans.settings.description') }}</p>
    <div class="d-flex flex-wrap ga-2 mb-4">
      <v-btn
        variant="tonal"
        color="primary"
        :prepend-icon="msFolderOpen"
        :to="{ name: 'orphans' }"
        data-test="orphans-open"
        >{{ t('orphans.settings.open') }}</v-btn
      >
      <v-btn variant="text" :prepend-icon="msSchedule" :to="settingsLocation('tasks')">{{
        t('orphans.settings.task')
      }}</v-btn>
    </div>

    <v-progress-linear v-if="query.isPending.value" indeterminate color="primary" />
    <v-alert v-else-if="query.isError.value" type="error" variant="tonal">{{
      t('error.generic.message')
    }}</v-alert>
    <v-form v-else @submit.prevent="submit">
      <v-card variant="outlined" class="mb-4" data-test="orphans-mappings">
        <v-card-item>
          <v-card-title class="text-title-medium">{{
            t('orphans.settings.mappings')
          }}</v-card-title>
          <v-card-subtitle class="orphans-settings__wrap">{{
            t('orphans.settings.mappings_hint')
          }}</v-card-subtitle>
        </v-card-item>
        <v-card-text class="d-flex flex-column ga-3">
          <div
            v-for="(mapping, index) in form.pathMappings"
            :key="index"
            class="orphans-settings__mapping"
            data-test="orphans-mapping"
          >
            <v-select
              v-model="mapping.server"
              :items="serverItems"
              :label="t('orphans.settings.server')"
              hide-details
              class="orphans-settings__server"
            />
            <v-text-field
              v-model="mapping.from"
              :label="t('orphans.settings.from')"
              :placeholder="t('orphans.settings.from_placeholder')"
              class="mono"
              :rules="[required]"
              data-test="orphans-mapping-from"
            />
            <v-text-field
              v-model="mapping.to"
              :label="t('orphans.settings.to')"
              :placeholder="t('orphans.settings.to_placeholder')"
              class="mono"
              :rules="[required]"
              data-test="orphans-mapping-to"
            />
            <v-btn
              :icon="msClose"
              variant="text"
              size="small"
              :aria-label="t('orphans.settings.mapping_remove')"
              :title="t('orphans.settings.mapping_remove')"
              @click="removeMapping(index)"
            />
          </div>
          <div>
            <v-btn
              variant="text"
              :prepend-icon="msAdd"
              data-test="orphans-mapping-add"
              @click="addMapping"
              >{{ t('orphans.settings.mapping_add') }}</v-btn
            >
          </div>
          <div v-if="detected.length > 0" data-test="orphans-detected">
            <div class="text-body-small text-muted mb-1">{{ t('orphans.settings.detected') }}</div>
            <div class="d-flex flex-wrap ga-2">
              <v-chip
                v-for="mapping in detected"
                :key="`${mapping.server}:${mapping.from}`"
                size="small"
                variant="tonal"
                :prepend-icon="msAdd"
                :title="t('orphans.settings.use_detected')"
                @click="useDetected(mapping)"
                ><span class="mono">{{ mapping.from }} → {{ mapping.to }}</span
                >&nbsp;· {{ t(`orphans.server.${mapping.server}`) }}</v-chip
              >
            </div>
          </div>
        </v-card-text>
      </v-card>

      <v-card variant="outlined" class="mb-4" data-test="orphans-exclusions">
        <v-card-item>
          <v-card-title class="text-title-medium">{{
            t('orphans.settings.exclusions', { count: form.exclusions.length })
          }}</v-card-title>
        </v-card-item>
        <v-card-text v-if="form.exclusions.length === 0" class="text-body-medium text-muted">
          {{ t('orphans.settings.exclusions_empty') }}
        </v-card-text>
        <v-list v-else density="compact" class="py-0">
          <v-list-item
            v-for="entry in form.exclusions"
            :key="entry.key"
            data-test="orphans-exclusion"
          >
            <v-list-item-title class="mono orphans-settings__wrap">{{
              entry.path
            }}</v-list-item-title>
            <template #append>
              <v-btn
                :icon="msClose"
                variant="text"
                size="small"
                :aria-label="t('orphans.settings.exclusion_remove', { path: entry.path })"
                :title="t('orphans.settings.exclusion_remove', { path: entry.path })"
                @click="removeExclusion(entry)"
              />
            </template>
          </v-list-item>
        </v-list>
      </v-card>

      <div class="d-flex ga-2">
        <v-btn
          type="submit"
          color="primary"
          :disabled="!dirty || !valid"
          :loading="save.isPending.value"
          data-test="orphans-settings-save"
          >{{ t('common.action.save') }}</v-btn
        >
        <v-btn v-if="dirty" variant="text" @click="reset">{{ t('common.action.cancel') }}</v-btn>
      </div>
    </v-form>
  </section>
</template>

<style scoped>
.orphans-settings__mapping {
  display: grid;
  grid-template-columns: 140px minmax(0, 1fr) minmax(0, 1fr) auto;
  gap: 8px;
  align-items: start;
}
.orphans-settings__server {
  min-width: 0;
}
.orphans-settings__wrap {
  white-space: normal;
  overflow-wrap: anywhere;
}
@media (max-width: 599px) {
  .orphans-settings__mapping {
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .orphans-settings__mapping > :nth-child(2),
  .orphans-settings__mapping > :nth-child(3) {
    grid-column: 1 / -1;
  }
  .orphans-settings__mapping > :nth-child(4) {
    grid-column: 2;
    grid-row: 1;
  }
}
</style>
