<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte de clé d'API personnelle du profil, pour BookOrbit (#527) et
// Audiobookshelf (#619) : la clé du compte alimente l'onglet « Mon BookOrbit »
// ou « Mon Audiobookshelf » de la page Activité et le widget des statistiques
// de lecture ou d'écoute ; celle de BookOrbit sert aussi à sa page Découvrir
// (Vikunja #298). Proposée aux comptes qui ont au moins le niveau
// `personal` sur le service. La clé est vérifiée par le service avant d'être
// enregistrée et ne revient jamais au navigateur : la carte n'affiche que
// l'utilisateur du service qui la possède. Libellés sous `profile.<service>`.
import { audiobookshelfKeyStatusSchema, bookorbitKeyStatusSchema } from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { ApiError, api } from '../../app/api/client';
import { useNotifyStore } from '../../app/stores/notify';
import { useSessionStore } from '../../app/stores/session';
import SettingsCard from '../../components/ds/SettingsCard.vue';
import PasswordField from '../../components/PasswordField.vue';
import { msHeadphones, msMenuBook } from '../../components/symbols';
import { LISTENING_STATS_KEY } from '../activity/listening-stats';
import { READING_STATS_KEY } from '../activity/reading-stats';
import { BOOKORBIT_DISCOVER_KEY } from '../bookorbit/discover';

const props = defineProps<{ service: 'bookorbit' | 'audiobookshelf' }>();

/** Ce qui change d'un service à l'autre : schéma, code d'une clé refusée, statistiques, icône. */
const SERVICES = {
  bookorbit: {
    schema: bookorbitKeyStatusSchema,
    invalid: 'BOOKORBIT_KEY_INVALID',
    stats: READING_STATS_KEY,
    icon: msMenuBook,
  },
  audiobookshelf: {
    schema: audiobookshelfKeyStatusSchema,
    invalid: 'AUDIOBOOKSHELF_KEY_INVALID',
    stats: LISTENING_STATS_KEY,
    icon: msHeadphones,
  },
} as const;

const config = SERVICES[props.service];
const KEY_STATUS = ['profile', props.service] as const;
const PATH = `/api/profil/${props.service}`;
const prefix = `profile.${props.service}`;

const { t } = useI18n();
const session = useSessionStore();
const notify = useNotifyStore();
const queryClient = useQueryClient();

const status = useQuery({
  queryKey: KEY_STATUS,
  queryFn: ({ signal }) => api.get(PATH, config.schema, signal),
  retry: false,
});

const apiKey = ref('');
const fieldError = ref<string | null>(null);

/** Nouvel état : onglet, widget et accueil suivent la présence de la clé. */
async function received(next: { hasKey: boolean }): Promise<void> {
  queryClient.setQueryData(KEY_STATUS, next);
  queryClient.removeQueries({ queryKey: config.stats });
  if (props.service === 'bookorbit')
    queryClient.removeQueries({ queryKey: BOOKORBIT_DISCOVER_KEY });
  void queryClient.invalidateQueries({ queryKey: ['dashboard', 'page'] });
  await session.refreshServices();
}

const save = useMutation({
  mutationFn: () => api.post(PATH, { apiKey: apiKey.value.trim() }, config.schema),
  onMutate: () => {
    fieldError.value = null;
  },
  onSuccess: async (next) => {
    apiKey.value = '';
    await received(next);
    notify.success(`${prefix}.saved`);
  },
  onError: (error) => {
    if (error instanceof ApiError && error.code === config.invalid)
      fieldError.value = t(`${prefix}.invalid`);
    else if (error instanceof ApiError && error.code === 'SERVICE_UNREACHABLE')
      fieldError.value = t(`${prefix}.unreachable`);
    else notify.error('error.generic.message');
  },
});

const remove = useMutation({
  mutationFn: () => api.post(`${PATH}/delete`, undefined, config.schema),
  onSuccess: async (next) => {
    await received(next);
    notify.success(`${prefix}.removed`);
  },
  onError: () => {
    notify.error('error.generic.message');
  },
});

const accountText = computed(() => {
  const data = status.data.value;
  if (data === undefined) return null;
  if (!data.hasKey) return t(`${prefix}.no_key`);
  if (data.problem === 'invalid_key') return t(`${prefix}.key_refused`);
  if (data.problem === 'unreachable') return t(`${prefix}.key_unchecked`);
  return data.account === null
    ? t(`${prefix}.key_saved`)
    : t(`${prefix}.linked_to`, { name: data.account });
});
</script>

<template>
  <SettingsCard
    :data-test="`profile-${service}`"
    :title="t(`${prefix}.section`)"
    :icon="config.icon"
    :description="t(`${prefix}.hint`)"
  >
    <v-progress-linear v-if="status.isPending.value" indeterminate color="primary" />
    <div v-else class="pb-3">
      <div
        v-if="accountText"
        class="text-body-medium mb-4"
        :class="status.data.value?.problem ? 'text-warning' : undefined"
        :data-test="`profile-${service}-account`"
      >
        {{ accountText }}
      </div>
      <v-alert
        v-else-if="status.isError.value"
        type="warning"
        variant="tonal"
        density="compact"
        class="mb-4"
        :data-test="`profile-${service}-error`"
        >{{ t(`${prefix}.unreachable`) }}</v-alert
      >
      <form @submit.prevent="apiKey.trim() !== '' && save.mutate()">
        <PasswordField
          v-model="apiKey"
          :label="status.data.value?.hasKey ? t(`${prefix}.replace`) : t(`${prefix}.key`)"
          :hint="t(`${prefix}.key_hint`)"
          :error-messages="fieldError ?? undefined"
          persistent-hint
          autocomplete="off"
          :data-test="`profile-${service}-key`"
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
        :data-test="`profile-${service}-remove`"
        @click="remove.mutate()"
        >{{ t(`${prefix}.remove`) }}</v-btn
      >
      <v-btn
        :loading="save.isPending.value"
        :disabled="apiKey.trim() === ''"
        color="primary"
        variant="flat"
        :data-test="`profile-${service}-save`"
        @click="save.mutate()"
        >{{ t(`${prefix}.save`) }}</v-btn
      >
    </div>
  </SettingsCard>
</template>
