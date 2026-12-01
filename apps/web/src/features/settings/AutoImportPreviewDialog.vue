<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Import automatique (lot 12) : fenêtre d'aperçu d'une instance, ouverte
// depuis la carte de la tâche planifiée. Ce que ferait un passage maintenant
// (correspondance retenue et sa source, ou raison de l'écart), sans rien
// modifier, puis « Lancer maintenant » : la fenêtre montre alors le résultat.
import {
  autoImportPreviewSchema,
  autoImportRunResponseSchema,
  type AutoImportFile,
  type AutoImportInstance,
  type AutoImportItem,
} from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { api } from '../../app/api/client';
import { useFormat } from '../../app/format';
import { useNotifyStore } from '../../app/stores/notify';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import { msPlayArrowFill, msRefresh } from '../../components/symbols';
import { AUTO_IMPORT_INSTANCES_KEY, AUTO_IMPORT_INSTANCES_URL } from './auto-import-api';
import { autoImportFileLabel, autoImportStatus } from './auto-import';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{ instance: AutoImportInstance }>();

const { t } = useI18n();
const format = useFormat();
const notify = useNotifyStore();
const queryClient = useQueryClient();
const key = (suffix: string) => `admin.tasks.arr_auto_import.preview.${suffix}`;
const url = computed(
  () =>
    `${AUTO_IMPORT_INSTANCES_URL}/${props.instance.service}/${encodeURIComponent(props.instance.slug)}`,
);

const preview = useQuery({
  queryKey: computed(() => [
    ...AUTO_IMPORT_INSTANCES_KEY,
    props.instance.service,
    props.instance.slug,
  ]),
  queryFn: ({ signal }) => api.get(url.value, autoImportPreviewSchema, signal),
  enabled: open,
  gcTime: 0,
  retry: false,
});

/** Résultat de « Lancer maintenant », montré à la place de l'aperçu. */
const ranItems = ref<AutoImportItem[] | null>(null);
watch(open, (value) => {
  if (value) ranItems.value = null;
});
const items = computed(() => ranItems.value ?? preview.data.value?.items ?? []);

const run = useMutation({
  mutationFn: () => api.post(`${url.value}/run`, {}, autoImportRunResponseSchema),
  onSuccess: (result) => {
    ranItems.value = result.items;
    if (result.run.failed) notify.error(key('run_partial'));
    else notify.success(key('run_done'), { imported: result.run.imported });
    void queryClient.invalidateQueries({ queryKey: AUTO_IMPORT_INSTANCES_KEY, exact: true });
  },
  onError: () => {
    notify.error(key('run_error'));
  },
});

async function refresh(): Promise<void> {
  ranItems.value = null;
  await preview.refetch();
}

const fileLabel = (file: AutoImportFile) => autoImportFileLabel(file, props.instance.service);
</script>

<template>
  <ResponsiveDialog
    v-model="open"
    :title="t(key('title'), { name: instance.name })"
    :max-width="760"
  >
    <div data-test="auto-import-preview">
      <p class="text-body-medium text-muted mb-3">{{ t(key('hint')) }}</p>
      <v-progress-linear v-if="preview.isPending.value" indeterminate color="primary" />
      <v-alert
        v-else-if="preview.isError.value && ranItems === null"
        type="error"
        variant="tonal"
        density="compact"
        >{{ t(key('error')) }}</v-alert
      >
      <p
        v-else-if="items.length === 0"
        class="text-body-medium text-muted text-center py-4"
        data-test="auto-import-empty"
      >
        {{ t(key('empty')) }}
      </p>
      <v-list v-else class="bg-transparent border rounded-lg py-0">
        <template v-for="(item, index) in items" :key="item.downloadId">
          <v-divider v-if="index > 0" />
          <v-list-item :data-test="`auto-import-item-${item.downloadId}`">
            <v-list-item-title class="d-flex flex-wrap align-center ga-2 text-wrap">
              <span class="text-break">{{ item.title }}</span>
              <v-chip
                size="x-small"
                variant="tonal"
                :color="autoImportStatus(item).color"
                data-test="auto-import-status"
                >{{ t(key(autoImportStatus(item).key)) }}</v-chip
              >
            </v-list-item-title>
            <v-list-item-subtitle v-if="item.message" class="text-wrap">{{
              item.message
            }}</v-list-item-subtitle>
            <ul class="auto-import-files mt-2">
              <li v-for="file in item.files" :key="file.path" data-test="auto-import-file">
                <div class="text-body-medium">
                  <v-chip
                    size="x-small"
                    variant="tonal"
                    :color="file.import ? 'success' : undefined"
                    class="me-1"
                    >{{ t(key(file.import ? 'will_import' : 'skipped')) }}</v-chip
                  >
                  <span class="text-break">{{ file.name }}</span>
                  <span class="text-muted"> · {{ format.bytes(file.size) }}</span>
                </div>
                <div class="text-body-small text-muted">
                  <template v-if="fileLabel(file)">{{ fileLabel(file) }} · </template>
                  <template v-if="file.import && file.source">{{
                    t(key('match'), { source: t(key(`source.${file.source}`)) })
                  }}</template>
                  <template v-else-if="file.reason">{{ t(key(`reason.${file.reason}`)) }}</template>
                  <template v-if="file.rejections.length > 0">
                    : {{ file.rejections.join(' · ') }}</template
                  >
                </div>
              </li>
            </ul>
          </v-list-item>
        </template>
      </v-list>
    </div>
    <template #actions-start>
      <v-btn
        variant="text"
        :prepend-icon="msRefresh"
        :loading="preview.isFetching.value"
        :disabled="run.isPending.value"
        data-test="auto-import-refresh"
        @click="refresh"
        >{{ t(key('refresh')) }}</v-btn
      >
    </template>
    <template #actions>
      <v-btn
        color="primary"
        variant="flat"
        :prepend-icon="msPlayArrowFill"
        :loading="run.isPending.value"
        :disabled="items.length === 0 || ranItems !== null"
        data-test="auto-import-run"
        @click="run.mutate()"
        >{{ t(key('run_now')) }}</v-btn
      >
    </template>
  </ResponsiveDialog>
</template>

<style scoped>
.auto-import-files {
  list-style: none;
  padding: 0 0 8px;
  display: grid;
  gap: 8px;
}
</style>
