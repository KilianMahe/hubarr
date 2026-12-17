<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Puce de l'état du dernier téléchargement d'un tome (chaîne « Livres audio »,
// #531) : libellé de l'état (l'information ne tient pas qu'à la couleur) ;
// au survol, la version, le client et la date, le motif d'un échec, celui
// d'un import dans BookOrbit raté ou le nombre de fichiers importés (#511).
// Pendant le téléchargement, la progression lue par la file d'attente (#539),
// pour un compte qui la lit ; la fin du transfert relit les suivis.
import type { AudiobookDownload } from '@hubarr/shared';
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';
import { serviceLabel } from '../../app/services';
import StatusChip from '../../components/ds/StatusChip.vue';
import { msDownload, msError } from '../../components/symbols';
import { AUDIBLE_KEY, DOWNLOAD_STATE_COLORS, useAudibleFollows } from './audible-api';
import { audiobookQueueOptions, transferProgress } from './audiobook-queue';

const props = defineProps<{ download: AudiobookDownload }>();
const { t } = useI18n();
const format = useFormat();
const client = useQueryClient();

const follows = useAudibleFollows();
const queue = useQuery(
  audiobookQueueOptions(
    () => props.download.state === 'downloading' && follows.data.value?.audiobooksQueue === true,
  ),
);
const queued = computed(() =>
  props.download.state === 'downloading'
    ? queue.data.value?.items.find((item) => item.id === props.download.id)
    : undefined,
);
const progress = computed(() => transferProgress(queued.value));
// Transfert fini, en échec ou retiré : l'état du tome se relit.
watch(
  () => queued.value?.state,
  (next, previous) => {
    if (previous !== undefined && next !== previous) {
      void client.invalidateQueries({ queryKey: AUDIBLE_KEY, exact: true });
    }
  },
);
const label = computed(() => {
  const state = t(`audiobooks.download.state.${props.download.state}`);
  return progress.value === null
    ? state
    : t('audiobooks.download.state_progress', { state, percent: progress.value });
});

const hint = computed(() => {
  const download = props.download;
  const summary = t('audiobooks.download.state_hint', {
    release: download.release,
    client: serviceLabel(download.client),
    date: format.dateTime(download.updatedAt) ?? '',
  });
  if (download.error !== null)
    return `${t(`audiobooks.download_error.${download.error}`)} — ${summary}`;
  if (download.importError != null)
    return `${t(`audiobooks.import_error.${download.importError}`)} — ${summary}`;
  if (download.state === 'imported' && download.importedFiles != null)
    return `${t('audiobooks.import.done_hint', { count: download.importedFiles })} — ${summary}`;
  return summary;
});
</script>

<template>
  <StatusChip
    :label="label"
    :color="DOWNLOAD_STATE_COLORS[download.state]"
    :icon="download.state === 'failed' || download.importError != null ? msError : msDownload"
    :title="hint"
    data-test="audiobook-download-state"
    :data-state="download.state"
    :data-progress="progress ?? undefined"
  />
</template>
