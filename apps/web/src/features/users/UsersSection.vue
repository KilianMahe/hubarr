<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Section « Utilisateurs » des paramètres (`section-users`) : comptes de
// Hubarr, rôle, résumé des droits, dernière connexion ; ajout, modification
// (droits, mot de passe provisoire) et suppression. Le compte connecté ne
// peut pas se supprimer ; le serveur garde toujours un admin.
// Plex configuré (lot 7) : import des utilisateurs Plex et interrupteur de la
// connexion avec Plex ; de même pour Emby et Jellyfin (lot 29).
// Authentification unique OpenID Connect (lot 40) : réglage, comptes en
// attente de validation, pastille du fournisseur sur les comptes reliés.
import {
  MEDIA_AUTH_SERVICES,
  OIDC_DEFAULT_PROVIDER_NAME,
  type ManagedUser,
  type MediaAuthService,
  type PlexImportResponse,
} from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { ApiError } from '../../app/api/client';
import { useFormat } from '../../app/format';
import { isConfigured, serviceLabel } from '../../app/services';
import { useOptimisticToggle } from '../../app/optimistic-toggle';
import { useNotifyStore } from '../../app/stores/notify';
import { useSessionStore } from '../../app/stores/session';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import UserAvatar from '../../components/UserAvatar.vue';
import SettingRow from '../../components/ds/SettingRow.vue';
import SettingsCard from '../../components/ds/SettingsCard.vue';
import SettingsSectionHead from '../settings/SettingsSectionHead.vue';
import { msDelete, msEdit, msGroup, msHowToReg, msPersonAdd } from '../../components/symbols';
import MediaAccountsCard from './MediaAccountsCard.vue';
import OidcCard from './OidcCard.vue';
import PlexImportDialog from './PlexImportDialog.vue';
import UserDialog from './UserDialog.vue';
import { OIDC_SETTINGS_KEY, PLEX_AUTH_KEY, USERS_KEY, usersApi } from './users-api';

const { t, locale } = useI18n();
const format = useFormat();
const notify = useNotifyStore();
const session = useSessionStore();
const queryClient = useQueryClient();

const users = useQuery({ queryKey: USERS_KEY, queryFn: ({ signal }) => usersApi.list(signal) });

const plexConfigured = computed(() => isConfigured(session.services, 'plex'));
const mediaServers = computed(() =>
  MEDIA_AUTH_SERVICES.filter((service) => isConfigured(session.services, service)),
);
const plexSettings = useQuery({
  queryKey: PLEX_AUTH_KEY,
  queryFn: ({ signal }) => usersApi.plexSettings(signal),
  enabled: plexConfigured,
});
const plexLoginToggle = useOptimisticToggle<'login'>();
const savePlexSettings = useMutation({
  mutationFn: (loginEnabled: boolean) => usersApi.savePlexSettings({ loginEnabled }),
  onSuccess: (settings) => {
    queryClient.setQueryData(PLEX_AUTH_KEY, settings);
    notify.success(
      settings.loginEnabled ? 'users.plex.flash.enabled' : 'users.plex.flash.disabled',
    );
  },
  onError: () => {
    notify.error('error.generic.message');
  },
});
const importOpen = ref(false);

/** Nom du fournisseur d'authentification unique (pastille des comptes reliés). */
const oidcSettings = useQuery({
  queryKey: OIDC_SETTINGS_KEY,
  queryFn: ({ signal }) => usersApi.oidcSettings(signal),
});
const oidcProvider = computed(() => {
  const name = oidcSettings.data.value?.providerName.trim() ?? '';
  return name === '' ? OIDC_DEFAULT_PROVIDER_NAME : name;
});

async function onImported(result: PlexImportResponse): Promise<void> {
  notify.success('users.plex.flash.imported', { ...result });
  await queryClient.invalidateQueries({ queryKey: USERS_KEY });
}

