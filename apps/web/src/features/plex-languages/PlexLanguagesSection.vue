<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Section « Langues automatiques » des paramètres (groupe Automatisations,
// lot 17) : activation, portée, sous-titres, nouveaux épisodes, notification ;
// utilisateurs du serveur Plex concernés (interrupteur par utilisateur) ;
// derniers changements appliqués. État de l'écoute de Plex sous le titre.
import type { PlexLanguageScope, PlexLanguageSettings } from '@hubarr/shared';
import { PLEX_LANGUAGE_SCOPES } from '@hubarr/shared';
import { computed, reactive, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { apiErrorText } from '../../app/api/error-text';
import { useNotifyStore } from '../../app/stores/notify';
import StatusDot from '../../components/ds/StatusDot.vue';
import { msLan } from '../../components/symbols';
import { settingsLocation } from '../settings/sections';
import { trackText, usePlexLanguages, usePlexLanguagesSave } from './plex-languages-api';

const { t, locale } = useI18n();
const notify = useNotifyStore();
const query = usePlexLanguages();
const save = usePlexLanguagesSave();

const form = reactive<PlexLanguageSettings>({
  enabled: false,
  scope: 'next',
  subtitles: true,
  newEpisodes: true,
  notify: false,
  excludedUsers: [],
});
const reset = () => {
  const saved = query.data.value?.settings;
  if (saved !== undefined)
    Object.assign(form, { ...saved, excludedUsers: [...saved.excludedUsers] });
};
watch(() => query.data.value?.settings, reset, { immediate: true });

const dirty = computed(() => {
  const saved = query.data.value?.settings;
  if (saved === undefined) return false;
  return (
    form.enabled !== saved.enabled ||
    form.scope !== saved.scope ||
    form.subtitles !== saved.subtitles ||
    form.newEpisodes !== saved.newEpisodes ||
    form.notify !== saved.notify ||
    [...form.excludedUsers].sort().join() !== [...saved.excludedUsers].sort().join()
  );
});

const scopes = computed(() =>
  PLEX_LANGUAGE_SCOPES.map((value: PlexLanguageScope) => ({
    value,
    title: t(`admin.plex_languages.scope_${value}`),
  })),
);

const listener = computed(() => {
  const state = query.data.value?.listener ?? 'stopped';
  const color = state === 'connected' ? 'success' : state === 'polling' ? 'warning' : 'neutral';
  return { label: t(`admin.plex_languages.listener.${state}`), color };
});

function userEnabled(id: string): boolean {
  return !form.excludedUsers.includes(id);
}
function setUser(id: string, enabled: boolean | null): void {
  const rest = form.excludedUsers.filter((entry) => entry !== id);
  form.excludedUsers = enabled === true ? rest : [...rest, id];
}

const dateFormat = computed(
  () => new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeStyle: 'short' }),
);

function submit(): void {
  save.mutate(
    { ...form, excludedUsers: [...form.excludedUsers] },
    {
      onSuccess: () => {
        notify.success('admin.plex_languages.saved');
      },
      onError: (error) => {
        notify.error('common.labels.text', {
          text: apiErrorText(error, t, 'error.generic.message'),
        });
      },
    },
  );
}
</script>

