<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte Emby ou Jellyfin de la section « Utilisateurs » (lot 29), comme la
// carte Plex : import des utilisateurs du serveur et interrupteur de la
// connexion avec le serveur média.
import type { MediaAuthService, MediaImportResponse } from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { serviceLabel } from '../../app/services';
import { useNotifyStore } from '../../app/stores/notify';
import { msGroup } from '../../components/symbols';
import MediaImportDialog from './MediaImportDialog.vue';
import { USERS_KEY, mediaAuthKey, usersApi } from './users-api';

const props = defineProps<{ service: MediaAuthService }>();

const { t } = useI18n();
const notify = useNotifyStore();
const queryClient = useQueryClient();
const name = computed(() => serviceLabel(props.service));

const settings = useQuery({
  queryKey: computed(() => mediaAuthKey(props.service)),
  queryFn: ({ signal }) => usersApi.mediaSettings(props.service, signal),
});
const save = useMutation({
  mutationFn: (loginEnabled: boolean) =>
    usersApi.saveMediaSettings(props.service, { loginEnabled }),
  onSuccess: (saved) => {
    queryClient.setQueryData(mediaAuthKey(props.service), saved);
    notify.success(
      saved.loginEnabled ? 'users.media.flash.enabled' : 'users.media.flash.disabled',
      {
        service: name.value,
      },
    );
  },
  onError: () => {
    notify.error('error.generic.message');
  },
});
const importOpen = ref(false);

async function onImported(result: MediaImportResponse): Promise<void> {
  notify.success('users.media.flash.imported', { ...result, service: name.value });
  await queryClient.invalidateQueries({ queryKey: USERS_KEY });
}
</script>

<template>
  <v-card variant="outlined" class="mb-4 pa-4" :data-test="`users-${service}`">
    <div class="d-flex flex-wrap align-center ga-3">
      <div class="flex-grow-1">
        <h3 class="text-title-medium">{{ name }}</h3>
        <p class="text-body-small text-muted mb-0">
          {{ t(`users.media.description.${service}`) }}
        </p>
      </div>
      <v-btn
        variant="tonal"
        :prepend-icon="msGroup"
        :data-test="`users-${service}-import`"
        @click="importOpen = true"
        >{{ t('users.media.action.import', { service: name }) }}</v-btn
      >
    </div>
    <v-switch
      :model-value="settings.data.value?.loginEnabled ?? false"
      :loading="settings.isPending.value || save.isPending.value"
      :disabled="settings.isPending.value"
      :label="t('users.media.login_enabled', { service: name })"
      :hint="t('users.media.login_enabled_hint', { service: name })"
      persistent-hint
      color="primary"
      class="mt-2"
      :data-test="`users-${service}-login`"
      @update:model-value="(value) => save.mutate(value === true)"
    />
    <MediaImportDialog v-model="importOpen" :service="service" @imported="onImported" />
  </v-card>
</template>
