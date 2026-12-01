<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Création ou modification d'un compte : e-mail, nom affiché, mot de passe
// provisoire (obligatoire à la création, facultatif ensuite), rôle et, pour un
// utilisateur, droits par service (aucun, lecture, écriture ; demande pour
// Seerr) et par instance Radarr/Sonarr. Un admin a tous les droits : l'éditeur
// est alors masqué. Seerr configuré : utilisateur Seerr au nom duquel partent
// les demandes du compte (automatique ou choisi). Emby configuré : utilisateur
// Emby relié (« Reprendre » et « À suivre » de la page Emby, lot 8.2).
import {
  PASSWORD_MIN_LENGTH,
  type ManagedUser,
  type UserPermissions,
  type UserRole,
} from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { VBottomSheet, VDialog } from 'vuetify/components';
import { ApiError, validationMessages } from '../../app/api/client';
import { isConfigured } from '../../app/services';
import { useSessionStore } from '../../app/stores/session';
import DialogTitle from '../../components/DialogTitle.vue';
import PasswordField from '../../components/PasswordField.vue';
import PermissionEditor from './PermissionEditor.vue';
import { EMBY_USERS_KEY, SEERR_LINKS_KEY, usersApi } from './users-api';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{ user: ManagedUser | null }>();
const emit = defineEmits<{ saved: [user: ManagedUser] }>();

const { t } = useI18n();
const { smAndDown } = useDisplay();
const session = useSessionStore();
const queryClient = useQueryClient();

interface UserForm {
  email: string;
  displayName: string;
  password: string;
  role: UserRole;
  permissions: UserPermissions;
  /** Utilisateur Seerr choisi ; `AUTO` : lien automatique. */
  seerrUserId: number;
  /** Utilisateur Emby relié ; `NO_EMBY` : aucun. */
  embyUserId: string;
}
/** Aucun utilisateur Emby relié. */
const NO_EMBY = '';
/** Lien Seerr automatique (une liste ne sait pas sélectionner `null`). */
const AUTO = 0;
const form = reactive<UserForm>({
  email: '',
  displayName: '',
  password: '',
  role: 'user',
  permissions: {},
  seerrUserId: AUTO,
  embyUserId: NO_EMBY,
});
const errors = ref<string[]>([]);

const self = computed(() => props.user !== null && props.user.id === session.user?.id);
const roleItems = computed(() => [
  { value: 'user', title: t('users.role.user') },
  { value: 'admin', title: t('users.role.admin') },
]);

const seerrConfigured = computed(() => isConfigured(session.services, 'seerr'));
const seerrLinks = useQuery({
  queryKey: SEERR_LINKS_KEY,
  queryFn: ({ signal }) => usersApi.seerrLinks(signal),
  enabled: computed(() => open.value && props.user !== null && seerrConfigured.value),
  staleTime: 0,
  retry: false,
});
const seerrItems = computed(() => {
  const data = seerrLinks.data.value;
  if (data === undefined || props.user === null) return [];
  const id = props.user.id;
  const link = data.links.find((entry) => entry.accountId === id);
  const automatic = link?.automatic === true ? link.seerrUserId : null;
  const auto = data.users.find((user) => user.id === automatic);
  return [
    {
      value: AUTO,
      title: auto ? t('users.seerr.auto', { name: auto.name }) : t('users.seerr.auto_none'),
    },
    ...data.users.map((user) => ({
      value: user.id,
      title: user.email === null ? user.name : `${user.name} · ${user.email}`,
    })),
  ];
});

const embyConfigured = computed(() => isConfigured(session.services, 'emby'));
const embyUsers = useQuery({
  queryKey: EMBY_USERS_KEY,
  queryFn: ({ signal }) => usersApi.embyUsers(signal),
  enabled: computed(() => open.value && props.user !== null && embyConfigured.value),
  staleTime: 0,
  retry: false,
});
const embyItems = computed(() => [
  { value: NO_EMBY, title: t('users.emby.none') },
  ...(embyUsers.data.value?.users ?? []).map((user) => ({ value: user.id, title: user.name })),
]);

watch(open, (visible) => {
  if (!visible) return;
  errors.value = [];
  const current = props.user;
  Object.assign(form, {
    email: current?.email ?? '',
    // Le nom affiché vaut l'e-mail à défaut : champ vide dans ce cas.
    displayName: current && current.displayName !== current.email ? current.displayName : '',
    password: '',
    role: current?.role ?? 'user',
    permissions: { ...(current?.permissions ?? {}) },
    seerrUserId: current?.seerrUserId ?? AUTO,
    embyUserId: current?.embyUserId ?? NO_EMBY,
  });
});

function problemsOf(error: unknown): string[] {
  const keys = validationMessages(error).filter((message) => message.includes('.'));
  if (keys.length > 0) return keys;
  if (error instanceof ApiError && error.code === 'LAST_ADMIN') return ['users.error.last_admin'];
  return ['error.generic.message'];
}

