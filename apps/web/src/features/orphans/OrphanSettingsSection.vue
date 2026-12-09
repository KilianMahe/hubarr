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
import SettingsCard from '../../components/ds/SettingsCard.vue';
import {
  msAdd,
  msBlock,
  msClose,
  msDriveFileMove,
  msFolderOpen,
  msSchedule,
} from '../../components/symbols';
import SettingsSectionHead from '../settings/SettingsSectionHead.vue';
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
    <SettingsSectionHead
      :title="t('orphans.settings.title')"
      :description="t('orphans.settings.description')"
    >
      <template #actions>
        <v-btn variant="text" :prepend-icon="msSchedule" :to="settingsLocation('tasks')">{{
          t('orphans.settings.task')
        }}</v-btn>
        <v-btn
          variant="tonal"
          color="primary"
          :prepend-icon="msFolderOpen"
          :to="{ name: 'orphans' }"
          data-test="orphans-open"
          >{{ t('orphans.settings.open') }}</v-btn
        >
      </template>
    </SettingsSectionHead>

    <v-progress-linear v-if="query.isPending.value" indeterminate color="primary" />
    <v-alert v-else-if="query.isError.value" type="error" variant="tonal">{{
      t('error.generic.message')
    }}</v-alert>
    <v-form v-else class="hb-stack" @submit.prevent="submit">
      <SettingsCard
        :title="t('orphans.settings.mappings')"
        :icon="msDriveFileMove"
        :description="t('orphans.settings.mappings_hint')"
        data-test="orphans-mappings"
        data-setting="orphans-mappings"
      >
        <div class="orphans-settings__body">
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
              class="code"
              :rules="[required]"
              data-test="orphans-mapping-from"
            />
            <v-text-field
              v-model="mapping.to"
              :label="t('orphans.settings.to')"
              :placeholder="t('orphans.settings.to_placeholder')"
              class="code"
              :rules="[required]"
              data-test="orphans-mapping-to"
            />
            <v-btn
              :icon="msClose"
              variant="text"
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
            <h4 class="hb-micro-label mb-2">{{ t('orphans.settings.detected') }}</h4>
            <div class="d-flex flex-wrap ga-2">
              <v-chip
                v-for="mapping in detected"
                :key="`${mapping.server}:${mapping.from}`"
                size="small"
                variant="tonal"
                :prepend-icon="msAdd"
                :title="t('orphans.settings.use_detected')"
                @click="useDetected(mapping)"
                ><span class="code">{{ mapping.from }} → {{ mapping.to }}</span
                >&nbsp;· {{ t(`orphans.server.${mapping.server}`) }}</v-chip
              >
            </div>
          </div>
        </div>
      </SettingsCard>

      <SettingsCard
        :title="t('orphans.settings.exclusions', { count: form.exclusions.length })"
        :icon="msBlock"
        data-test="orphans-exclusions"
      >
        <p v-if="form.exclusions.length === 0" class="orphans-settings__note">
          {{ t('orphans.settings.exclusions_empty') }}
        </p>
        <ul v-else class="hb-list-card hb-list-card--flush">
          <li
            v-for="entry in form.exclusions"
            :key="entry.key"
            class="hb-list-card__row"
            data-test="orphans-exclusion"
          >
            <div class="hb-list-card__main code orphans-settings__wrap">{{ entry.path }}</div>
            <v-btn
              :icon="msClose"
              variant="text"
              :aria-label="t('orphans.settings.exclusion_remove', { path: entry.path })"
              :title="t('orphans.settings.exclusion_remove', { path: entry.path })"
              @click="removeExclusion(entry)"
            />
          </li>
        </ul>
      </SettingsCard>

      <div class="d-flex justify-end ga-2">
        <v-btn v-if="dirty" variant="text" @click="reset">{{ t('common.action.cancel') }}</v-btn>
        <v-btn
          type="submit"
          color="primary"
          variant="flat"
          :disabled="!dirty || !valid"
          :loading="save.isPending.value"
          data-test="orphans-settings-save"
          >{{ t('common.action.save') }}</v-btn
        >
      </div>
    </v-form>
  </section>
</template>

<style scoped>
.orphans-settings__body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 8px 0 14px;
}
.orphans-settings__note {
  margin: 0;
  padding: 4px 0 14px;
  color: rgb(var(--v-theme-muted));
  font-size: var(--hb-text-secondary);
}
.orphans-settings__wrap {
  font-size: 0.8125rem;
}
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
