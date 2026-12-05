<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Suivi de lecture du compte connecté (lot 8.2), onglet « Mon Plex » /
// « Mon Emby » des pages Plex et Emby (lot 26.3) : ses rangées, ou un message
// quand le compte n'est relié à aucun utilisateur du serveur, que le serveur
// ne répond pas, ou qu'il n'y a rien à reprendre.
import { SERVICE_SETTINGS } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import EmptyState from '../../components/EmptyState.vue';
import { msBookmark, msError, msPersonOff } from '../../components/symbols';
import { mediaServerApi, type MediaServerId } from './activity-api';
import WatchProgressSections from './WatchProgressSections.vue';

const props = defineProps<{ service: MediaServerId }>();
const emit = defineEmits<{ open: [id: string] }>();
const { t } = useI18n();

const query = useQuery({
  queryKey: computed(() => [props.service, 'progress', 'me']),
  queryFn: ({ signal }) => mediaServerApi(props.service).myProgress(signal),
  staleTime: 60_000,
  retry: false,
});
const label = computed(() => SERVICE_SETTINGS[props.service].label);

/** Message à la place des rangées, ou `null` quand il y a de quoi afficher. */
const state = computed(() => {
  const data = query.data.value;
  if (query.isError.value || (data?.linked === true && !data.available))
    return { icon: msError, key: 'unavailable' };
  if (data === undefined) return null;
  if (!data.linked) return { icon: msPersonOff, key: 'unlinked' };
  if (data.resume.length + data.nextUp.length + data.paused.length === 0)
    return { icon: msBookmark, key: 'empty' };
  return null;
});
</script>

<template>
  <div :data-test="`${service}-mine`">
    <v-progress-linear
      v-if="query.isPending.value"
      indeterminate
      color="service"
      class="mb-4"
      :aria-label="t('common.status.loading')"
    />
    <EmptyState
      v-else-if="state"
      :icon="state.icon"
      :title="t(`media_server.mine.${state.key}`, { service: label })"
      :data-test="`${service}-mine-${state.key}`"
    />
    <WatchProgressSections
      v-else-if="query.data.value"
      :service="service"
      :progress="query.data.value"
      @open="(id) => emit('open', id)"
    />
  </div>
</template>
