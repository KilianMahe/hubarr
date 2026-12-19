<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Profil (`profile/index.html.twig`) : avatar (envoi, suppression, initiales à
// défaut), informations, nom affiché et mot de passe (un seul envoi, tout ou
// rien : MEMOIRE D45), statistiques, préférences d'affichage du compte,
// aperçu de la watchlist et compte Tracearr (« Vu », lot 7) quand le service
// est configuré. Habillage Cinéma (design/cinema/DESIGN.md §4 bis, modèle
// Paramètres) : cartes de réglages (`SettingsCard`, `SettingRow`).
import {
  AVATAR_MAX_BYTES,
  AVATAR_MIME_TYPES,
  DISPLAY_NAME_MAX_LENGTH,
  profileResponseSchema,
  type ProfileResponse,
} from '@hubarr/shared';
import {
  msBarChart,
  msBookmark,
  msDelete,
  msLock,
  msPerson,
  msPhotoCamera,
} from '../../components/symbols';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import PageHeader from '../../components/ds/PageHeader.vue';
import SettingRow from '../../components/ds/SettingRow.vue';
import SettingsCard from '../../components/ds/SettingsCard.vue';
import { ApiError, api, validationMessages } from '../../app/api/client';
import { isConfigured } from '../../app/services';
import { useNotifyStore } from '../../app/stores/notify';
import { useSessionStore } from '../../app/stores/session';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import EmptyState from '../../components/EmptyState.vue';
import PasswordField from '../../components/PasswordField.vue';
import UserAvatar from '../../components/UserAvatar.vue';
import { avatarProblem, membershipOf } from './membership';
import DisplayPreferencesCard from './DisplayPreferencesCard.vue';
import ProfileActivityCard from './ProfileActivityCard.vue';
import PushNotificationsCard from './PushNotificationsCard.vue';
import ImportFollowsCard from './ImportFollowsCard.vue';
import PersonalKeyCard from './PersonalKeyCard.vue';
import OidcLinkCard from './OidcLinkCard.vue';
import TracearrLinkCard from './TracearrLinkCard.vue';
import PlexLanguagesProfileCard from '../plex-languages/PlexLanguagesProfileCard.vue';

const PROFILE_KEY = ['profile'] as const;
const TMDB_POSTER = 'https://image.tmdb.org/t/p/w185';

const { t, locale } = useI18n();
const session = useSessionStore();
const notify = useNotifyStore();
const queryClient = useQueryClient();

const profile = useQuery({
  queryKey: PROFILE_KEY,
  queryFn: ({ signal }) => api.get('/api/profil', profileResponseSchema, signal),
});

const form = reactive({
  displayName: '',
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
});
const errors = ref<string[]>([]);
watch(
  () => profile.data.value?.displayNameRaw,
  (value) => {
    if (value !== undefined) form.displayName = value;
  },
  { immediate: true },
);

function received(next: ProfileResponse): void {
  queryClient.setQueryData(PROFILE_KEY, next);
  session.setUser(next.user);
}

const save = useMutation({
  mutationFn: () => api.post('/api/profil', { ...form }, profileResponseSchema),
  onMutate: () => (errors.value = []),
  onSuccess: (next) => {
    received(next);
    Object.assign(form, { currentPassword: '', newPassword: '', confirmPassword: '' });
    notify.success('flash.profile.updated');
  },
  onError: (error) => {
    const messages = validationMessages(error);
    errors.value = messages.length > 0 ? messages : ['error.generic.message'];
  },
});

const fileInput = ref<HTMLInputElement | null>(null);
const upload = useMutation({
  mutationFn: (file: File) => api.post('/api/profil/avatar', file, profileResponseSchema),
  onSuccess: (next) => {
    received(next);
    notify.success('flash.profile.avatar_updated');
  },
  onError: (error) => {
    const code = error instanceof ApiError ? error.code : null;
    notify.error(
      code === 'PAYLOAD_TOO_LARGE'
        ? 'flash.profile.avatar_too_big'
        : code === 'AVATAR_INVALID_TYPE'
          ? 'flash.profile.avatar_invalid_mime'
          : 'flash.profile.avatar_upload_failed',
    );
  },
});
const removeAvatar = useMutation({
  mutationFn: () => api.post('/api/profil/avatar/delete', undefined, profileResponseSchema),
  onSuccess: (next) => {
    received(next);
    notify.success('flash.profile.avatar_deleted');
  },
  onError: () => {
    notify.error('error.generic.message');
  },
});
const confirmDelete = ref(false);

function onFileChosen(event: Event): void {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  const problem = avatarProblem(file, AVATAR_MAX_BYTES, AVATAR_MIME_TYPES);
  if (problem !== null) {
    notify.error(problem);
    return;
  }
  upload.mutate(file);
}

const roleKey = computed(() =>
  profile.data.value?.user.role === 'admin'
    ? 'profile.stats.role_admin'
    : 'profile.stats.role_user',
);
const membership = computed(() =>
  profile.data.value ? membershipOf(profile.data.value.createdAt) : null,
);
const dateOf = (iso: string | null) =>
  iso === null
    ? '—'
    : new Intl.DateTimeFormat(locale.value, { dateStyle: 'long' }).format(new Date(iso));
</script>

<template>
  <v-container fluid class="hb-page profile-page" data-test="profile-page">
    <PageHeader :title="t('profile.title')" />
    <div v-if="profile.isPending.value" class="d-flex justify-center pa-12">
      <v-progress-circular indeterminate color="primary" :aria-label="t('common.status.loading')" />
    </div>
    <EmptyState
      v-else-if="profile.isError.value || !profile.data.value"
      :title="t('error.generic.title')"
      :text="t('error.generic.message')"
    >
      <v-btn color="primary" variant="flat" @click="profile.refetch()">{{
        t('error.action.retry')
      }}</v-btn>
    </EmptyState>

    <div v-else class="profile-grid">
      <div class="hb-stack">
        <v-card class="profile-identity" data-test="profile-identity">
          <UserAvatar :user="profile.data.value.user" :size="112" class="mb-3" />
          <div class="profile-identity__name">{{ profile.data.value.user.displayName }}</div>
          <div class="text-body-medium text-muted text-break mb-3">
            {{ profile.data.value.user.email }}
          </div>
          <v-chip color="primary" variant="tonal" size="small" class="mb-4">{{
            t(
              profile.data.value.user.role === 'admin'
                ? 'profile.stats.role_admin_short'
                : 'profile.stats.role_user_short',
            )
          }}</v-chip>
          <input
            ref="fileInput"
            type="file"
            :accept="AVATAR_MIME_TYPES.join(',')"
            class="d-none"
            data-test="avatar-input"
            @change="onFileChosen"
          />
          <div class="d-flex flex-wrap justify-center ga-2">
            <v-btn
              :prepend-icon="msPhotoCamera"
              :loading="upload.isPending.value"
              color="primary"
              variant="tonal"
              @click="fileInput?.click()"
              >{{ t('profile.avatar.upload_button') }}</v-btn
            >
            <v-btn
              v-if="profile.data.value.user.avatarUrl"
              :prepend-icon="msDelete"
              :loading="removeAvatar.isPending.value"
              color="error"
              variant="outlined"
              @click="confirmDelete = true"
              >{{ t('profile.avatar.delete') }}</v-btn
            >
          </div>
          <div class="text-body-small text-muted mt-2">{{ t('profile.avatar.hint') }}</div>
        </v-card>

        <SettingsCard :title="t('profile.stats.section')" :icon="msBarChart">
          <p class="profile-stats__watchlist num">
            {{ t('profile.stats.watchlist_label', { count: profile.data.value.watchlist.count }) }}
          </p>
          <dl class="hb-facts" data-test="profile-stats">
            <template v-if="membership">
              <dt>{{ t('profile.stats.member_since') }}</dt>
              <dd class="num">{{ t(membership.key, { count: membership.count }) }}</dd>
            </template>
            <dt>{{ t('profile.stats.role') }}</dt>
            <dd>{{ t(roleKey) }}</dd>
          </dl>
        </SettingsCard>
      </div>

      <div class="hb-stack">
        <v-form class="hb-stack" @submit.prevent="save.mutate()">
          <SettingsCard :title="t('profile.identity.section')" :icon="msPerson">
            <v-alert
              v-if="errors.length"
              type="error"
              variant="tonal"
              class="my-2"
              data-test="profile-errors"
            >
              <ul class="ps-4">
                <li v-for="message in errors" :key="message">{{ t(message) }}</li>
              </ul>
            </v-alert>
            <SettingRow
              v-slot="{ labelId, helpId }"
              :title="t('profile.identity.display_name')"
              :help="t('profile.identity.display_name_help')"
            >
              <v-text-field
                v-model="form.displayName"
                :aria-labelledby="labelId"
                :aria-describedby="helpId"
                :counter="DISPLAY_NAME_MAX_LENGTH"
                :maxlength="DISPLAY_NAME_MAX_LENGTH"
                autocomplete="name"
                data-test="profile-display-name"
              />
            </SettingRow>
            <dl class="hb-facts profile-facts">
              <dt>{{ t('profile.identity.email') }}</dt>
              <dd>{{ profile.data.value.user.email }}</dd>
              <dt>{{ t('profile.identity.role') }}</dt>
              <dd>{{ t(roleKey) }}</dd>
              <dt>{{ t('profile.identity.registered_on') }}</dt>
              <dd class="num">{{ dateOf(profile.data.value.createdAt) }}</dd>
              <dt>{{ t('profile.identity.last_login') }}</dt>
              <dd class="num">{{ dateOf(profile.data.value.lastLoginAt) }}</dd>
            </dl>
          </SettingsCard>

          <SettingsCard
            :title="t('profile.password.section')"
            :icon="msLock"
            :description="profile.data.value.plexAccount ? undefined : t('profile.password.hint')"
          >
            <p
              v-if="profile.data.value.plexAccount"
              class="text-body-medium text-muted py-2"
              data-test="profile-password-plex"
            >
              {{ t('profile.password.plex') }}
            </p>
            <div v-else class="profile-passwords">
              <PasswordField
                v-model="form.currentPassword"
                :label="t('profile.password.current')"
                autocomplete="current-password"
                data-test="profile-current-password"
              />
              <v-row density="compact">
                <v-col cols="12" sm="6">
                  <PasswordField
                    v-model="form.newPassword"
                    :label="t('profile.password.new')"
                    autocomplete="new-password"
                    data-test="profile-new-password"
                  />
                </v-col>
                <v-col cols="12" sm="6">
                  <PasswordField
                    v-model="form.confirmPassword"
                    :label="t('profile.password.confirm')"
                    autocomplete="new-password"
                    data-test="profile-confirm-password"
                  />
                </v-col>
              </v-row>
            </div>
          </SettingsCard>
          <div class="hb-form__actions">
            <v-btn
              type="submit"
              color="primary"
              variant="flat"
              :loading="save.isPending.value"
              data-test="profile-save"
              >{{ t('profile.identity.save') }}</v-btn
            >
          </div>
        </v-form>

        <DisplayPreferencesCard />

        <OidcLinkCard />

        <TracearrLinkCard v-if="isConfigured(session.services, 'tracearr')" />

        <PersonalKeyCard v-if="session.services.bookorbitPersonal === true" service="bookorbit" />

        <PersonalKeyCard
          v-if="session.services.audiobookshelfPersonal === true"
          service="audiobookshelf"
        />

        <PlexLanguagesProfileCard
          v-if="isConfigured(session.services, 'plex')"
          :plex-account="profile.data.value.plexAccount"
        />

        <PushNotificationsCard />

        <ImportFollowsCard />

        <ProfileActivityCard />

        <SettingsCard
          v-if="profile.data.value.watchlist.recent.length"
          :title="t('profile.watchlist_preview.title')"
          :icon="msBookmark"
        >
          <ul class="profile-watchlist hb-poster-cols--sheet">
            <li
              v-for="item in profile.data.value.watchlist.recent"
              :key="`${item.mediaType}-${item.tmdbId}`"
            >
              <v-img
                v-if="item.posterPath"
                :src="`${TMDB_POSTER}${item.posterPath}`"
                :aspect-ratio="2 / 3"
                cover
                class="profile-watchlist__poster bg-surface-alt"
                alt=""
              />
              <div v-else class="profile-watchlist__poster profile-watchlist__poster--empty" />
              <div class="text-body-medium mt-1 text-truncate">{{ item.title }}</div>
              <div class="text-body-small text-muted num">
                {{
                  t(
                    item.mediaType === 'movie'
                      ? 'profile.watchlist_preview.type_film'
                      : 'profile.watchlist_preview.type_tv',
                  )
                }}
                <template v-if="item.year"> · {{ item.year }}</template>
              </div>
            </li>
          </ul>
        </SettingsCard>
      </div>
    </div>

    <ConfirmDialog
      v-model="confirmDelete"
      :message="t('profile.avatar.delete_confirm')"
      :confirm-label="t('profile.avatar.delete')"
      danger
      @confirm="removeAvatar.mutate()"
    />
  </v-container>
</template>

<style scoped>
/* Contenu de 1100 px au plus, centré ; colonne du compte (avatar, statistiques)
   à gauche sur PC, réglages à droite (modèle Paramètres). */
.profile-page {
  max-width: calc(1100px + 2 * var(--hb-page-margin));
  margin-inline: auto;
}
.profile-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}
@media (min-width: 960px) {
  .profile-grid {
    grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
  }
}
.profile-identity {
  padding: var(--hb-card-padding);
  text-align: center;
}
.profile-identity__name {
  font-family: var(--hb-font-heading);
  font-size: 20px;
  font-weight: 700;
}
.profile-stats__watchlist {
  margin: 8px 0 0;
  font-weight: 700;
}
.profile-facts {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  padding-top: 14px;
}
.profile-passwords {
  padding: 8px 0 4px;
}
.profile-watchlist {
  display: grid;
  grid-template-columns: repeat(var(--hb-poster-cols), minmax(0, 1fr));
  gap: 16px var(--hb-poster-gap);
  margin: 0;
  padding: 8px 0 14px;
  list-style: none;
}
.profile-watchlist__poster {
  border-radius: var(--hb-radius-tile);
}
.profile-watchlist__poster--empty {
  aspect-ratio: 2 / 3;
  background: rgb(var(--v-theme-surface-alt));
}
</style>
