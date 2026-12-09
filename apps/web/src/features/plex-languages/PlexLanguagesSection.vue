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
import SettingRow from '../../components/ds/SettingRow.vue';
import SettingsCard from '../../components/ds/SettingsCard.vue';
import { msGroup, msHistory, msLan, msSubtitles } from '../../components/symbols';
import { settingsLocation } from '../settings/sections';
import SettingsSectionHead from '../settings/SettingsSectionHead.vue';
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
    <SettingsSectionHead
      :title="t('admin.plex_languages.title')"
      :description="t('admin.plex_languages.description')"
    >
      <template v-if="query.data.value?.configured" #actions>
        <StatusDot
          :label="listener.label"
          :color="listener.color"
          data-test="plex-languages-listener"
        />
      </template>
    </SettingsSectionHead>

    <v-progress-linear v-if="query.isPending.value" indeterminate color="primary" />
    <v-alert v-else-if="query.isError.value" type="error" variant="tonal">{{
      t('error.generic.message')
    }}</v-alert>
    <div v-else-if="query.data.value" class="hb-stack">
      <v-alert
        v-if="!query.data.value.configured"
        type="info"
        variant="tonal"
        data-test="plex-languages-unconfigured"
      >
        {{ t('admin.plex_languages.plex_missing') }}
        <template #append>
          <v-btn variant="text" :prepend-icon="msLan" :to="settingsLocation('services')">{{
            t('admin.nav.services')
          }}</v-btn>
        </template>
      </v-alert>

      <v-form class="hb-stack" @submit.prevent="submit">
        <SettingsCard :title="t('admin.plex_languages.rules_title')" :icon="msSubtitles">
          <SettingRow v-slot="{ labelId }" :title="t('admin.plex_languages.enabled')" inline>
            <v-switch
              v-model="form.enabled"
              :aria-labelledby="labelId"
              :disabled="!query.data.value.configured"
              hide-details
              data-test="plex-languages-enabled"
              data-setting="plex-languages-enabled"
            />
          </SettingRow>
          <template v-if="form.enabled">
            <SettingRow v-slot="{ labelId }" :title="t('admin.plex_languages.scope')">
              <v-select
                v-model="form.scope"
                :items="scopes"
                :aria-labelledby="labelId"
                hide-details
                data-test="plex-languages-scope"
              />
            </SettingRow>
            <SettingRow
              v-slot="{ labelId, helpId }"
              :title="t('admin.plex_languages.subtitles')"
              :help="t('admin.plex_languages.subtitles_hint')"
              inline
            >
              <v-switch
                v-model="form.subtitles"
                :aria-labelledby="labelId"
                :aria-describedby="helpId"
                hide-details
                data-test="plex-languages-subtitles"
                data-setting="plex-languages-subtitles"
              />
            </SettingRow>
            <SettingRow
              v-slot="{ labelId, helpId }"
              :title="t('admin.plex_languages.new_episodes')"
              :help="t('admin.plex_languages.new_episodes_hint')"
              inline
            >
              <v-switch
                v-model="form.newEpisodes"
                :aria-labelledby="labelId"
                :aria-describedby="helpId"
                hide-details
                data-test="plex-languages-new-episodes"
                data-setting="plex-languages-new-episodes"
              />
            </SettingRow>
            <SettingRow
              v-slot="{ labelId, helpId }"
              :title="t('admin.plex_languages.notify')"
              :help="t('admin.plex_languages.notify_hint')"
              inline
            >
              <v-switch
                v-model="form.notify"
                :aria-labelledby="labelId"
                :aria-describedby="helpId"
                hide-details
                data-test="plex-languages-notify"
                data-setting="plex-languages-notify"
              />
            </SettingRow>
          </template>
        </SettingsCard>

        <SettingsCard
          v-if="form.enabled && query.data.value.configured"
          :title="t('admin.plex_languages.users.title')"
          :icon="msGroup"
          :description="t('admin.plex_languages.users.hint')"
          data-test="plex-languages-users"
        >
          <p v-if="query.data.value.users === null" class="plex-languages__note">
            {{ t('admin.plex_languages.users.unavailable') }}
          </p>
          <ul v-else class="hb-list-card hb-list-card--flush">
            <li
              v-for="user in query.data.value.users"
              :key="user.id"
              class="hb-list-card__row"
              data-test="plex-languages-user"
            >
              <div class="hb-list-card__main">
                <div class="hb-list-card__title">{{ user.name }}</div>
                <div v-if="user.owner" class="hb-list-card__meta">
                  {{ t('admin.plex_languages.users.owner') }}
                </div>
              </div>
              <v-switch
                :model-value="userEnabled(user.id)"
                hide-details
                class="flex-grow-0"
                :aria-label="user.name"
                @update:model-value="(value: boolean | null) => setUser(user.id, value)"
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
            :disabled="!dirty"
            :loading="save.isPending.value"
            data-test="plex-languages-save"
            >{{ t('common.action.save') }}</v-btn
          >
        </div>
      </v-form>

      <SettingsCard
        :title="t('admin.plex_languages.history.title')"
        :icon="msHistory"
        data-test="plex-languages-history"
      >
        <p v-if="query.data.value.history.length === 0" class="plex-languages__note">
          {{ t('admin.plex_languages.history.empty') }}
        </p>
        <ul v-else class="hb-list-card hb-list-card--flush">
          <li
            v-for="entry in query.data.value.history"
            :key="`${entry.at}:${entry.userId}:${entry.show}`"
            class="hb-list-card__row"
            data-test="plex-languages-change"
          >
            <div class="hb-list-card__main">
              <div class="hb-list-card__title">{{ entry.show }} · {{ entry.userName }}</div>
              <div class="hb-list-card__meta">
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
              </div>
              <div class="hb-list-card__meta">
                {{
                  [
                    dateFormat.format(new Date(entry.at)),
                    t(`admin.plex_languages.history.trigger_${entry.trigger}`),
                    t('admin.plex_languages.history.reference', { episode: entry.reference }),
                    t('admin.plex_languages.history.episodes', { count: entry.episodes }),
                  ].join(' · ')
                }}
              </div>
            </div>
          </li>
        </ul>
      </SettingsCard>
    </div>
  </section>
</template>

<style scoped>
.plex-languages__note {
  margin: 0;
  padding: 4px 0 14px;
  color: rgb(var(--v-theme-muted));
  font-size: var(--hb-text-secondary);
}
</style>
