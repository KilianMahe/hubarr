<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Section « Tâches planifiées » (`section-tasks`) : une carte par tâche, avec
// activation et fréquence (enregistrées dès le changement), dernier et
// prochain passage, et lancement immédiat. Les tâches tournent sur le serveur,
// navigateur fermé ; elles sont désactivées par défaut.
import {
  SCHEDULED_TASK_INTERVALS,
  scheduledTaskSchema,
  scheduledTasksResponseSchema,
  type ScheduledTask,
  type ScheduledTaskId,
  type ScheduledTaskInterval,
  type ScheduledTaskSaveRequest,
  type ScheduledTasksResponse,
} from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { useI18n } from 'vue-i18n';
import { api } from '../../app/api/client';
import { useFormat } from '../../app/format';
import { useNotifyStore } from '../../app/stores/notify';
import { msPlayArrowFill } from '../../components/symbols';
import AutoImportInstances from './AutoImportInstances.vue';

const TASKS_KEY = ['admin', 'settings', 'tasks'] as const;
const { t } = useI18n();
const notify = useNotifyStore();
const format = useFormat();
const queryClient = useQueryClient();

const tasks = useQuery({
  queryKey: TASKS_KEY,
  queryFn: ({ signal }) =>
    api.get('/api/admin/settings/tasks', scheduledTasksResponseSchema, signal),
});

const taskUrl = (id: ScheduledTaskId, action: 'save' | 'run') =>
  `/api/admin/settings/tasks/${id}/${action}`;

/** Remplace une tâche dans le cache par l'état renvoyé par le serveur. */
function store(task: ScheduledTask): void {
  const updated = new Map<string, ScheduledTask>([[task.id, task]]);
  queryClient.setQueryData<ScheduledTasksResponse>(TASKS_KEY, (current) =>
    current === undefined
      ? current
      : { tasks: current.tasks.map((row) => updated.get(row.id) ?? row) },
  );
}

const save = useMutation({
  mutationFn: ({ id, patch }: { id: ScheduledTaskId; patch: ScheduledTaskSaveRequest }) =>
    api.post(taskUrl(id, 'save'), patch, scheduledTaskSchema),
  onSuccess: (task) => {
    store(task);
    notify.success('admin.tasks.saved');
  },
  onError: async () => {
    notify.error('error.generic.message');
    await queryClient.invalidateQueries({ queryKey: TASKS_KEY });
  },
});

const run = useMutation({
  mutationFn: (id: ScheduledTaskId) => api.post(taskUrl(id, 'run'), undefined, scheduledTaskSchema),
  onSuccess: (task) => {
    store(task);
    // Passage lancé à la main : toast seulement, rien à garder dans le centre.
    notify.success('admin.tasks.run_done', undefined, { history: false });
  },
  onError: () => {
    notify.error('error.generic.message');
  },
});

function intervalLabel(minutes: number): string {
  return minutes < 60
    ? t('admin.tasks.every_minutes', { count: minutes })
    : t('admin.tasks.every_hours', { count: minutes / 60 });
}
const intervalItems = SCHEDULED_TASK_INTERVALS.map((value) => ({
  value,
  title: intervalLabel(value),
}));

const isSaving = (id: ScheduledTaskId) => save.isPending.value && save.variables.value?.id === id;
const isRunning = (task: ScheduledTask) =>
  task.running || (run.isPending.value && run.variables.value === task.id);
</script>

<template>
  <section id="section-tasks" data-section="tasks">
    <h2 class="text-title-large mb-1">{{ t('admin.tasks.title') }}</h2>
    <p class="text-body-medium text-muted mb-4">{{ t('admin.tasks.description') }}</p>

    <v-progress-linear v-if="tasks.isPending.value" indeterminate color="primary" />
    <v-alert v-else-if="tasks.isError.value" type="error" variant="tonal">{{
      t('error.generic.message')
    }}</v-alert>
    <template v-else-if="tasks.data.value">
      <v-card
        v-for="task in tasks.data.value.tasks"
        :key="task.id"
        variant="outlined"
        class="mb-4"
        :data-task="task.id"
      >
        <v-card-item>
          <v-card-title class="text-title-medium text-wrap">{{
            t(`admin.tasks.${task.id}.title`)
          }}</v-card-title>
          <template #append>
            <v-switch
              :model-value="task.enabled"
              :label="t('admin.tasks.enabled')"
              :loading="isSaving(task.id)"
              color="primary"
              hide-details
              inset
              data-test="task-enabled"
              @update:model-value="
                (value) => save.mutate({ id: task.id, patch: { enabled: value === true } })
              "
            />
          </template>
        </v-card-item>
        <v-card-text class="d-flex flex-column ga-4">
          <p class="text-body-medium text-muted">{{ t(`admin.tasks.${task.id}.description`) }}</p>
          <v-select
            :model-value="task.intervalMinutes"
            :items="intervalItems"
            :label="t('admin.tasks.interval_label')"
            hide-details
            style="max-width: 320px"
            data-test="task-interval"
            @update:model-value="
              (value: ScheduledTaskInterval) =>
                save.mutate({ id: task.id, patch: { intervalMinutes: value } })
            "
          />
          <div class="text-body-medium d-flex flex-column ga-1" data-test="task-status">
            <span v-if="isRunning(task)">{{ t('admin.tasks.running') }}</span>
            <span v-else-if="task.lastRun">
              {{ t('admin.tasks.last_run', { date: format.dateTime(task.lastRun.at) }) }} ·
              {{ t(`admin.tasks.${task.id}.processed`, { count: task.lastRun.processed }) }}
            </span>
            <span v-else class="text-muted">{{ t('admin.tasks.never_run') }}</span>
            <span v-if="task.lastRun && task.lastRun.failed.length > 0" class="text-error">{{
              t('admin.tasks.failed', { names: task.lastRun.failed.join(', ') })
            }}</span>
            <span v-if="task.nextRunAt">{{
              t('admin.tasks.next_run', { date: format.dateTime(task.nextRunAt) })
            }}</span>
            <span v-else class="text-muted">{{ t('admin.tasks.not_scheduled') }}</span>
          </div>
          <AutoImportInstances v-if="task.id === 'arr_auto_import'" />
        </v-card-text>
        <v-card-actions class="px-4 pb-4">
          <v-btn
            variant="tonal"
            color="primary"
            :prepend-icon="msPlayArrowFill"
            :loading="isRunning(task)"
            data-test="task-run"
            @click="run.mutate(task.id)"
            >{{ t('admin.tasks.run_now') }}</v-btn
          >
        </v-card-actions>
      </v-card>
    </template>
  </section>
</template>
