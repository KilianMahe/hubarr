<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglet Historique de la page Activité : lectures fusionnées et
// dédoublonnées des sources (serveur filtré, 365 derniers jours), 25 par
// page, « Charger plus » ajoute la suite. Une ligne ouvre son détail.
import type { HubPlay } from '@hubarr/shared';
import { useInfiniteQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import PlayRows from './PlayRows.vue';
import SourcesDownAlert from './SourcesDownAlert.vue';
import { hubApi } from './activity-api';
import { useActivityServer } from './activity-hub';

const emit = defineEmits<{ play: [play: HubPlay] }>();
const { t } = useI18n();
const { param } = useActivityServer();

const query = useInfiniteQuery({
  queryKey: computed(() => ['activity', 'history', param.value ?? '']),
  queryFn: ({ pageParam, signal }) => hubApi.history(pageParam, param.value, signal),
  initialPageParam: 0,
  getNextPageParam: (last) => last.nextCursor ?? undefined,
  staleTime: 60_000,
  retry: false,
});
const pages = computed(() => query.data.value?.pages ?? []);
const rows = computed(() => pages.value.flatMap((page) => page.rows));
const first = computed(() => pages.value[0]);
</script>

<template>
  <section data-test="activity-history">
    <SourcesDownAlert :states="first?.sources" />
    <v-alert
      v-if="first?.truncated"
      type="info"
      variant="tonal"
      density="compact"
      class="mb-3"
      data-test="activity-history-truncated"
      >{{ t('activity.hub.history_truncated') }}</v-alert
    >
    <div class="activity-card">
      <v-progress-linear v-if="query.isPending.value" indeterminate color="primary" />
      <p v-else-if="rows.length === 0" class="text-muted pa-4 ma-0">
        {{ t('activity.hub.history_empty') }}
      </p>
      <PlayRows v-else :plays="rows" @open="(play) => emit('play', play)" />
      <div v-if="query.hasNextPage.value" class="pa-3">
        <v-btn
          variant="tonal"
          block
          :loading="query.isFetchingNextPage.value"
          data-test="activity-history-more"
          @click="query.fetchNextPage()"
          >{{ t('media_server.history.load_more') }}</v-btn
        >
      </div>
    </div>
  </section>
</template>
