<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Import manuel d'un fichier ou d'un dossier orphelin (lot 16) : aperçu de
// Radarr ou de Sonarr limité aux fichiers de l'entrée, correspondance à
// corriger (même éditeur que l'import de la file), puis suivi de la commande
// jusqu'à sa fin.
import type { OrphanEntry } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { apiErrorText } from '../../app/api/error-text';
import { useNotifyStore } from '../../app/stores/notify';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import { msDownload } from '../../components/symbols';
import ManualImportFile from '../dashboard/ManualImportFile.vue';
import {
  episodeImportRequest,
  episodeRows,
  importable,
  movieImportRequest,
  movieRows,
  type ArrService,
  type ImportRow,
} from '../dashboard/manual-import';
import { moviesApi } from '../movies/movies-api';
import { useArrCommand } from '../movies/useArrCommand';
import { seriesApi } from '../series/series-api';
import { orphansApi } from './orphans-api';

const props = defineProps<{ item: OrphanEntry }>();
const emit = defineEmits<{ imported: [item: OrphanEntry] }>();
const open = defineModel<boolean>({ required: true });
const { t } = useI18n();
const notify = useNotifyStore();
// Entrées Radarr et Sonarr seulement : l'import Lidarr n'est pas proposé (lot 35d).
const service = computed((): ArrService => (props.item.service === 'radarr' ? 'radarr' : 'sonarr'));

const commands = useArrCommand({
  statusOf: (instance, cmdId) =>
    props.item.service === 'radarr'
      ? moviesApi.commandStatus(instance, cmdId)
      : seriesApi.commandStatus(instance, cmdId),
});

const preview = useQuery({
  queryKey: computed(() => ['orphans', 'import', props.item.key] as const),
  queryFn: async ({ signal }) =>
    props.item.service === 'radarr'
      ? movieRows((await orphansApi.moviePreview(props.item.key, signal)).files)
      : episodeRows((await orphansApi.episodePreview(props.item.key, signal)).files),
  enabled: open,
  staleTime: Infinity,
  gcTime: 0,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  retry: false,
});
const rows = ref<ImportRow[]>([]);
watch(
  () => preview.data.value,
  (data) => {
    rows.value = (data ?? []).map((row) => ({ ...row }));
  },
  { immediate: true },
);

const running = ref(false);
const progress = ref<string | null>(null);
const failure = ref<string | null>(null);
const selected = computed(() => importable(rows.value, service.value));

async function runImport(): Promise<void> {
  if (selected.value.length === 0) return;
  running.value = true;
  failure.value = null;
  progress.value = null;
  try {
    const started =
      props.item.service === 'radarr'
        ? await orphansApi.importMovies(props.item.key, movieImportRequest(rows.value))
        : await orphansApi.importEpisodes(props.item.key, episodeImportRequest(rows.value));
    // L'entrée a quitté le résultat dès le lancement de l'import.
    emit('imported', props.item);
    if (started.cmdId === null) {
      open.value = false;
      return;
    }
    const result = await commands.follow(props.item.slug, started.cmdId, ({ status }) => {
      progress.value = status.message;
    });
    if (result.outcome === 'completed') {
      notify.success('orphans.import.done', { name: props.item.name });
      open.value = false;
    } else if (result.outcome === 'failed') {
      failure.value = result.status.message ?? t('orphans.import.failed');
    }
  } catch (error) {
    failure.value = apiErrorText(error, t, 'orphans.import.failed');
  } finally {
    running.value = false;
  }
}

function updateRow(index: number, value: ImportRow): void {
  rows.value = rows.value.map((row, position) => (position === index ? value : row));
}
</script>

<template>
  <ResponsiveDialog v-model="open" :title="t('orphans.import.title')" :max-width="860">
    <div data-test="orphan-import">
      <p class="text-body-medium text-muted mono orphan-import__path mb-3">{{ item.path }}</p>
      <p class="text-body-small text-muted mb-2">{{ t('orphans.import.help') }}</p>
      <v-progress-linear v-if="preview.isPending.value" indeterminate color="primary" />
      <v-alert
        v-else-if="preview.isError.value"
        type="error"
        variant="tonal"
        density="compact"
        data-test="orphan-import-preview-error"
        >{{ apiErrorText(preview.error.value, t, 'orphans.import.preview_failed') }}</v-alert
      >
      <p
        v-else-if="rows.length === 0"
        class="text-body-medium text-muted"
        data-test="orphan-import-empty"
      >
        {{ t('orphans.import.no_files') }}
      </p>
      <div v-else class="d-flex flex-column ga-2">
        <ManualImportFile
          v-for="(file, index) in rows"
          :key="file.path"
          :row="file"
          :service="service"
          :slug="item.slug"
          @update:row="updateRow(index, $event)"
        />
      </div>
      <div v-if="running && progress" class="text-body-small mt-3">{{ progress }}</div>
      <v-alert
        v-if="failure"
        type="error"
        variant="tonal"
        density="compact"
        class="mt-3"
        data-test="orphan-import-error"
        >{{ failure }}</v-alert
      >
    </div>

    <template #actions>
      <v-btn variant="text" :disabled="running" @click="open = false">{{
        t('common.action.cancel')
      }}</v-btn>
      <v-btn
        :prepend-icon="msDownload"
        color="primary"
        variant="flat"
        :disabled="selected.length === 0"
        :loading="running"
        data-test="orphan-import-confirm"
        @click="runImport"
        >{{ t('orphans.import.confirm', { count: selected.length }) }}</v-btn
      >
    </template>
  </ResponsiveDialog>
</template>

<style scoped>
.orphan-import__path {
  overflow-wrap: anywhere;
}
</style>