/** Utilisateurs Emby et Jellyfin reliés au compte (import ou lien du suivi de lecture). */
function mediaLinks(user: ManagedUser): MediaAuthService[] {
  return MEDIA_AUTH_SERVICES.filter((service) =>
    service === 'emby' ? user.embyUserId !== null : user.jellyfinUserId !== null,
  );
}

/** Serveurs média par lesquels un compte se connecte (Plex, Emby, Jellyfin). */
function signInServices(user: ManagedUser): string[] {
  const plex = user.plexUsername === null ? [] : [serviceLabel('plex')];
  const oidc = user.oidcLinked ? [oidcProvider.value] : [];
  return [...plex, ...mediaLinks(user).map((service) => serviceLabel(service)), ...oidc];
}

/** Ligne d'un compte sans mot de passe local. */
function externalOnly(user: ManagedUser): string {
  const names = signInServices(user);
  return names.length === 0
    ? t('users.no_password')
    : t('users.external_only', {
        services: new Intl.ListFormat(locale.value, { type: 'disjunction' }).format(names),
      });
}

const dialogOpen = ref(false);
const editing = ref<ManagedUser | null>(null);
const removing = ref<ManagedUser | null>(null);
const confirmOpen = ref(false);

function askRemove(user: ManagedUser): void {
  removing.value = user;
  confirmOpen.value = true;
}

function openDialog(user: ManagedUser | null): void {
  editing.value = user;
  dialogOpen.value = true;
}

async function onSaved(user: ManagedUser): Promise<void> {
  notify.success(editing.value === null ? 'users.flash.created' : 'users.flash.saved', {
    name: user.displayName,
  });
  await queryClient.invalidateQueries({ queryKey: USERS_KEY });
  // Son propre compte : nom et e-mail du shell à jour.
  if (session.user?.id === user.id) await session.refreshServices();
}

const remove = useMutation({
  mutationFn: (user: ManagedUser) => usersApi.remove(user.id),
  onSuccess: async (_result, user) => {
    notify.success('users.flash.deleted', { name: user.displayName });
    await queryClient.invalidateQueries({ queryKey: USERS_KEY });
  },
  onError: (error) => {
    notify.error(
      error instanceof ApiError && error.code === 'LAST_ADMIN'
        ? 'users.error.last_admin'
        : 'error.generic.message',
    );
  },
});

/**
 * Résumé des droits : tous (admin), sinon services en écriture, en demande
 * (Seerr), en lecture et au niveau personnel (Plex, Emby).
 */
function summary(user: ManagedUser): string {
  if (user.role === 'admin') return t('users.summary.all');
  const levels = Object.values(user.permissions);
  if (levels.length === 0) return t('users.summary.none');
  return t('users.summary.counts', {
    write: levels.filter((level) => level === 'write').length,
    request: levels.filter((level) => level === 'request').length,
    read: levels.filter((level) => level === 'read').length,
    personal: levels.filter((level) => level === 'personal').length,
  });
}
</script>

