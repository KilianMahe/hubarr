<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// En-tête des pages « File d'attente » Radarr et Sonarr : titre et bouton
// « Actualiser la liste » (`reloadQueues`).
import { useQueryClient } from '@tanstack/vue-query';
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useServiceAccess } from '../../app/access';
import { msRefresh } from '../../components/symbols';
import { reloadQueues } from './queue-reload';

const props = defineProps<{ service: 'radarr' | 'sonarr'; slug: string }>();
const { t } = useI18n();
const queryClient = useQueryClient();
const { canWrite } = useServiceAccess(
  () => props.service,
  () => props.slug,
);

const reloading = ref(false);
async function reload(): Promise<void> {
  reloading.value = true;
  try {
    await reloadQueues(
      queryClient,
      [{ service: props.service, slug: props.slug }],
      () => canWrite.value,
    );
  } finally {
    reloading.value = false;
  }
}
</script>

<template>
  <div class="d-flex align-center mb-2 ga-2">
    <h2 class="text-title-medium">{{ t('media.queue_page.title') }}</h2>
    <v-spacer />
    <v-btn
      :prepend-icon="msRefresh"
      size="small"
      variant="tonal"
      :loading="reloading"
      data-test="queue-page-reload"
      @click="reload"
      >{{ t('dashboard.queue.reload') }}</v-btn
    >
  </div>
</template>
