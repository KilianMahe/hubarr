<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Section « Nettoyage » des paramètres (groupe Automatisations, lot 15) :
// règles des suggestions (« jamais regardé depuis N mois », « vu par tous les
// comptes choisis »), protections (étiquettes, demandes Seerr récentes) et
// liste d'exclusion. Le calcul est la tâche planifiée « Suggestions de
// nettoyage » ; la page Nettoyage montre le résultat.
import type { CleanupExclusion, CleanupSettings } from '@hubarr/shared';
import { computed, reactive, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { apiErrorText } from '../../app/api/error-text';
import { useNotifyStore } from '../../app/stores/notify';
import EmptyState from '../../components/EmptyState.vue';
import SettingRow from '../../components/ds/SettingRow.vue';
import SettingsCard from '../../components/ds/SettingsCard.vue';
import {
  msBlock,
  msClose,
  msDeleteSweep,
  msSchedule,
  msShieldLock,
} from '../../components/symbols';
import SettingsSectionHead from '../settings/SettingsSectionHead.vue';
import { settingsLocation } from '../settings/sections';
import { useCleanupSettings, useCleanupSettingsSave } from './cleanup-api';

const { t } = useI18n();
const notify = useNotifyStore();
const query = useCleanupSettings();
const save = useCleanupSettingsSave();

const form = reactive<CleanupSettings>({
  unwatchedEnabled: true,
  unwatchedMonths: 12,
  watchedByAllEnabled: false,
  watchedByAllUserIds: [],
  excludeTags: [],
  recentRequestDays: 30,
  exclusions: [],
});
const reset = () => {
  const saved = query.data.value?.settings;
  if (saved !== undefined) {
    Object.assign(form, {
      ...saved,
      watchedByAllUserIds: [...saved.watchedByAllUserIds],
      excludeTags: [...saved.excludeTags],
      exclusions: [...saved.exclusions],
    });
  }
};
watch(() => query.data.value, reset, { immediate: true });

const userItems = computed(() =>
  (query.data.value?.users ?? []).map((user) => ({
    value: user.id,
    title: user.displayName,
    subtitle: [user.plex ? 'Plex' : null, user.tracearr ? 'Tracearr' : null]
      .filter((name) => name !== null)
      .join(' · '),
  })),
);

const inRange = (value: unknown, min: number, max: number) =>
  Number.isInteger(Number(value)) && Number(value) >= min && Number(value) <= max;
const between = (min: number, max: number) => (value: unknown) =>
  inRange(value, min, max) || t('cleanup.settings.range_error', { min, max });
const valid = computed(
  () => inRange(form.unwatchedMonths, 1, 60) && inRange(form.recentRequestDays, 0, 365),
);
const dirty = computed(() => {
  const saved = query.data.value?.settings;
  return saved !== undefined && JSON.stringify(saved) !== JSON.stringify(form);
});

function removeExclusion(entry: CleanupExclusion): void {
  form.exclusions = form.exclusions.filter((item) => item.key !== entry.key);
}

async function submit(): Promise<void> {
  if (!valid.value) return;
  try {
    await save.mutateAsync({
      ...form,
      excludeTags: form.excludeTags.map((tag) => tag.trim()).filter((tag) => tag !== ''),
    });
    notify.success('cleanup.settings.saved');
  } catch (error) {
    notify.error('common.labels.text', { text: apiErrorText(error, t, 'error.generic.message') });
  }
}
</script>

<template>
  <section id="section-cleanup" data-section="cleanup">
    <SettingsSectionHead
      :title="t('cleanup.settings.title')"
      :description="t('cleanup.settings.description')"
    >
      <template #actions>
        <v-btn variant="text" :prepend-icon="msSchedule" :to="settingsLocation('tasks')">{{
          t('cleanup.settings.task')
        }}</v-btn>
        <v-btn
          variant="tonal"
          color="primary"
          :prepend-icon="msDeleteSweep"
          :to="{ name: 'cleanup' }"
          data-test="cleanup-open"
          >{{ t('cleanup.settings.open') }}</v-btn
        >
      </template>
    </SettingsSectionHead>

    <v-progress-linear v-if="query.isPending.value" indeterminate color="primary" />
    <v-alert v-else-if="query.isError.value" type="error" variant="tonal">{{
      t('error.generic.message')
    }}</v-alert>
    <v-form v-else class="hb-stack" @submit.prevent="submit">
      <SettingsCard
        :title="t('cleanup.settings.rules')"
        :icon="msDeleteSweep"
        data-setting="cleanup-rules"
      >
        <SettingRow v-slot="{ labelId }" :title="t('cleanup.settings.unwatched')" inline>
          <v-switch
            v-model="form.unwatchedEnabled"
            :aria-labelledby="labelId"
            hide-details
            data-test="cleanup-unwatched"
          />
        </SettingRow>
        <SettingRow
          v-if="form.unwatchedEnabled"
          v-slot="{ labelId, helpId }"
          :title="t('cleanup.settings.months')"
          :help="t('cleanup.settings.months_hint')"
        >
          <v-text-field
            v-model.number="form.unwatchedMonths"
            type="number"
            :min="1"
            :max="60"
            :aria-labelledby="labelId"
            :aria-describedby="helpId"
            :suffix="t('cleanup.settings.months_suffix')"
            :rules="[between(1, 60)]"
            density="compact"
            data-test="cleanup-months"
          />
        </SettingRow>
        <SettingRow v-slot="{ labelId }" :title="t('cleanup.settings.watched_by_all')" inline>
          <v-switch
            v-model="form.watchedByAllEnabled"
            :aria-labelledby="labelId"
            hide-details
            data-test="cleanup-watched-by-all"
          />
        </SettingRow>
        <template v-if="form.watchedByAllEnabled">
          <EmptyState
            v-if="userItems.length === 0"
            inline
            :title="t('cleanup.settings.no_users')"
            :text="t('cleanup.settings.no_users_hint')"
          />
          <SettingRow
            v-else
            v-slot="{ labelId, helpId }"
            :title="t('cleanup.settings.users')"
            :help="t('cleanup.settings.users_hint')"
          >
            <v-autocomplete
              v-model="form.watchedByAllUserIds"
              :items="userItems"
              multiple
              chips
              closable-chips
              :aria-labelledby="labelId"
              :aria-describedby="helpId"
              hide-details
              data-test="cleanup-users"
            >
              <template #item="{ props: itemProps, item }">
                <v-list-item v-bind="itemProps" :subtitle="item.subtitle" />
              </template>
            </v-autocomplete>
          </SettingRow>
        </template>
      </SettingsCard>

      <SettingsCard
        :title="t('cleanup.settings.protect')"
        :icon="msShieldLock"
        data-setting="cleanup-protect"
      >
        <SettingRow
          v-slot="{ labelId, helpId }"
          :title="t('cleanup.settings.tags')"
          :help="t('cleanup.settings.tags_hint')"
        >
          <v-combobox
            v-model="form.excludeTags"
            multiple
            chips
            closable-chips
            :aria-labelledby="labelId"
            :aria-describedby="helpId"
            hide-details
            data-test="cleanup-tags"
          />
        </SettingRow>
        <SettingRow
          v-slot="{ labelId, helpId }"
          :title="t('cleanup.settings.requests')"
          :help="t('cleanup.settings.requests_hint')"
        >
          <v-text-field
            v-model.number="form.recentRequestDays"
            type="number"
            :min="0"
            :max="365"
            :aria-labelledby="labelId"
            :aria-describedby="helpId"
            :suffix="t('cleanup.settings.days_suffix')"
            :rules="[between(0, 365)]"
            density="compact"
            data-test="cleanup-request-days"
          />
        </SettingRow>
      </SettingsCard>

      <SettingsCard
        :title="t('cleanup.settings.exclusions', { count: form.exclusions.length })"
        :icon="msBlock"
        data-test="cleanup-exclusions"
      >
        <p v-if="form.exclusions.length === 0" class="cleanup-settings__note">
          {{ t('cleanup.settings.exclusions_empty') }}
        </p>
        <ul v-else class="hb-list-card hb-list-card--flush">
          <li
            v-for="entry in form.exclusions"
            :key="entry.key"
            class="hb-list-card__row"
            data-test="cleanup-exclusion"
          >
            <div class="hb-list-card__main">
              <div class="hb-list-card__title">{{ entry.title }}</div>
            </div>
            <v-btn
              :icon="msClose"
              variant="text"
              :aria-label="t('cleanup.settings.exclusion_remove', { title: entry.title })"
              :title="t('cleanup.settings.exclusion_remove', { title: entry.title })"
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
          data-test="cleanup-settings-save"
          >{{ t('common.action.save') }}</v-btn
        >
      </div>
    </v-form>
  </section>
</template>

<style scoped>
.cleanup-settings__note {
  margin: 0;
  padding: 4px 0 14px;
  color: rgb(var(--v-theme-muted));
  font-size: var(--hb-text-secondary);
}
.cleanup-settings__note + .hb-list-card,
.hb-list-card--flush > .hb-list-card__row {
  min-height: 52px;
}
</style>