const submit = useMutation({
  mutationFn: () => {
    const permissions = form.role === 'admin' ? {} : form.permissions;
    if (props.user === null) {
      return usersApi.create({
        email: form.email,
        displayName: form.displayName,
        password: form.password,
        role: form.role,
        permissions,
      });
    }
    return usersApi.save(props.user.id, {
      email: form.email,
      displayName: form.displayName,
      ...(form.password === '' ? {} : { password: form.password }),
      ...(self.value ? {} : { role: form.role }),
      permissions,
      ...(seerrLinks.data.value === undefined
        ? {}
        : { seerrUserId: form.seerrUserId === AUTO ? null : form.seerrUserId }),
      ...(embyUsers.data.value === undefined
        ? {}
        : { embyUserId: form.embyUserId === NO_EMBY ? null : form.embyUserId }),
    });
  },
  onMutate: () => (errors.value = []),
  onSuccess: (user) => {
    open.value = false;
    // Lien Emby peut-être changé : suivi de lecture de la page Emby à relire.
    void queryClient.invalidateQueries({ queryKey: ['emby', 'progress'] });
    emit('saved', user);
  },
  onError: (error) => {
    errors.value = problemsOf(error);
  },
});
</script>

<template>
  <component :is="smAndDown ? VBottomSheet : VDialog" v-model="open" max-width="640" scrollable>
    <v-card data-test="user-dialog">
      <DialogTitle
        :title="
          user === null
            ? t('users.dialog.add_title')
            : t('users.dialog.edit_title', { name: user.displayName })
        "
        @close="open = false"
      />
      <v-card-text>
        <form id="user-form" autocomplete="off" @submit.prevent="submit.mutate()">
          <v-alert
            v-for="key in errors"
            :key="key"
            type="error"
            variant="tonal"
            density="compact"
            class="mb-3"
            data-test="user-error"
          >
            {{ t(key, { min: PASSWORD_MIN_LENGTH }) }}
          </v-alert>
          <v-text-field
            v-model="form.email"
            type="email"
            :label="t('users.field.email')"
            maxlength="180"
            spellcheck="false"
            autocomplete="off"
            data-test="user-email"
            class="mb-2"
          />
          <v-text-field
            v-model="form.displayName"
            :label="t('users.field.display_name')"
            :hint="t('users.field.display_name_hint')"
            persistent-hint
            maxlength="100"
            data-test="user-display-name"
            class="mb-2"
          />
          <PasswordField
            v-model="form.password"
            :label="
              user === null
                ? t('users.field.password')
                : user.hasPassword
                  ? t('users.field.password_reset')
                  : t('users.field.password_set')
            "
            :hint="
              user === null
                ? t('users.field.password_hint', { min: PASSWORD_MIN_LENGTH })
                : user.hasPassword
                  ? t('users.field.password_reset_hint')
                  : t('users.field.password_set_hint', { min: PASSWORD_MIN_LENGTH })
            "
            persistent-hint
            autocomplete="new-password"
            data-test="user-password"
            class="mb-2"
          />
          <v-select
            v-model="form.role"
            :items="roleItems"
            :label="t('users.field.role')"
            :disabled="self"
            :hint="self ? t('users.field.role_self_hint') : undefined"
            persistent-hint
            data-test="user-role"
          />

          <div v-if="form.role === 'admin'" class="text-body-medium text-muted mt-4">
            {{ t('users.permissions.admin_all') }}
          </div>
          <PermissionEditor v-else v-model="form.permissions" class="mt-4" />

          <template v-if="user !== null && seerrConfigured">
            <v-alert
              v-if="seerrLinks.isError.value"
              type="warning"
              variant="tonal"
              density="compact"
              class="mt-4"
              data-test="user-seerr-error"
              >{{ t('users.seerr.error.load') }}</v-alert
            >
            <v-select
              v-else
              v-model="form.seerrUserId"
              :items="seerrItems"
              :loading="seerrLinks.isFetching.value"
              :label="t('users.seerr.label')"
              :hint="t('users.seerr.hint')"
              persistent-hint
              class="mt-4"
              data-test="user-seerr"
            />
          </template>

          <template v-if="user !== null && embyConfigured">
            <v-alert
              v-if="embyUsers.isError.value"
              type="warning"
              variant="tonal"
              density="compact"
              class="mt-4"
              data-test="user-emby-error"
              >{{ t('users.emby.error.load') }}</v-alert
            >
            <v-select
              v-else
              v-model="form.embyUserId"
              :items="embyItems"
              :loading="embyUsers.isFetching.value"
              :label="t('users.emby.label')"
              :hint="t('users.emby.hint')"
              persistent-hint
              class="mt-4"
              data-test="user-emby"
            />
          </template>
        </form>
      </v-card-text>
      <v-card-actions class="px-6 pb-4">
        <v-spacer />
        <v-btn variant="text" @click="open = false">{{ t('common.action.cancel') }}</v-btn>
        <v-btn
          type="submit"
          form="user-form"
          color="primary"
          variant="flat"
          :loading="submit.isPending.value"
          data-test="user-submit"
        >
          {{ user === null ? t('users.action.create') : t('users.action.save') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </component>
</template>
