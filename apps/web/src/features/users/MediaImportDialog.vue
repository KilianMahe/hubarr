<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Import des utilisateurs d'Emby ou de Jellyfin (lot 29), sur le modèle de
// l'import Plex : comptes actifs du serveur, sélection (case « tout » à trois
// états, compteur), puis rôle et droits des comptes créés. Un utilisateur
// déjà importé, ou relié à un compte par l'admin, garde ses droits (nom
// affiché mis à jour).
import type {
  MediaAuthService,
  MediaCandidate,
  MediaImportResponse,
  UserPermissions,
  UserRole,
} from '@hubarr/shared';
import { useMutation, useQuery } from '@tanstack/vue-query';
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { VBottomSheet, VDialog } from 'vuetify/components';
import { apiErrorText } from '../../app/api/error-text';
import { serviceLabel } from '../../app/services';
import DialogTitle from '../../components/DialogTitle.vue';
import PermissionEditor from './PermissionEditor.vue';
import { mediaCandidatesKey, usersApi } from './users-api';

const props = defineProps<{ service: MediaAuthService }>();
const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{ imported: [result: MediaImportResponse] }>();

const { t } = useI18n();
const { smAndDown } = useDisplay();
const name = computed(() => serviceLabel(props.service));

const candidates = useQuery({
  queryKey: computed(() => mediaCandidatesKey(props.service)),
  queryFn: ({ signal }) => usersApi.mediaCandidates(props.service, signal),
  enabled: open,
  staleTime: 0,
  retry: false,
});

const selected = ref<string[]>([]);
const form = reactive<{ role: UserRole; permissions: UserPermissions }>({
  role: 'user',
  permissions: {},
});
const error = ref<string | null>(null);

watch(open, (visible) => {
  if (!visible) return;
  selected.value = [];
  error.value = null;
  Object.assign(form, { role: 'user', permissions: {} });
  void candidates.refetch();
});

const users = computed<MediaCandidate[]>(() => candidates.data.value?.users ?? []);
const allSelected = computed(
  () => users.value.length > 0 && selected.value.length === users.value.length,
);
const someSelected = computed(() => selected.value.length > 0 && !allSelected.value);
const createsAccounts = computed(() =>
  users.value.some((user) => user.state === 'new' && selected.value.includes(user.id)),
);
const roleItems = computed(() => [
  { value: 'user', title: t('users.role.user') },
  { value: 'admin', title: t('users.role.admin') },
]);

function toggleAll(): void {
  selected.value = allSelected.value ? [] : users.value.map((user) => user.id);
}

const submit = useMutation({
  mutationFn: () =>
    usersApi.mediaImport(props.service, {
      userIds: selected.value,
      role: form.role,
      permissions: form.role === 'admin' ? {} : form.permissions,
    }),
  onMutate: () => (error.value = null),
  onSuccess: (result) => {
    open.value = false;
    emit('imported', result);
  },
  onError: (failure) => {
    error.value = apiErrorText(failure, t, 'users.media.error.import');
  },
});
</script>

<template>
  <component :is="smAndDown ? VBottomSheet : VDialog" v-model="open" max-width="640" scrollable>
    <v-card :data-test="`${service}-import-dialog`">
      <DialogTitle
        :title="t('users.media.import_title', { service: name })"
        @close="open = false"
      />
      <v-card-text>
        <p class="text-body-medium text-muted mb-3">
          {{ t('users.media.import_hint', { service: name }) }}
        </p>
        <v-progress-linear v-if="candidates.isFetching.value" indeterminate color="primary" />
        <v-alert
          v-else-if="candidates.isError.value"
          type="error"
          variant="tonal"
          :data-test="`${service}-import-load-error`"
          >{{ apiErrorText(candidates.error.value, t, 'users.media.error.load') }}</v-alert
        >
        <template v-else>
          <v-alert
            v-if="error"
            type="error"
            variant="tonal"
            density="compact"
            class="mb-3"
            :data-test="`${service}-import-error`"
            >{{ error }}</v-alert
          >
          <div class="d-flex align-center ga-2 mb-1">
            <v-checkbox-btn
              :model-value="allSelected"
              :indeterminate="someSelected"
              :aria-label="t('users.plex.select_all')"
              :data-test="`${service}-import-all`"
              @update:model-value="toggleAll"
            />
            <span class="text-label-large flex-grow-1">{{ t('users.plex.select_all') }}</span>
            <span
              class="text-label-medium text-muted"
              aria-live="polite"
              :data-test="`${service}-import-count`"
              >{{ t('users.plex.selected', { count: selected.length, total: users.length }) }}</span
            >
          </div>
          <v-divider />
          <v-list
            density="compact"
            class="py-0"
            :aria-label="t('users.media.list_label', { service: name })"
          >
            <v-list-item
              v-for="user in users"
              :key="user.id"
              :data-test="`${service}-candidate-${user.id}`"
            >
              <template #prepend>
                <v-checkbox-btn
                  v-model="selected"
                  :value="user.id"
                  :aria-label="user.name"
                  class="me-2"
                />
              </template>
              <v-list-item-title class="d-flex flex-wrap align-center ga-2">
                <span class="text-truncate">{{ user.name }}</span>
                <v-chip v-if="user.admin" size="x-small" variant="outlined">{{
                  t('users.media.server_admin')
                }}</v-chip>
                <v-chip
                  size="x-small"
                  variant="tonal"
                  :color="user.state === 'new' ? 'primary' : undefined"
                  :data-test="`${service}-candidate-state-${user.id}`"
                  >{{ t(`users.plex.state.${user.state}`) }}</v-chip
                >
              </v-list-item-title>
            </v-list-item>
          </v-list>
          <p v-if="users.length === 0" class="text-body-medium text-muted mt-3">
            {{ t('users.media.empty', { service: name }) }}
          </p>

          <template v-if="createsAccounts">
            <h3 class="text-title-small mt-5 mb-1">{{ t('users.plex.new_accounts') }}</h3>
            <p class="text-body-small text-muted mb-3">
              {{ t('users.media.new_accounts_hint', { service: name }) }}
            </p>
            <v-select
              v-model="form.role"
              :items="roleItems"
              :label="t('users.field.role')"
              hide-details
              :data-test="`${service}-import-role`"
            />
            <div v-if="form.role === 'admin'" class="text-body-medium text-muted mt-4">
              {{ t('users.permissions.admin_all') }}
            </div>
            <PermissionEditor v-else v-model="form.permissions" class="mt-4" />
          </template>
        </template>
      </v-card-text>
      <v-card-actions class="px-6 pb-4">
        <v-spacer />
        <v-btn variant="text" @click="open = false">{{ t('common.action.cancel') }}</v-btn>
        <v-btn
          color="primary"
          variant="flat"
          :disabled="selected.length === 0"
          :loading="submit.isPending.value"
          :data-test="`${service}-import-submit`"
          @click="submit.mutate()"
          >{{ t('users.plex.import', { count: selected.length }) }}</v-btn
        >
      </v-card-actions>
    </v-card>
  </component>
</template>