<template>
  <section id="section-users" data-section="users">
    <SettingsSectionHead :title="t('users.title')" :description="t('users.description')">
      <template #actions>
        <v-btn
          color="primary"
          variant="flat"
          :prepend-icon="msPersonAdd"
          data-test="user-add"
          @click="openDialog(null)"
          >{{ t('users.action.add') }}</v-btn
        >
      </template>
    </SettingsSectionHead>

    <div class="hb-stack">
      <v-progress-linear v-if="users.isPending.value" indeterminate color="primary" />
      <v-alert v-else-if="users.isError.value" type="error" variant="tonal">{{
        t('error.generic.message')
      }}</v-alert>
      <ul v-else-if="users.data.value" class="hb-list-card" :aria-label="t('users.title')">
        <li
          v-for="user in users.data.value.users"
          :key="user.id"
          class="hb-list-card__row"
          :data-test="`user-row-${user.id}`"
        >
          <UserAvatar :user="user" class="align-self-start" />
          <div class="hb-list-card__main">
            <div class="hb-list-card__title">
              <span class="text-truncate">{{ user.displayName }}</span>
              <v-chip
                size="x-small"
                :color="user.role === 'admin' ? 'primary' : undefined"
                variant="tonal"
                >{{ t(`users.role.${user.role}`) }}</v-chip
              >
              <v-chip v-if="user.id === session.user?.id" size="x-small" variant="outlined">{{
                t('users.you')
              }}</v-chip>
              <v-chip
                v-if="user.plexUsername !== null"
                size="x-small"
                variant="outlined"
                :data-test="`user-plex-${user.id}`"
                >{{ t('users.plex.chip', { name: user.plexUsername }) }}</v-chip
              >
              <v-chip
                v-for="service in mediaLinks(user)"
                :key="service"
                size="x-small"
                variant="outlined"
                :data-test="`user-${service}-${user.id}`"
                >{{ serviceLabel(service) }}</v-chip
              >
              <v-chip
                v-if="user.oidcLinked"
                size="x-small"
                variant="outlined"
                :data-test="`user-oidc-${user.id}`"
                >{{ oidcProvider }}</v-chip
              >
            </div>
            <div class="hb-list-card__meta text-break">{{ user.email }}</div>
            <div class="hb-list-card__meta" data-test="user-summary">{{ summary(user) }}</div>
            <div
              v-if="!user.hasPassword"
              class="hb-list-card__meta"
              :data-test="`user-sign-in-only-${user.id}`"
            >
              {{ externalOnly(user) }}
            </div>
            <div class="hb-list-card__meta">
              {{
                user.lastLoginAt === null
                  ? t('users.last_login.never')
                  : t('users.last_login.at', { date: format.dateTime(user.lastLoginAt) })
              }}
            </div>
          </div>
          <div class="hb-list-card__actions">
            <v-btn
              :icon="msEdit"
              variant="text"
              :aria-label="t('users.action.edit', { name: user.displayName })"
              :data-test="`user-edit-${user.id}`"
              @click="openDialog(user)"
            />
            <v-btn
              v-if="user.id !== session.user?.id"
              :icon="msDelete"
              variant="text"
              color="error"
              :aria-label="t('users.action.delete', { name: user.displayName })"
              :data-test="`user-delete-${user.id}`"
              @click="askRemove(user)"
            />
          </div>
        </li>
      </ul>

      <SettingsCard
        v-if="plexConfigured"
        :title="t('users.plex.title')"
        :icon="msHowToReg"
        :description="t('users.plex.description')"
        data-test="users-plex"
      >
        <template #actions>
          <v-btn
            variant="tonal"
            color="primary"
            :prepend-icon="msGroup"
            data-test="users-plex-import"
            @click="importOpen = true"
            >{{ t('users.plex.action.import') }}</v-btn
          >
        </template>
        <SettingRow
          v-slot="{ labelId, helpId }"
          :title="t('users.plex.login_enabled')"
          :help="t('users.plex.login_enabled_hint')"
          inline
        >
          <v-switch
            :model-value="
              plexLoginToggle.value('login', plexSettings.data.value?.loginEnabled ?? false)
            "
            :loading="plexSettings.isPending.value || savePlexSettings.isPending.value"
            :disabled="plexSettings.isPending.value"
            :aria-labelledby="labelId"
            :aria-describedby="helpId"
            color="primary"
            inset
            hide-details
            data-test="users-plex-login"
            data-setting="plex-login"
            @update:model-value="
              (value) =>
                plexLoginToggle.run('login', value === true, () =>
                  savePlexSettings.mutateAsync(value === true),
                )
            "
          />
        </SettingRow>
      </SettingsCard>

      <MediaAccountsCard v-for="service in mediaServers" :key="service" :service="service" />
      <OidcCard />
    </div>

    <UserDialog v-model="dialogOpen" :user="editing" @saved="onSaved" />
    <PlexImportDialog v-model="importOpen" @imported="onImported" />
    <ConfirmDialog
      v-model="confirmOpen"
      danger
      :message="removing === null ? '' : t('users.delete_confirm', { name: removing.displayName })"
      :confirm-label="t('common.action.delete')"
      @confirm="removing && remove.mutate(removing)"
    />
  </section>
</template>
