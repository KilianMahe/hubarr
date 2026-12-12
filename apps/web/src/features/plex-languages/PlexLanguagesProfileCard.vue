<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte « Langues automatiques » du profil (lot 17) : un compte relié à Plex
// choisit si ses changements de pistes sont appliqués aux autres épisodes.
// Masquée si la fonction est coupée par l'admin ou si le compte n'est pas
// relié à Plex.
import { computed, toRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useOptimisticToggle } from '../../app/optimistic-toggle';
import { useNotifyStore } from '../../app/stores/notify';
import SettingRow from '../../components/ds/SettingRow.vue';
import SettingsCard from '../../components/ds/SettingsCard.vue';
import { msTranslate } from '../../components/symbols';
import { usePlexLanguagesProfile, usePlexLanguagesProfileSave } from './plex-languages-api';

const props = defineProps<{ plexAccount: boolean }>();
const { t } = useI18n();
const notify = useNotifyStore();
const query = usePlexLanguagesProfile(toRef(props, 'plexAccount'));
const save = usePlexLanguagesProfileSave();
const enabledToggle = useOptimisticToggle<'enabled'>();
const visible = computed(() => props.plexAccount && query.data.value?.available === true);

function toggle(enabled: boolean | null): void {
  enabledToggle.run('enabled', enabled === true, () =>
    save.mutateAsync(enabled === true, {
      onSuccess: (data) => {
        notify.success(
          data.enabled ? 'profile.plex_languages.saved_on' : 'profile.plex_languages.saved_off',
        );
      },
      onError: () => {
        notify.error('error.generic.message');
      },
    }),
  );
}
</script>

<template>
  <SettingsCard
    v-if="visible"
    :title="t('profile.plex_languages.section')"
    :icon="msTranslate"
    :description="t('profile.plex_languages.hint')"
    data-test="profile-plex-languages"
  >
    <SettingRow v-slot="{ labelId }" :title="t('profile.plex_languages.enabled')" inline>
      <v-switch
        :model-value="enabledToggle.value('enabled', query.data.value?.enabled ?? false)"
        :aria-labelledby="labelId"
        hide-details
        :loading="save.isPending.value"
        data-test="profile-plex-languages-enabled"
        @update:model-value="toggle"
      />
    </SettingRow>
  </SettingsCard>
</template>
