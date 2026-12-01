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
import { msClose, msDeleteSweep, msSchedule } from '../../components/symbols';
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
    <h2 class="text-title-large mb-1">{{ t('cleanup.settings.title') }}</h2>
    <p class="text-body-medium text-muted mb-2">{{ t('cleanup.settings.description') }}</p>
    <div class="d-flex flex-wrap ga-2 mb-4">
      <v-btn
        variant="tonal"
        color="primary"
        :prepend-icon="msDeleteSweep"
        :to="{ name: 'cleanup' }"
        data-test="cleanup-open"
        >{{ t('cleanup.settings.open') }}</v-btn
      >
      <v-btn variant="text" :prepend-icon="msSchedule" :to="settingsLocation('tasks')">{{
        t('cleanup.settings.task')
      }}</v-btn>
    </div>

    <v-progress-linear v-if="query.isPending.value" indeterminate color="primary" />
    <v-alert v-else-if="query.isError.value" type="error" variant="tonal">{{
      t('error.generic.message')
    }}</v-alert>
    <v-form v-else @submit.prevent="submit">
      <v-card variant="outlined" class="mb-4">
        <v-card-item>
          <v-card-title class="text-title-medium">{{ t('cleanup.settings.rules') }}</v-card-title>
        </v-card-item>
        <v-card-text class="d-flex flex-column ga-4">
          <div>
            <v-switch
              v-model="form.unwatchedEnabled"
              color="primary"
              inset
              hide-details
              :label="t('cleanup.settings.unwatched')"
              data-test="cleanup-unwatched"
            />
            <v-text-field
              v-if="form.unwatchedEnabled"
              v-model.number="form.unwatchedMonths"
              type="number"
              :min="1"
              :max="60"
              class="cleanup-settings__field mt-2"
              :label="t('cleanup.settings.months')"
              :suffix="t('cleanup.settings.months_suffix')"
              :hint="t('cleanup.settings.months_hint')"
              persistent-hint
              :rules="[between(1, 60)]"
              data-test="cleanup-months"
            />
          </div>
          <v-divider />
          <div>
            <v-switch
              v-model="form.watchedByAllEnabled"
              color="primary"
              inset
              hide-details
              :label="t('cleanup.settings.watched_by_all')"
              data-test="cleanup-watched-by-all"
            />
            <template v-if="form.watchedByAllEnabled">
              <EmptyState
                v-if="userItems.length === 0"
                inline
                :title="t('cleanup.settings.no_users')"
                :text="t('cleanup.settings.no_users_hint')"
              />
              <v-autocomplete
                v-else
                v-model="form.watchedByAllUserIds"
                :items="userItems"
                multiple
                chips
                closable-chips
                class="mt-2"
                :label="t('cleanup.settings.users')"
                :hint="t('cleanup.settings.users_hint')"
                persistent-hint
                data-test="cleanup-users"
              >
                <template #item="{ props: itemProps, item }">
                  <v-list-item v-bind="itemProps" :subtitle="item.subtitle" />
                </template>
              </v-autocomplete>
            </template>
          </div>
        </v-card-text>
      </v-card>

      <v-card variant="outlined" class="mb-4">
        <v-card-item>
          <v-card-title class="text-title-medium">{{ t('cleanup.settings.protect') }}</v-card-title>
        </v-card-item>
        <v-card-text class="d-flex flex-column ga-4">
          <v-combobox
            v-model="form.excludeTags"
            multiple
            chips
            closable-chips
            :label="t('cleanup.settings.tags')"
            :hint="t('cleanup.settings.tags_hint')"
            persistent-hint
            data-test="cleanup-tags"
          />
          <v-text-field
            v-model.number="form.recentRequestDays"
            type="number"
            :min="0"
            :max="365"
            class="cleanup-settings__field"
            :label="t('cleanup.settings.requests')"
            :suffix="t('cleanup.settings.days_suffix')"
            :hint="t('cleanup.settings.requests_hint')"
            persistent-hint
            :rules="[between(0, 365)]"
            data-test="cleanup-request-days"
          />
        </v-card-text>
      </v-card>

      <v-card variant="outlined" class="mb-4" data-test="cleanup-exclusions">
        <v-card-item>
          <v-card-title class="text-title-medium">{{
            t('cleanup.settings.exclusions', { count: form.exclusions.length })
          }}</v-card-title>
        </v-card-item>
        <v-card-text v-if="form.exclusions.length === 0" class="text-body-medium text-muted">
          {{ t('cleanup.settings.exclusions_empty') }}
        </v-card-text>
        <v-list v-else density="compact" class="py-0">
          <v-list-item
            v-for="entry in form.exclusions"
            :key="entry.key"
            :title="entry.title"
            data-test="cleanup-exclusion"
          >
            <template #append>
              <v-btn
                :icon="msClose"
                variant="text"
                size="small"
                :aria-label="t('cleanup.settings.exclusion_remove', { title: entry.title })"
                :title="t('cleanup.settings.exclusion_remove', { title: entry.title })"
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
          data-test="cleanup-settings-save"
          >{{ t('common.action.save') }}</v-btn
        >
        <v-btn v-if="dirty" variant="text" @click="reset">{{ t('common.action.cancel') }}</v-btn>
      </div>
    </v-form>
  </section>
</template>

<style scoped>
.cleanup-settings__field {
  max-width: 320px;
}
</style>
