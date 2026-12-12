<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte Emby ou Jellyfin de la section « Utilisateurs » (lot 29), comme la
// carte Plex : import des utilisateurs du serveur et interrupteur de la
// connexion avec le serveur média, en carte de réglages (lot 14A).
import type { MediaAuthService, MediaImportResponse } from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { serviceLabel } from '../../app/services';
import { useOptimisticToggle } from '../../app/optimistic-toggle';
import { useNotifyStore } from '../../app/stores/notify';
import SettingRow from '../../components/ds/SettingRow.vue';
import SettingsCard from '../../components/ds/SettingsCard.vue';
import { msGroup, msHowToReg } from '../../components/symbols';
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
const loginToggle = useOptimisticToggle<'login'>();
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
  <SettingsCard
    :title="name"
    :icon="msHowToReg"
    :description="t(`users.media.description.${service}`)"
    :data-test="`users-${service}`"
  >
    <template #actions>
      <v-btn
        variant="tonal"
        color="primary"
        :prepend-icon="msGroup"
        :data-test="`users-${service}-import`"
        @click="importOpen = true"
        >{{ t('users.media.action.import', { service: name }) }}</v-btn
      >
    </template>
    <SettingRow
      v-slot="{ labelId, helpId }"
      :title="t('users.media.login_enabled', { service: name })"
      :help="t('users.media.login_enabled_hint', { service: name })"
      inline
    >
      <v-switch
        :model-value="loginToggle.value('login', settings.data.value?.loginEnabled ?? false)"
        :loading="settings.isPending.value || save.isPending.value"
        :disabled="settings.isPending.value"
        :aria-labelledby="labelId"
        :aria-describedby="helpId"
        color="primary"
        inset
        hide-details
        :data-test="`users-${service}-login`"
        @update:model-value="
          (value) =>
            loginToggle.run('login', value === true, () => save.mutateAsync(value === true))
        "
      />
    </SettingRow>
    <MediaImportDialog v-model="importOpen" :service="service" @imported="onImported" />
  </SettingsCard>
</template>
