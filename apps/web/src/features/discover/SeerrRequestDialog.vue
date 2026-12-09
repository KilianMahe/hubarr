<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Demande Seerr d'un film ou d'une série depuis la fiche de Découvrir (lot 7) :
// utilisateur Seerr au nom duquel part la demande, son quota, puis pour une
// série le choix des saisons (case « toutes » à trois états ; une saison déjà
// demandée ou disponible n'est pas proposée), puis les options : serveur
// Radarr/Sonarr de Seerr (hors 4K, celui par défaut présélectionné), profil de
// qualité, dossier racine et étiquettes, préremplis avec les valeurs par
// défaut du serveur choisi. Seerr ne les retient que si l'utilisateur des
// demandes a la permission « Demandes avancées » : sinon, la fenêtre l'explique.
import type { SeerrRequestInfo, SeerrRequestServer, TmdbMediaType } from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { VBottomSheet, VDialog } from 'vuetify/components';
import { apiErrorText } from '../../app/api/error-text';
import { useNotifyStore } from '../../app/stores/notify';
import StatusChip from '../../components/ds/StatusChip.vue';
import DialogTitle from '../../components/DialogTitle.vue';
import { discoverApi, discoverKeys } from './discover-api';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{ type: TmdbMediaType; id: number; title: string }>();

const { t } = useI18n();
const { smAndDown } = useDisplay();
const notify = useNotifyStore();
const queryClient = useQueryClient();

const info = useQuery({
  queryKey: computed(() => discoverKeys.request(props.type, props.id)),
  queryFn: ({ signal }) => discoverApi.requestInfo(props.type, props.id, signal),
  enabled: open,
  staleTime: 0,
  retry: false,
});

const selected = ref<number[]>([]);
const serverId = ref<number | null>(null);
const profileId = ref<number | null>(null);
const rootFolder = ref<string | null>(null);
const tagIds = ref<number[]>([]);
const error = ref<string | null>(null);

/** Options proposées : seulement si Seerr les retiendra. */
const options = computed(() => {
  const value = info.data.value?.options ?? null;
  return value?.advanced === true ? value : null;
});
/** Serveur choisi (celui par défaut tant qu'aucun autre ne l'est). */
const server = computed(
  () =>
    options.value?.servers.find((candidate) => candidate.id === serverId.value) ??
    options.value?.servers[0] ??
    null,
);
const serverItems = computed(() =>
  (options.value?.servers ?? []).map((candidate) => ({
    value: candidate.id,
    title: candidate.isDefault
      ? t('decouverte.request.options.default_server', { server: candidate.name })
      : candidate.name,
  })),
);
const profileItems = computed(() =>
  (server.value?.profiles ?? []).map((profile) => ({ value: profile.id, title: profile.name })),
);
const tagItems = computed(() =>
  (server.value?.tags ?? []).map((tag) => ({ value: tag.id, title: tag.label })),
);

/** Valeurs par défaut d'un serveur. */
function applyServer(candidate: SeerrRequestServer | null): void {
  serverId.value = candidate?.id ?? null;
  profileId.value = candidate?.profileId ?? null;
  rootFolder.value = candidate?.rootFolder ?? null;
  tagIds.value = [...(candidate?.tagIds ?? [])];
}

function pickServer(id: number): void {
  applyServer(options.value?.servers.find((candidate) => candidate.id === id) ?? null);
}

/** Saisons encore à demander. */
const requestable = computed(() =>
  (info.data.value?.seasons ?? []).filter((season) => season.state === 'none'),
);

function reset(data: SeerrRequestInfo | undefined): void {
  selected.value = (data?.seasons ?? [])
    .filter((season) => season.state === 'none')
    .map((season) => season.number);
  applyServer(data?.options?.servers[0] ?? null);
}

/** Choix envoyés à Seerr (options retenues seulement). */
function chosenOptions() {
  const value = server.value;
  if (value === null) return {};
  return {
    serverId: value.id,
    ...(profileId.value === null ? {} : { profileId: profileId.value }),
    ...(rootFolder.value === null ? {} : { rootFolder: rootFolder.value }),
    tags: tagIds.value,
  };
}

watch(open, (visible) => {
  if (!visible) return;
  error.value = null;
  reset(info.data.value);
  void info.refetch().then((result) => {
    reset(result.data);
  });
});

const isTv = computed(() => props.type === 'tv');
const nothingToRequest = computed(() => {
  const data = info.data.value;
  if (data === undefined) return false;
  return isTv.value ? requestable.value.length === 0 : data.state !== 'none';
});
const allSelected = computed(
  () => requestable.value.length > 0 && selected.value.length === requestable.value.length,
);
const someSelected = computed(() => selected.value.length > 0 && !allSelected.value);

function toggleAll(): void {
  selected.value = allSelected.value ? [] : requestable.value.map((season) => season.number);
}

const submit = useMutation({
  mutationFn: () =>
    discoverApi.request({
      type: props.type,
      id: props.id,
      ...(isTv.value ? { seasons: selected.value } : {}),
      ...chosenOptions(),
    }),
  onMutate: () => (error.value = null),
  onSuccess: (result) => {
    open.value = false;
    notify.success(`decouverte.request.flash.${result.status}`);
    void queryClient.invalidateQueries({ queryKey: discoverKeys.all });
  },
  onError: (failure) => {
    error.value = apiErrorText(failure, t, 'decouverte.request.error.send');
  },
});
</script>

