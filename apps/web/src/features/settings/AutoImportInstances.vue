<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Import automatique (lot 12), dans la carte de sa tâche planifiée : une case
// par instance Radarr/Sonarr/Lidarr (et Chaptarr, instance unique, lot 36d) à
// traiter, avec son dernier passage, et l'aperçu
// de chaque instance en fenêtre (sans quitter les paramètres).
import {
  SERVICE_SETTINGS,
  autoImportInstancesSchema,
  type AutoImportInstance,
  type AutoImportInstances,
} from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { api } from '../../app/api/client';
import { useFormat } from '../../app/format';
import { useOptimisticToggle } from '../../app/optimistic-toggle';
import { useNotifyStore } from '../../app/stores/notify';
import { msVisibility } from '../../components/symbols';
import AutoImportPreviewDialog from './AutoImportPreviewDialog.vue';
import {
  AUTO_IMPORT_INSTANCES_KEY as KEY,
  AUTO_IMPORT_INSTANCES_URL as URL,
} from './auto-import-api';

const { t } = useI18n();
const format = useFormat();
const notify = useNotifyStore();
const queryClient = useQueryClient();

const instances = useQuery({
  queryKey: KEY,
  queryFn: ({ signal }) => api.get(URL, autoImportInstancesSchema, signal),
});

const save = useMutation({
  mutationFn: (instance: AutoImportInstance) =>
    api.post(
      `${URL}/save`,
      { service: instance.service, slug: instance.slug, enabled: !instance.enabled },
      autoImportInstancesSchema,
    ),
  onSuccess: (data: AutoImportInstances) => {
    queryClient.setQueryData(KEY, data);
    notify.success('admin.tasks.saved');
  },
  onError: () => {
    notify.error('error.generic.message');
  },
});

const list = computed(() => instances.data.value?.instances ?? []);
const keyOf = (instance: AutoImportInstance) => `${instance.service}:${instance.slug}`;
const enabledToggle = useOptimisticToggle<string>();
function toggle(instance: AutoImportInstance): void {
  enabledToggle.run(keyOf(instance), !instance.enabled, () => save.mutateAsync(instance));
}
/** Service de l'instance, omis quand il porte le même nom (Chaptarr). */
const serviceLabel = (instance: AutoImportInstance) => SERVICE_SETTINGS[instance.service].label;

/** Instance dont l'aperçu est ouvert. */
const previewed = ref<AutoImportInstance | null>(null);
const previewOpen = ref(false);
function openPreview(instance: AutoImportInstance): void {
  previewed.value = instance;
  previewOpen.value = true;
}
</script>

<template>
  <div data-test="auto-import-instances">
    <h4 class="hb-micro-label">{{ t('admin.tasks.arr_auto_import.instances_title') }}</h4>
    <p class="auto-import__hint">
      {{ t('admin.tasks.arr_auto_import.instances_hint') }}
    </p>
    <v-progress-linear v-if="instances.isPending.value" indeterminate color="primary" />
    <p v-else-if="list.length === 0" class="auto-import__hint">
      {{ t('admin.tasks.arr_auto_import.instances_empty') }}
    </p>
    <ul v-else class="hb-list-card">
      <li
        v-for="instance in list"
        :key="keyOf(instance)"
        class="hb-list-card__row auto-import-instance"
        :data-test="`auto-import-instance-${keyOf(instance)}`"
      >
        <v-checkbox-btn
          :model-value="enabledToggle.value(keyOf(instance), instance.enabled)"
          :aria-label="instance.name"
          :disabled="save.isPending.value"
          class="flex-grow-0"
          data-test="auto-import-instance-enabled"
          @update:model-value="toggle(instance)"
        />
        <div class="hb-list-card__main">
          <div class="hb-list-card__title">{{ instance.name }}</div>
          <div class="hb-list-card__meta">
            <template v-if="serviceLabel(instance) !== instance.name"
              >{{ serviceLabel(instance) }} ·
            </template>
            {{
              instance.lastRun
                ? t('admin.tasks.arr_auto_import.instance_last_run', {
                    date: format.dateTime(instance.lastRun.at),
                    count: instance.lastRun.imported,
                  })
                : t('admin.tasks.never_run')
            }}
          </div>
        </div>
        <v-btn
          variant="text"
          size="small"
          color="primary"
          :prepend-icon="msVisibility"
          :aria-label="t('admin.tasks.arr_auto_import.open_preview_of', { name: instance.name })"
          data-test="auto-import-instance-preview"
          @click="openPreview(instance)"
          >{{ t('admin.tasks.arr_auto_import.open_preview') }}</v-btn
        >
      </li>
    </ul>
    <AutoImportPreviewDialog v-if="previewed" v-model="previewOpen" :instance="previewed" />
  </div>
</template>

<style scoped>
.auto-import__hint {
  margin: 4px 0 8px;
  color: rgb(var(--v-theme-muted));
  font-size: var(--hb-text-secondary);
}
/* Mobile : « Aperçu » passe sous le texte. */
@media (max-width: 599px) {
  .auto-import-instance {
    flex-wrap: wrap;
  }
  .auto-import-instance .hb-list-card__main {
    flex-basis: calc(100% - 60px);
  }
  .auto-import-instance > .v-btn {
    margin-inline-start: 48px;
  }
}
</style>
