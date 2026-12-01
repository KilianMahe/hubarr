<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Section « Utilisateurs » des paramètres (`section-users`) : comptes de
// Hubarr, rôle, résumé des droits, dernière connexion ; ajout, modification
// (droits, mot de passe provisoire) et suppression. Le compte connecté ne
// peut pas se supprimer ; le serveur garde toujours un admin.
// Plex configuré (lot 7) : import des utilisateurs Plex et interrupteur de la
// connexion avec Plex.
import type { ManagedUser, PlexImportResponse } from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { ApiError } from '../../app/api/client';
import { useFormat } from '../../app/format';
import { isConfigured } from '../../app/services';
import { useNotifyStore } from '../../app/stores/notify';
import { useSessionStore } from '../../app/stores/session';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import UserAvatar from '../../components/UserAvatar.vue';
import { msDelete, msEdit, msGroup, msPersonAdd } from '../../components/symbols';
import PlexImportDialog from './PlexImportDialog.vue';
import UserDialog from './UserDialog.vue';
import { PLEX_AUTH_KEY, USERS_KEY, usersApi } from './users-api';

const { t } = useI18n();
const format = useFormat();
const notify = useNotifyStore();
const session = useSessionStore();
const queryClient = useQueryClient();

const users = useQuery({ queryKey: USERS_KEY, queryFn: ({ signal }) => usersApi.list(signal) });

const plexConfigured = computed(() => isConfigured(session.services, 'plex'));
const plexSettings = useQuery({
  queryKey: PLEX_AUTH_KEY,
  queryFn: ({ signal }) => usersApi.plexSettings(signal),
  enabled: plexConfigured,
});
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

async function onImported(result: PlexImportResponse): Promise<void> {
  notify.success('users.plex.flash.imported', { ...result });
  await queryClient.invalidateQueries({ queryKey: USERS_KEY });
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

/** Résumé des droits : tous (admin), sinon services en écriture, en demande (Seerr) et en lecture. */
function summary(user: ManagedUser): string {
  if (user.role === 'admin') return t('users.summary.all');
  const levels = Object.values(user.permissions);
  if (levels.length === 0) return t('users.summary.none');
  return t('users.summary.counts', {
    write: levels.filter((level) => level === 'write').length,
    request: levels.filter((level) => level === 'request').length,
    read: levels.filter((level) => level === 'read').length,
  });
}
</script>

<template>
  <section id="section-users" data-section="users">
    <div class="d-flex flex-wrap align-center ga-2 mb-1">
      <h2 class="text-title-large flex-grow-1">{{ t('users.title') }}</h2>
      <v-btn
        color="primary"
        variant="flat"
        :prepend-icon="msPersonAdd"
        data-test="user-add"
        @click="openDialog(null)"
        >{{ t('users.action.add') }}</v-btn
      >
    </div>
    <p class="text-body-medium text-muted mb-4">{{ t('users.description') }}</p>

    <v-card v-if="plexConfigured" variant="outlined" class="mb-4 pa-4" data-test="users-plex">
      <div class="d-flex flex-wrap align-center ga-3">
        <div class="flex-grow-1">
          <h3 class="text-title-medium">{{ t('users.plex.title') }}</h3>
          <p class="text-body-small text-muted mb-0">{{ t('users.plex.description') }}</p>
        </div>
        <v-btn
          variant="tonal"
          :prepend-icon="msGroup"
          data-test="users-plex-import"
          @click="importOpen = true"
          >{{ t('users.plex.action.import') }}</v-btn
        >
      </div>
      <v-switch
        :model-value="plexSettings.data.value?.loginEnabled ?? false"
        :loading="plexSettings.isPending.value || savePlexSettings.isPending.value"
        :disabled="plexSettings.isPending.value"
        :label="t('users.plex.login_enabled')"
        :hint="t('users.plex.login_enabled_hint')"
        persistent-hint
        color="primary"
        class="mt-2"
        data-test="users-plex-login"
        @update:model-value="(value) => savePlexSettings.mutate(value === true)"
      />
    </v-card>

    <v-progress-linear v-if="users.isPending.value" indeterminate color="primary" />
    <v-alert v-else-if="users.isError.value" type="error" variant="tonal">{{
      t('error.generic.message')
    }}</v-alert>
    <v-card v-else-if="users.data.value" variant="outlined">
      <v-list lines="two" class="py-0">
        <template v-for="(user, index) in users.data.value.users" :key="user.id">
          <v-divider v-if="index > 0" />
          <v-list-item :data-test="`user-row-${user.id}`">
            <template #prepend>
              <UserAvatar :user="user" class="me-3" />
            </template>
            <v-list-item-title class="d-flex flex-wrap align-center ga-2">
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
            </v-list-item-title>
            <v-list-item-subtitle>
              <span>{{ user.email }}</span>
              <span class="d-block" data-test="user-summary">{{ summary(user) }}</span>
              <span
                v-if="!user.hasPassword"
                class="d-block"
                :data-test="`user-plex-only-${user.id}`"
                >{{ t('users.plex.only') }}</span
              >
              <span class="d-block">{{
                user.lastLoginAt === null
                  ? t('users.last_login.never')
                  : t('users.last_login.at', { date: format.dateTime(user.lastLoginAt) })
              }}</span>
            </v-list-item-subtitle>
            <template #append>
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
            </template>
          </v-list-item>
        </template>
      </v-list>
    </v-card>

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
