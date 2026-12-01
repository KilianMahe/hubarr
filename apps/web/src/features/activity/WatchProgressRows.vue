<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Suivi de lecture du compte connecté (lot 8.2), en haut des pages Plex et
// Emby. Rien n'apparaît sans compte relié.
import { useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { mediaServerApi, type MediaServerId } from './activity-api';
import WatchProgressSections from './WatchProgressSections.vue';

const props = defineProps<{ service: MediaServerId }>();
const emit = defineEmits<{ open: [id: string] }>();

const query = useQuery({
  queryKey: computed(() => [props.service, 'progress', 'me']),
  queryFn: ({ signal }) => mediaServerApi(props.service).myProgress(signal),
  staleTime: 60_000,
  retry: false,
});
const data = computed(() => (query.data.value?.linked ? query.data.value : undefined));
</script>

<template>
  <WatchProgressSections
    v-if="data"
    :service="service"
    :progress="data"
    @open="(id) => emit('open', id)"
  />
</template>
