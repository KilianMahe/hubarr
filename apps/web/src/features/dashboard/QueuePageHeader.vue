<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// En-tête des pages « File d'attente » Radarr et Sonarr : titre et bouton
// « Actualiser la liste » (`reloadQueues`), en-tête de sous-page Cinéma.
import { useQueryClient } from '@tanstack/vue-query';
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useServiceAccess } from '../../app/access';
import SubPageHead from '../../components/ds/SubPageHead.vue';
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
  <SubPageHead :title="t('media.queue_page.title')">
    <v-btn
      :prepend-icon="msRefresh"
      variant="outlined"
      :loading="reloading"
      data-test="queue-page-reload"
      @click="reload"
      >{{ t('dashboard.queue.reload') }}</v-btn
    >
  </SubPageHead>
</template>
