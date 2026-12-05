<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Validation d'un compte venu de l'authentification unique (lot 40) : rôle
// et droits du compte créé, comme les comptes créés par un import Plex.
import type { ManagedUser, OidcRequest, UserPermissions, UserRole } from '@hubarr/shared';
import { useMutation } from '@tanstack/vue-query';
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { VBottomSheet, VDialog } from 'vuetify/components';
import { apiErrorText } from '../../app/api/error-text';
import DialogTitle from '../../components/DialogTitle.vue';
import PermissionEditor from './PermissionEditor.vue';
import { usersApi } from './users-api';

defineProps<{ request: OidcRequest | null; provider: string }>();
const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{ approved: [user: ManagedUser] }>();

const { t } = useI18n();
const { smAndDown } = useDisplay();

const form = reactive<{ role: UserRole; permissions: UserPermissions }>({
  role: 'user',
  permissions: {},
});
const error = ref<string | null>(null);
const roleItems = computed(() => [
  { value: 'user', title: t('users.role.user') },
  { value: 'admin', title: t('users.role.admin') },
]);

watch(open, (visible) => {
  if (!visible) return;
  error.value = null;
  Object.assign(form, { role: 'user', permissions: {} });
});

const submit = useMutation({
  mutationFn: (request: OidcRequest) =>
    usersApi.approveOidcRequest(request.id, {
      role: form.role,
      permissions: form.role === 'admin' ? {} : form.permissions,
    }),
  onMutate: () => (error.value = null),
  onSuccess: (user) => {
    open.value = false;
    emit('approved', user);
  },
  onError: (failure) => {
    error.value = apiErrorText(failure, t, 'users.oidc.error.approve');
  },
});
</script>

<template>
  <component :is="smAndDown ? VBottomSheet : VDialog" v-model="open" max-width="640" scrollable>
    <v-card v-if="request" data-test="oidc-approve-dialog">
      <DialogTitle
        :title="t('users.oidc.approve.title', { name: request.name })"
        @close="open = false"
      />
      <v-card-text>
        <p class="text-body-medium text-muted mb-4">
          {{ t('users.oidc.approve.hint', { provider }) }}
        </p>
        <v-alert
          v-if="error"
          type="error"
          variant="tonal"
          density="compact"
          class="mb-3"
          data-test="oidc-approve-error"
          >{{ error }}</v-alert
        >
        <v-select
          v-model="form.role"
          :items="roleItems"
          :label="t('users.field.role')"
          hide-details
          data-test="oidc-approve-role"
        />
        <div v-if="form.role === 'admin'" class="text-body-medium text-muted mt-4">
          {{ t('users.permissions.admin_all') }}
        </div>
        <PermissionEditor v-else v-model="form.permissions" class="mt-4" />
      </v-card-text>
      <v-card-actions class="px-6 pb-4">
        <v-spacer />
        <v-btn variant="text" @click="open = false">{{ t('common.action.cancel') }}</v-btn>
        <v-btn
          color="primary"
          variant="flat"
          :loading="submit.isPending.value"
          data-test="oidc-approve-submit"
          @click="submit.mutate(request)"
          >{{ t('users.oidc.approve.submit') }}</v-btn
        >
      </v-card-actions>
    </v-card>
  </component>
</template>
