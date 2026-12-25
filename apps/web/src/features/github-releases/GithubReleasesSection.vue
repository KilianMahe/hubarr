<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Section « Releases GitHub » des paramètres (groupe Automatisations,
// Vikunja #287), réservée aux admins comme toute la page : dépôts publics
// suivis (`owner/repo` ou adresse GitHub), relus chaque jour par la tâche
// planifiée `github_releases` ; chaque nouvelle release est notifiée
// (événement « Nouvelle release GitHub » des canaux, dont ntfy). Par dépôt :
// dernière release (lien), dates de publication et du dernier relevé, erreur,
// activation et retrait. « Vérifier maintenant », « Envoyer un test », et
// jeton GitHub facultatif (jamais réaffiché) contre la limite de l'API.
import {
  githubReleaseTestResponseSchema,
  githubReleasesResponseSchema,
  type GithubReleasesResponse,
  type GithubWatchedRepo,
} from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { api } from '../../app/api/client';
import { apiErrorText } from '../../app/api/error-text';
import { useFormat } from '../../app/format';
import { useNotifyStore } from '../../app/stores/notify';
import SettingRow from '../../components/ds/SettingRow.vue';
import SettingsCard from '../../components/ds/SettingsCard.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import {
  msAdd,
  msDelete,
  msLock,
  msOpenInNew,
  msRefresh,
  msSend,
  msUpdate,
} from '../../components/symbols';
import SettingsSectionHead from '../settings/SettingsSectionHead.vue';
import { settingsLocation } from '../settings/sections';

const KEY = ['admin', 'settings', 'github-releases'] as const;
const URL = '/api/admin/settings/github-releases';
const { t } = useI18n();
const format = useFormat();
const notify = useNotifyStore();
const queryClient = useQueryClient();

const query = useQuery({
  queryKey: KEY,
  queryFn: ({ signal }) => api.get(URL, githubReleasesResponseSchema, signal),
});
const repos = computed(() => query.data.value?.repos ?? []);

const store = (data: GithubReleasesResponse) => {
  queryClient.setQueryData(KEY, data);
};
const onError = (error: unknown) => {
  notify.error('common.labels.text', { text: apiErrorText(error, t, 'error.generic.message') });
};
/** Chemin d'un dépôt dans les routes (`owner/repo`, chaque partie encodée). */
const repoPath = (repo: string) => repo.split('/').map(encodeURIComponent).join('/');

const newRepo = ref('');
const add = useMutation({
  mutationFn: () =>
    api.post(`${URL}/repos/add`, { repo: newRepo.value }, githubReleasesResponseSchema),
  onSuccess: (data) => {
    store(data);
    newRepo.value = '';
    notify.success('admin.github_releases.added');
  },
  onError,
});

/** Dépôt dont l'activation ou le retrait est en cours. */
const pending = ref<string | null>(null);
const toggle = useMutation({
  mutationFn: (item: GithubWatchedRepo) => {
    pending.value = item.repo;
    return api.post(
      `${URL}/repos/${repoPath(item.repo)}/edit`,
      { enabled: !item.enabled },
      githubReleasesResponseSchema,
    );
  },
  onSuccess: store,
  onError,
  onSettled: () => {
    pending.value = null;
  },
});
const remove = useMutation({
  mutationFn: (item: GithubWatchedRepo) => {
    pending.value = item.repo;
    return api.post(`${URL}/repos/${repoPath(item.repo)}/delete`, {}, githubReleasesResponseSchema);
  },
  onSuccess: (data) => {
    store(data);
    notify.success('admin.github_releases.removed');
  },
  onError,
  onSettled: () => {
    pending.value = null;
  },
});

const check = useMutation({
  mutationFn: () => api.post(`${URL}/check`, {}, githubReleasesResponseSchema),
  onSuccess: (data) => {
    store(data);
    notify.success('admin.github_releases.checked', undefined, { history: false });
  },
  onError,
});
const test = useMutation({
  mutationFn: () => api.post(`${URL}/test`, {}, githubReleaseTestResponseSchema),
  onSuccess: ({ outcome }) => {
    if (outcome === 'sent') notify.success('admin.github_releases.test_sent');
    else if (outcome === 'failed') notify.error('admin.github_releases.test_failed');
    else notify.error('admin.github_releases.test_skipped');
  },
  onError,
});

