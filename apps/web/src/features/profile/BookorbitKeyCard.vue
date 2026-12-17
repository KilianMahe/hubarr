<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte « BookOrbit » du profil (#527) : clé d'API BookOrbit personnelle du
// compte, qui alimente l'onglet « Mon BookOrbit » de la page Activité et le
// widget des statistiques de lecture. Proposée aux comptes qui ont au moins
// le niveau `personal` sur BookOrbit. La clé est vérifiée par BookOrbit avant
// d'être enregistrée et ne revient jamais au navigateur : la carte n'affiche
// que l'utilisateur BookOrbit qui la possède.
import { bookorbitKeyStatusSchema, type BookorbitKeyStatus } from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { ApiError, api } from '../../app/api/client';
import { useNotifyStore } from '../../app/stores/notify';
import { useSessionStore } from '../../app/stores/session';
import SettingsCard from '../../components/ds/SettingsCard.vue';
import PasswordField from '../../components/PasswordField.vue';
import { msMenuBook } from '../../components/symbols';
import { READING_STATS_KEY } from '../activity/reading-stats';

const KEY_STATUS = ['profile', 'bookorbit'] as const;
const PATH = '/api/profil/bookorbit';

const { t } = useI18n();
const session = useSessionStore();
const notify = useNotifyStore();
const queryClient = useQueryClient();

const status = useQuery({
  queryKey: KEY_STATUS,
  queryFn: ({ signal }) => api.get(PATH, bookorbitKeyStatusSchema, signal),
  retry: false,
});

const apiKey = ref('');
const fieldError = ref<string | null>(null);

/** Nouvel état : onglet, widget et accueil suivent la présence de la clé. */
async function received(next: BookorbitKeyStatus): Promise<void> {
  queryClient.setQueryData(KEY_STATUS, next);
  queryClient.removeQueries({ queryKey: READING_STATS_KEY });
  void queryClient.invalidateQueries({ queryKey: ['dashboard', 'page'] });
  await session.refreshServices();
}

const save = useMutation({
  mutationFn: () => api.post(PATH, { apiKey: apiKey.value.trim() }, bookorbitKeyStatusSchema),
  onMutate: () => {
    fieldError.value = null;
  },
  onSuccess: async (next) => {
    apiKey.value = '';
    await received(next);
    notify.success('profile.bookorbit.saved');
  },
  onError: (error) => {
    if (error instanceof ApiError && error.code === 'BOOKORBIT_KEY_INVALID')
      fieldError.value = t('profile.bookorbit.invalid');
    else if (error instanceof ApiError && error.code === 'SERVICE_UNREACHABLE')
      fieldError.value = t('profile.bookorbit.unreachable');
    else notify.error('error.generic.message');
  },
});

const remove = useMutation({
  mutationFn: () => api.post(`${PATH}/delete`, undefined, bookorbitKeyStatusSchema),
  onSuccess: async (next) => {
    await received(next);
    notify.success('profile.bookorbit.removed');
  },
  onError: () => {
    notify.error('error.generic.message');
  },
});

const accountText = computed(() => {
  const data = status.data.value;
  if (data === undefined) return null;
  if (!data.hasKey) return t('profile.bookorbit.no_key');
  if (data.problem === 'invalid_key') return t('profile.bookorbit.key_refused');
  if (data.problem === 'unreachable') return t('profile.bookorbit.key_unchecked');
  return data.account === null
    ? t('profile.bookorbit.key_saved')
    : t('profile.bookorbit.linked_to', { name: data.account });
});
</script>

<template>
  <SettingsCard
    data-test="profile-bookorbit"
    :title="t('profile.bookorbit.section')"
    :icon="msMenuBook"
    :description="t('profile.bookorbit.hint')"
  >
    <v-progress-linear v-if="status.isPending.value" indeterminate color="primary" />
    <div v-else class="pb-3">
      <div
        v-if="accountText"
        class="text-body-medium mb-4"
        :class="status.data.value?.problem ? 'text-warning' : undefined"
        data-test="profile-bookorbit-account"
      >
        {{ accountText }}
      </div>
      <v-alert
        v-else-if="status.isError.value"
        type="warning"
        variant="tonal"
        density="compact"
        class="mb-4"
        data-test="profile-bookorbit-error"
        >{{ t('profile.bookorbit.unreachable') }}</v-alert
      >
      <form @submit.prevent="apiKey.trim() !== '' && save.mutate()">
        <PasswordField
          v-model="apiKey"
          :label="
            status.data.value?.hasKey ? t('profile.bookorbit.replace') : t('profile.bookorbit.key')
          "
          :hint="t('profile.bookorbit.key_hint')"
          :error-messages="fieldError ?? undefined"
          persistent-hint
          autocomplete="off"
          data-test="profile-bookorbit-key"
          @update:model-value="fieldError = null"
        />
      </form>
    </div>
    <div class="hb-settings-card__footer">
      <v-btn
        v-if="status.data.value?.hasKey"
        :loading="remove.isPending.value"
        variant="text"
        color="error"
        data-test="profile-bookorbit-remove"
        @click="remove.mutate()"
        >{{ t('profile.bookorbit.remove') }}</v-btn
      >
      <v-btn
        :loading="save.isPending.value"
        :disabled="apiKey.trim() === ''"
        color="primary"
        variant="flat"
        data-test="profile-bookorbit-save"
        @click="save.mutate()"
        >{{ t('profile.bookorbit.save') }}</v-btn
      >
    </div>
  </SettingsCard>
</template>