<template>
  <section id="section-plex-languages" data-section="plex-languages">
    <h2 class="text-title-large mb-1">{{ t('admin.plex_languages.title') }}</h2>
    <p class="text-body-medium text-muted mb-2">{{ t('admin.plex_languages.description') }}</p>

    <v-progress-linear v-if="query.isPending.value" indeterminate color="primary" />
    <v-alert v-else-if="query.isError.value" type="error" variant="tonal">{{
      t('error.generic.message')
    }}</v-alert>
    <template v-else-if="query.data.value">
      <v-alert
        v-if="!query.data.value.configured"
        type="info"
        variant="tonal"
        class="mb-4"
        data-test="plex-languages-unconfigured"
      >
        {{ t('admin.plex_languages.plex_missing') }}
        <template #append>
          <v-btn variant="text" :prepend-icon="msLan" :to="settingsLocation('services')">{{
            t('admin.nav.services')
          }}</v-btn>
        </template>
      </v-alert>
      <div v-else class="mb-4">
        <StatusDot
          :label="listener.label"
          :color="listener.color"
          data-test="plex-languages-listener"
        />
      </div>

      <v-form @submit.prevent="submit">
        <v-card variant="outlined" class="mb-4">
          <v-card-text class="d-flex flex-column ga-4">
            <v-switch
              v-model="form.enabled"
              color="primary"
              inset
              hide-details
              :disabled="!query.data.value.configured"
              :label="t('admin.plex_languages.enabled')"
              data-test="plex-languages-enabled"
            />
            <template v-if="form.enabled">
              <v-select
                v-model="form.scope"
                :items="scopes"
                class="plex-languages__field"
                :label="t('admin.plex_languages.scope')"
                hide-details
                data-test="plex-languages-scope"
              />
              <v-switch
                v-model="form.subtitles"
                color="primary"
                inset
                :label="t('admin.plex_languages.subtitles')"
                :hint="t('admin.plex_languages.subtitles_hint')"
                persistent-hint
                data-test="plex-languages-subtitles"
              />
              <v-switch
                v-model="form.newEpisodes"
                color="primary"
                inset
                :label="t('admin.plex_languages.new_episodes')"
                :hint="t('admin.plex_languages.new_episodes_hint')"
                persistent-hint
                data-test="plex-languages-new-episodes"
              />
              <v-switch
                v-model="form.notify"
                color="primary"
                inset
                :label="t('admin.plex_languages.notify')"
                :hint="t('admin.plex_languages.notify_hint')"
                persistent-hint
                data-test="plex-languages-notify"
              />
            </template>
          </v-card-text>
        </v-card>

        <v-card
          v-if="form.enabled && query.data.value.configured"
          variant="outlined"
          class="mb-4"
          data-test="plex-languages-users"
        >
          <v-card-item>
            <v-card-title class="text-title-medium">{{
              t('admin.plex_languages.users.title')
            }}</v-card-title>
            <v-card-subtitle class="text-wrap">{{
              t('admin.plex_languages.users.hint')
            }}</v-card-subtitle>
          </v-card-item>
          <v-card-text v-if="query.data.value.users === null" class="text-body-medium text-muted">{{
            t('admin.plex_languages.users.unavailable')
          }}</v-card-text>
          <v-list v-else density="compact" class="py-0">
            <v-list-item
              v-for="user in query.data.value.users"
              :key="user.id"
              :title="user.name"
              :subtitle="user.owner ? t('admin.plex_languages.users.owner') : ''"
              data-test="plex-languages-user"
            >
              <template #append>
                <v-switch
                  :model-value="userEnabled(user.id)"
                  color="primary"
                  inset
                  hide-details
                  density="compact"
                  :aria-label="user.name"
                  @update:model-value="(value: boolean | null) => setUser(user.id, value)"
                />
              </template>
            </v-list-item>
          </v-list>
        </v-card>

        <div class="d-flex ga-2 mb-6">
          <v-btn
            type="submit"
            color="primary"
            :disabled="!dirty"
            :loading="save.isPending.value"
            data-test="plex-languages-save"
            >{{ t('common.action.save') }}</v-btn
          >
          <v-btn v-if="dirty" variant="text" @click="reset">{{ t('common.action.cancel') }}</v-btn>
        </div>
      </v-form>

      <v-card variant="outlined" data-test="plex-languages-history">
        <v-card-item>
          <v-card-title class="text-title-medium">{{
            t('admin.plex_languages.history.title')
          }}</v-card-title>
        </v-card-item>
        <v-card-text
          v-if="query.data.value.history.length === 0"
          class="text-body-medium text-muted"
          >{{ t('admin.plex_languages.history.empty') }}</v-card-text
        >
        <v-list v-else lines="three" class="py-0">
          <v-list-item
            v-for="entry in query.data.value.history"
            :key="`${entry.at}:${entry.userId}:${entry.show}`"
            data-test="plex-languages-change"
          >
            <v-list-item-title>{{ entry.show }} · {{ entry.userName }}</v-list-item-title>
            <v-list-item-subtitle>
              {{
                [
                  t('admin.plex_languages.history.audio', { track: trackText(entry.audio) }),
                  entry.subtitle
                    ? t('admin.plex_languages.history.subtitle', {
                        track: trackText(entry.subtitle),
                      })
                    : t('admin.plex_languages.history.no_subtitle'),
                ].join(' · ')
              }}
            </v-list-item-subtitle>
            <v-list-item-subtitle>
              {{
                [
                  dateFormat.format(new Date(entry.at)),
                  t(`admin.plex_languages.history.trigger_${entry.trigger}`),
                  t('admin.plex_languages.history.reference', { episode: entry.reference }),
                  t('admin.plex_languages.history.episodes', { count: entry.episodes }),
                ].join(' · ')
              }}
            </v-list-item-subtitle>
          </v-list-item>
        </v-list>
      </v-card>
    </template>
  </section>
</template>

<style scoped>
.plex-languages__field {
  max-width: 320px;
}
</style>