<template>
  <component :is="smAndDown ? VBottomSheet : VDialog" v-model="open" max-width="520" scrollable>
    <v-card data-test="request-dialog">
      <DialogTitle :title="t('decouverte.request.title', { title })" @close="open = false" />
      <v-card-text>
        <v-progress-linear v-if="info.isFetching.value" indeterminate color="primary" />
        <v-alert
          v-else-if="info.isError.value"
          type="error"
          variant="tonal"
          data-test="request-load-error"
          >{{ apiErrorText(info.error.value, t, 'decouverte.request.error.load') }}</v-alert
        >
        <template v-else-if="info.data.value">
          <v-alert
            v-if="error"
            type="error"
            variant="tonal"
            density="compact"
            class="mb-3"
            data-test="request-error"
            >{{ error }}</v-alert
          >
          <p class="text-body-medium mb-1" data-test="request-requester">
            {{
              info.data.value.requester
                ? t('decouverte.request.requester', { name: info.data.value.requester.name })
                : t('decouverte.request.requester_none')
            }}
          </p>
          <p
            v-if="info.data.value.quota"
            class="text-body-small text-muted mb-1"
            data-test="request-quota"
          >
            {{ t('decouverte.request.quota', { ...info.data.value.quota }) }}
          </p>
          <v-alert
            v-if="nothingToRequest"
            type="info"
            variant="tonal"
            density="compact"
            class="mt-3"
            data-test="request-already"
            >{{ t('decouverte.request.already') }}</v-alert
          >

          <template v-if="isTv && info.data.value.seasons.length > 0">
            <h3 class="hb-micro-label mt-5 mb-2">{{ t('decouverte.request.seasons') }}</h3>
            <ul class="hb-list-card" :aria-label="t('decouverte.request.seasons')">
              <li class="hb-list-card__row request-row">
                <v-checkbox-btn
                  :model-value="allSelected"
                  :indeterminate="someSelected"
                  :disabled="requestable.length === 0"
                  :aria-label="t('decouverte.request.select_all')"
                  class="flex-grow-0"
                  data-test="request-all"
                  @update:model-value="toggleAll"
                />
                <span class="hb-list-card__main font-weight-bold">{{
                  t('decouverte.request.select_all')
                }}</span>
                <span
                  class="hb-list-card__meta num me-2"
                  aria-live="polite"
                  data-test="request-count"
                  >{{ t('decouverte.request.selected', { count: selected.length }) }}</span
                >
              </li>
              <li
                v-for="season in info.data.value.seasons"
                :key="season.number"
                class="hb-list-card__row request-row"
                :data-test="`request-season-${season.number}`"
              >
                <v-checkbox-btn
                  v-model="selected"
                  :value="season.number"
                  :disabled="season.state !== 'none'"
                  :aria-label="t('decouverte.request.season', { n: season.number })"
                  class="flex-grow-0"
                />
                <div class="hb-list-card__main">
                  <div class="hb-list-card__title">
                    <span>{{ t('decouverte.request.season', { n: season.number }) }}</span>
                    <StatusChip
                      v-if="season.state !== 'none'"
                      :color="season.state === 'available' ? 'success' : 'info'"
                      :label="t(`decouverte.request.state.${season.state}`)"
                      :data-test="`request-season-state-${season.number}`"
                    />
                  </div>
                  <div class="hb-list-card__meta num">
                    {{ t('decouverte.request.episodes', { count: season.episodeCount }) }}
                  </div>
                </div>
              </li>
            </ul>
          </template>

          <template v-if="info.data.value.options && !nothingToRequest">
            <h3 class="hb-micro-label mt-5 mb-2">{{ t('decouverte.request.options.title') }}</h3>
            <template v-if="options && server">
              <v-select
                v-if="options.servers.length > 1"
                :model-value="server.id"
                :items="serverItems"
                :label="t('decouverte.request.options.server_label')"
                density="compact"
                data-test="request-server"
                @update:model-value="pickServer"
              />
              <p v-else class="text-body-small text-muted mb-3">
                {{ t('decouverte.request.options.server', { server: server.name }) }}
              </p>
              <v-select
                v-model="profileId"
                :items="profileItems"
                :label="t('decouverte.request.options.profile')"
                density="compact"
                data-test="request-profile"
              />
              <v-select
                v-model="rootFolder"
                :items="server.rootFolders"
                :label="t('decouverte.request.options.folder')"
                density="compact"
                data-test="request-folder"
              />
              <v-autocomplete
                v-model="tagIds"
                :items="tagItems"
                :label="t('decouverte.request.options.tags')"
                multiple
                chips
                closable-chips
                density="compact"
                data-test="request-tags"
              />
            </template>
            <p v-else class="text-body-small text-muted" data-test="request-options-default">
              {{
                t('decouverte.request.options.not_advanced', {
                  name: info.data.value.requester?.name ?? '',
                })
              }}
            </p>
          </template>
        </template>
      </v-card-text>
      <v-card-actions class="px-6 pb-4">
        <v-spacer />
        <v-btn variant="text" @click="open = false">{{ t('common.action.cancel') }}</v-btn>
        <v-btn
          color="primary"
          variant="flat"
          :disabled="
            info.data.value === undefined ||
            info.isFetching.value ||
            nothingToRequest ||
            (isTv && selected.length === 0)
          "
          :loading="submit.isPending.value"
          data-test="request-submit"
          @click="submit.mutate()"
          >{{ t('decouverte.request.submit', { count: isTv ? selected.length : 0 }) }}</v-btn
        >
      </v-card-actions>
    </v-card>
  </component>
</template>

<style scoped>
.hb-list-card__row.request-row {
  min-height: 56px;
  padding-block: 6px;
  padding-inline-start: 6px;
}
</style>