const token = ref('');
const saveToken = useMutation({
  mutationFn: (value: string) =>
    api.post(`${URL}/token`, { token: value }, githubReleasesResponseSchema),
  onSuccess: (data, value) => {
    store(data);
    token.value = '';
    notify.success(
      value === '' ? 'admin.github_releases.token_cleared' : 'admin.github_releases.token_saved',
    );
  },
  onError,
});

/** Ligne d'état d'un dépôt : dernière release, ou pourquoi il n'y en a pas. */
function releaseMeta(item: GithubWatchedRepo): string {
  if (item.release === null) {
    return item.checkedAt === null || item.error !== null
      ? t('admin.github_releases.never_checked')
      : t('admin.github_releases.no_release');
  }
  return item.release.publishedAt === null
    ? item.release.tag
    : t('admin.github_releases.published', {
        tag: item.release.tag,
        date: format.date(item.release.publishedAt),
      });
}
</script>

<template>
  <section id="section-github-releases" data-section="github-releases">
    <SettingsSectionHead
      :title="t('admin.github_releases.title')"
      :description="t('admin.github_releases.description')"
    />

    <v-progress-linear v-if="query.isPending.value" indeterminate color="primary" />
    <v-alert v-else-if="query.isError.value" type="error" variant="tonal">{{
      t('error.generic.message')
    }}</v-alert>
    <div v-else-if="query.data.value" class="hb-stack">
      <v-alert
        v-if="!query.data.value.taskEnabled"
        type="warning"
        variant="tonal"
        data-test="github-releases-task-off"
      >
        {{ t('admin.github_releases.task_disabled') }}
        <router-link :to="settingsLocation('tasks')">{{
          t('admin.github_releases.open_tasks')
        }}</router-link>
      </v-alert>
      <v-alert
        v-if="!query.data.value.notified"
        type="info"
        variant="tonal"
        data-test="github-releases-not-notified"
      >
        {{ t('admin.github_releases.not_notified') }}
        <router-link :to="settingsLocation('notifications')">{{
          t('admin.github_releases.open_notifications')
        }}</router-link>
      </v-alert>

      <SettingsCard
        :title="t('admin.github_releases.repos_title')"
        :icon="msUpdate"
        data-test="github-releases-repos"
        data-setting="github-releases-repos"
      >
        <v-form class="github-releases__add" @submit.prevent="add.mutate()">
          <v-text-field
            v-model.trim="newRepo"
            :label="t('admin.github_releases.add_label')"
            :placeholder="t('admin.github_releases.add_placeholder')"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            density="compact"
            hide-details
            data-test="github-releases-add-input"
          />
          <v-btn
            type="submit"
            color="primary"
            variant="tonal"
            :prepend-icon="msAdd"
            :disabled="newRepo === ''"
            :loading="add.isPending.value"
            data-test="github-releases-add"
            >{{ t('admin.github_releases.add') }}</v-btn
          >
        </v-form>

        <p
          v-if="repos.length === 0"
          class="github-releases__note"
          data-test="github-releases-empty"
        >
          {{ t('admin.github_releases.empty') }}
        </p>
        <ul v-else class="hb-list-card hb-list-card--flush">
          <li
            v-for="item in repos"
            :key="item.repo"
            class="hb-list-card__row"
            :data-repo="item.repo"
            data-test="github-releases-row"
          >
            <div class="hb-list-card__main">
              <div class="hb-list-card__title">
                <a
                  :href="`https://github.com/${item.repo}`"
                  target="_blank"
                  rel="noopener"
                  class="github-releases__link"
                  >{{ item.repo }}</a
                >
              </div>
              <div class="hb-list-card__meta">
                <a
                  v-if="item.release"
                  :href="item.release.url"
                  target="_blank"
                  rel="noopener"
                  class="github-releases__link"
                  data-test="github-releases-release"
                  >{{ releaseMeta(item)
                  }}<v-icon :icon="msOpenInNew" size="14" class="ms-1" aria-hidden="true"
                /></a>
                <span v-else data-test="github-releases-release">{{ releaseMeta(item) }}</span>
                <template v-if="item.checkedAt">
                  ·
                  {{
                    t('admin.github_releases.checked_at', { date: format.dateTime(item.checkedAt) })
                  }}</template
                >
              </div>
              <div
                v-if="item.error"
                class="hb-list-card__meta text-error"
                data-test="github-releases-error"
              >
                {{ t(`admin.github_releases.errors.${item.error}`) }}
              </div>
            </div>
            <div class="hb-list-card__actions">
              <StatusChip
                v-if="!item.enabled"
                color="neutral"
                :label="t('admin.github_releases.paused')"
                class="me-1"
              />
              <v-switch
                :model-value="item.enabled"
                :aria-label="t('admin.github_releases.enabled', { repo: item.repo })"
                :loading="pending === item.repo && toggle.isPending.value"
                :disabled="pending === item.repo"
                hide-details
                density="compact"
                data-test="github-releases-toggle"
                @update:model-value="toggle.mutate(item)"
              />
              <v-btn
                :icon="msDelete"
                :aria-label="t('admin.github_releases.remove', { repo: item.repo })"
                :title="t('admin.github_releases.remove', { repo: item.repo })"
                :loading="pending === item.repo && remove.isPending.value"
                variant="text"
                color="error"
                data-test="github-releases-remove"
                @click="remove.mutate(item)"
              />
            </div>
          </li>
        </ul>

        <div class="github-releases__actions">
          <p
            v-if="query.data.value.taskEnabled && query.data.value.nextRunAt"
            class="github-releases__note flex-grow-1"
            data-test="github-releases-next"
          >
            {{
              t('admin.github_releases.next_run', {
                date: format.dateTime(query.data.value.nextRunAt),
              })
            }}
          </p>
          <v-btn
            variant="tonal"
            color="primary"
            :prepend-icon="msSend"
            :loading="test.isPending.value"
            data-test="github-releases-test"
            @click="test.mutate()"
            >{{ t('admin.github_releases.test') }}</v-btn
          >
          <v-btn
            variant="tonal"
            color="primary"
            :prepend-icon="msRefresh"
            :disabled="repos.length === 0"
            :loading="check.isPending.value"
            data-test="github-releases-check"
            @click="check.mutate()"
            >{{ t('admin.github_releases.check') }}</v-btn
          >
        </div>
      </SettingsCard>

      <SettingsCard
        :title="t('admin.github_releases.token_title')"
        :icon="msLock"
        data-setting="github-releases-token"
      >
        <v-form @submit.prevent="saveToken.mutate(token)">
          <SettingRow
            v-slot="{ labelId, helpId }"
            :title="t('admin.github_releases.token_label')"
            :help="t('admin.github_releases.token_hint')"
          >
            <v-text-field
              v-model.trim="token"
              type="password"
              :aria-labelledby="labelId"
              :aria-describedby="helpId"
              :placeholder="
                query.data.value.tokenSet ? t('admin.github_releases.token_placeholder_set') : ''
              "
              autocomplete="off"
              density="compact"
              hide-details
              data-test="github-releases-token"
            />
          </SettingRow>
          <div class="github-releases__actions">
            <p class="github-releases__note flex-grow-1" data-test="github-releases-token-state">
              {{
                query.data.value.tokenSet
                  ? t('admin.github_releases.token_set')
                  : t('admin.github_releases.token_unset')
              }}
            </p>
            <v-btn
              v-if="query.data.value.tokenSet"
              variant="text"
              color="error"
              :loading="saveToken.isPending.value && token === ''"
              data-test="github-releases-token-clear"
              @click="saveToken.mutate('')"
              >{{ t('admin.github_releases.token_clear') }}</v-btn
            >
            <v-btn
              type="submit"
              color="primary"
              variant="flat"
              :disabled="token === ''"
              :loading="saveToken.isPending.value && token !== ''"
              data-test="github-releases-token-save"
              >{{ t('common.action.save') }}</v-btn
            >
          </div>
        </v-form>
      </SettingsCard>
    </div>
  </section>
</template>

<style scoped>
.github-releases__add {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 4px 0 12px;
}
.github-releases__add > .v-text-field {
  flex: 1 1 240px;
}
.github-releases__note {
  margin: 0;
  padding: 8px 0 14px;
  color: rgb(var(--v-theme-muted));
  font-size: var(--hb-text-secondary);
}
.github-releases__link {
  color: inherit;
  overflow-wrap: anywhere;
}
/* Pied d'une carte : texte d'état à gauche, boutons à droite. */
.github-releases__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px 16px;
  padding: 4px 0 14px;
}
.github-releases__actions .github-releases__note {
  padding: 0;
}
</style>
