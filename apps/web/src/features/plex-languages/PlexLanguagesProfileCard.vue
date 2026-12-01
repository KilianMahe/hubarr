<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte « Langues automatiques » du profil (lot 17) : un compte relié à Plex
// choisit si ses changements de pistes sont appliqués aux autres épisodes.
// Masquée si la fonction est coupée par l'admin ou si le compte n'est pas
// relié à Plex.
import { computed, toRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useNotifyStore } from '../../app/stores/notify';
import { usePlexLanguagesProfile, usePlexLanguagesProfileSave } from './plex-languages-api';

const props = defineProps<{ plexAccount: boolean }>();
const { t } = useI18n();
const notify = useNotifyStore();
const query = usePlexLanguagesProfile(toRef(props, 'plexAccount'));
const save = usePlexLanguagesProfileSave();
const visible = computed(() => props.plexAccount && query.data.value?.available === true);

function toggle(enabled: boolean | null): void {
  save.mutate(enabled === true, {
    onSuccess: (data) => {
      notify.success(
        data.enabled ? 'profile.plex_languages.saved_on' : 'profile.plex_languages.saved_off',
      );
    },
    onError: () => {
      notify.error('error.generic.message');
    },
  });
}
</script>

<template>
  <v-card v-if="visible" rounded="xl" class="pa-2" data-test="profile-plex-languages">
    <v-card-title class="text-title-medium">{{ t('profile.plex_languages.section') }}</v-card-title>
    <v-card-text>
      <p class="text-body-small text-muted mb-2">{{ t('profile.plex_languages.hint') }}</p>
      <v-switch
        :model-value="query.data.value?.enabled ?? false"
        color="primary"
        inset
        hide-details
        :loading="save.isPending.value"
        :label="t('profile.plex_languages.enabled')"
        data-test="profile-plex-languages-enabled"
        @update:model-value="toggle"
      />
    </v-card-text>
  </v-card>
</template>
