<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Import d'un fichier ou d'un dossier orphelin par Lidarr (lot 35d) ou
// Chaptarr (lot 36d) : aperçu de l'application limité aux fichiers de
// l'entrée. Seuls les fichiers qu'elle identifie elle-même (artiste, album et
// pistes ; auteur, livre et édition ; sans refus) peuvent être cochés ; la
// correspondance ne se corrige pas ici. L'application revalide les fichiers
// au moment de l'import et les range dans sa bibliothèque.
import type { OrphanEntry } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { apiErrorText } from '../../app/api/error-text';
import { useFormat } from '../../app/format';
import { useNotifyStore } from '../../app/stores/notify';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import { msDownload, msWarningFill } from '../../components/symbols';
import { identifiedImportApi, type IdentifiedFile } from './orphans-api';

const props = defineProps<{ item: OrphanEntry & { service: 'lidarr' | 'chaptarr' } }>();
const emit = defineEmits<{ imported: [item: OrphanEntry] }>();
const open = defineModel<boolean>({ required: true });
const { t } = useI18n();
const format = useFormat();
const notify = useNotifyStore();

/** Clés i18n propres au service (`music_*` ou `book_*`). */
const prefix = computed(() => (props.item.service === 'lidarr' ? 'music' : 'book'));
const service = computed(() => identifiedImportApi(props.item.service));

const preview = useQuery({
  queryKey: computed(() => ['orphans', 'import', props.item.service, props.item.key] as const),
  queryFn: ({ signal }) => service.value.preview(props.item.key, signal),
  enabled: open,
  staleTime: Infinity,
  gcTime: 0,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  retry: false,
});
const files = computed<IdentifiedFile[]>(() => preview.data.value ?? []);
// Fichiers cochés : tous ceux que l'application identifie, d'office.
const chosen = ref<Set<string>>(new Set());
watch(
  files,
  (list) => {
    chosen.value = new Set(list.filter((file) => file.importable).map((file) => file.path));
  },
  { immediate: true },
);
function toggle(path: string, selected: boolean): void {
  const next = new Set(chosen.value);
  if (selected) next.add(path);
  else next.delete(path);
  chosen.value = next;
}

const running = ref(false);
const failure = ref<string | null>(null);

async function runImport(): Promise<void> {
  if (chosen.value.size === 0) return;
  running.value = true;
  failure.value = null;
  try {
    await service.value.run(props.item.key, [...chosen.value]);
    // L'entrée a quitté le résultat dès le lancement de l'import.
    emit('imported', props.item);
    notify.success(`orphans.import.${prefix.value}_started`, { name: props.item.name });
    open.value = false;
  } catch (error) {
    failure.value = apiErrorText(error, t, 'orphans.import.failed');
  } finally {
    running.value = false;
  }
}
</script>

<template>
  <ResponsiveDialog v-model="open" :title="t('orphans.import.title')" :max-width="760">
    <div data-test="orphan-identified-import">
      <p class="text-body-medium text-muted code orphan-import__path mb-3">{{ item.path }}</p>
      <p class="text-body-small text-muted mb-2">{{ t(`orphans.import.${prefix}_help`) }}</p>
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
        v-else-if="files.length === 0"
        class="text-body-medium text-muted"
        data-test="orphan-import-empty"
      >
        {{ t(`orphans.import.${prefix}_no_files`) }}
      </p>
      <div v-else class="d-flex flex-column ga-2">
        <div
          v-for="file in files"
          :key="file.path"
          class="identified-file d-flex align-start ga-2"
          :class="{ 'identified-file--off': !chosen.has(file.path) }"
          data-test="orphan-identified-file"
        >
          <v-checkbox-btn
            :model-value="chosen.has(file.path)"
            :disabled="!file.importable || running"
            :aria-label="t('dashboard.queue.manage.select_file', { name: file.name })"
            density="compact"
            data-test="orphan-identified-file-select"
            @update:model-value="toggle(file.path, Boolean($event))"
          />
          <div class="flex-grow-1 min-w-0 pt-1">
            <div class="text-body-medium font-weight-medium identified-file__name">
              {{ file.name }}
            </div>
            <div class="text-body-small text-muted">
              {{ [file.quality, format.bytes(file.size)].filter(Boolean).join(' · ') }}
            </div>
            <div v-if="file.label" class="text-body-small" data-test="orphan-identified-file-match">
              {{ file.label }}
            </div>
            <div
              v-for="(reason, index) in file.rejections"
              :key="index"
              class="text-body-small text-warning"
              data-test="orphan-identified-file-rejection"
            >
              <v-icon :icon="msWarningFill" size="12" /> {{ reason }}
            </div>
            <div
              v-if="!file.importable && file.rejections.length === 0"
              class="text-body-small text-warning"
              data-test="orphan-identified-file-unidentified"
            >
              <v-icon :icon="msWarningFill" size="12" />
              {{ t(`orphans.import.${prefix}_unidentified`) }}
            </div>
          </div>
        </div>
      </div>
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
        :disabled="chosen.size === 0"
        :loading="running"
        data-test="orphan-import-confirm"
        @click="runImport"
        >{{ t('orphans.import.confirm', { count: chosen.size }) }}</v-btn
      >
    </template>
  </ResponsiveDialog>
</template>

<style scoped>
.orphan-import__path,
.identified-file__name {
  overflow-wrap: anywhere;
}
.identified-file {
  padding: 12px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
}
.identified-file--off {
  opacity: 0.75;
}
.min-w-0 {
  min-width: 0;
}
</style>
