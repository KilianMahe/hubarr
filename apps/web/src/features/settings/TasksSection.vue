<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Section « Tâches planifiées » (`section-tasks`) : une carte par tâche, avec
// activation et horaire (intervalle, chaque jour ou chaque semaine à heure
// fixe, enregistrés dès le changement), dernier et prochain passage, et
// lancement immédiat. Les tâches tournent sur le serveur, navigateur fermé ;
// elles sont désactivées par défaut.
import {
  SCHEDULED_TASK_INTERVALS,
  SCHEDULED_TASK_MODES,
  scheduledTaskSchema,
  scheduledTaskTimeSchema,
  scheduledTasksResponseSchema,
  type ScheduledTask,
  type ScheduledTaskId,
  type ScheduledTaskInterval,
  type ScheduledTaskMode,
  type ScheduledTaskSaveRequest,
  type ScheduledTasksResponse,
} from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { useI18n } from 'vue-i18n';
import { api } from '../../app/api/client';
import { useFormat } from '../../app/format';
import { useOptimisticToggle } from '../../app/optimistic-toggle';
import { useNotifyStore } from '../../app/stores/notify';
import SettingRow from '../../components/ds/SettingRow.vue';
import SettingsCard from '../../components/ds/SettingsCard.vue';
import { msPlayArrowFill, msSchedule } from '../../components/symbols';
import AutoImportInstances from './AutoImportInstances.vue';
import SettingsSectionHead from './SettingsSectionHead.vue';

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

const modeItems = SCHEDULED_TASK_MODES.map((value) => ({
  value,
  title: t(`admin.tasks.mode.${value}`),
}));

// Jours d'un passage hebdomadaire, du lundi au dimanche ; valeur comme
// `Date.getDay()` (0 = dimanche), nom du calendrier (index 0 = lundi).
const dayItems = [1, 2, 3, 4, 5, 6, 0].map((value) => ({
  value,
  title: t(`calendar.weekdays.full.${(value + 6) % 7}`),
}));

/** Heure saisie (`HH:MM`) : enregistrée si elle est complète et a changé. */
function saveTime(task: ScheduledTask, value: string): void {
  if (value === task.dailyTime || !scheduledTaskTimeSchema.safeParse(value).success) return;
  save.mutate({ id: task.id, patch: { dailyTime: value } });
}

const enabledToggle = useOptimisticToggle<ScheduledTaskId>();
function setEnabled(id: ScheduledTaskId, enabled: boolean): void {
  enabledToggle.run(id, enabled, () => save.mutateAsync({ id, patch: { enabled } }));
}

const isSaving = (id: ScheduledTaskId) => save.isPending.value && save.variables.value?.id === id;
const isRunning = (task: ScheduledTask) =>
  task.running || (run.isPending.value && run.variables.value === task.id);
</script>

<template>
  <section id="section-tasks" data-section="tasks">
    <SettingsSectionHead
      :title="t('admin.tasks.title')"
      :description="t('admin.tasks.description')"
    />

    <v-progress-linear v-if="tasks.isPending.value" indeterminate color="primary" />
    <v-alert v-else-if="tasks.isError.value" type="error" variant="tonal">{{
      t('error.generic.message')
    }}</v-alert>
    <div v-else-if="tasks.data.value" class="hb-stack">
      <SettingsCard
        v-for="task in tasks.data.value.tasks"
        :key="task.id"
        :title="t(`admin.tasks.${task.id}.title`)"
        :icon="msSchedule"
        :description="t(`admin.tasks.${task.id}.description`)"
        :data-task="task.id"
      >
        <template #actions>
          <v-switch
            :model-value="enabledToggle.value(task.id, task.enabled)"
            :label="t('admin.tasks.enabled')"
            :loading="isSaving(task.id)"
            hide-details
            data-test="task-enabled"
            @update:model-value="(value) => setEnabled(task.id, value === true)"
          />
        </template>
        <SettingRow :title="t('admin.tasks.mode_label')">
          <div class="task-schedule">
            <v-select
              :model-value="task.mode"
              :items="modeItems"
              :aria-label="t('admin.tasks.mode_label')"
              density="compact"
              hide-details
              data-test="task-mode"
              @update:model-value="
                (value: ScheduledTaskMode) => save.mutate({ id: task.id, patch: { mode: value } })
              "
            />
            <v-select
              v-if="task.mode === 'interval'"
              :model-value="task.intervalMinutes"
              :items="intervalItems"
              :label="t('admin.tasks.interval_label')"
              density="compact"
              hide-details
              data-test="task-interval"
              @update:model-value="
                (value: ScheduledTaskInterval) =>
                  save.mutate({ id: task.id, patch: { intervalMinutes: value } })
              "
            />
            <v-select
              v-if="task.mode === 'weekly'"
              :model-value="task.weeklyDay"
              :items="dayItems"
              :label="t('admin.tasks.day_label')"
              density="compact"
              hide-details
              data-test="task-day"
              @update:model-value="
                (value: number) => save.mutate({ id: task.id, patch: { weeklyDay: value } })
              "
            />
            <v-text-field
              v-if="task.mode !== 'interval'"
              :key="`${task.id}-${task.dailyTime}`"
              :model-value="task.dailyTime"
              :label="t('admin.tasks.time_label')"
              type="time"
              density="compact"
              hide-details
              data-test="task-time"
              @change="(event: Event) => saveTime(task, (event.target as HTMLInputElement).value)"
            />
          </div>
        </SettingRow>
        <div class="task-run">
          <div class="task-run__status" data-test="task-status">
            <span v-if="isRunning(task)">{{ t('admin.tasks.running') }}</span>
            <span v-else-if="task.lastRun">
              {{ t('admin.tasks.last_run', { date: format.dateTime(task.lastRun.at) }) }} ·
              {{ t(`admin.tasks.${task.id}.processed`, { count: task.lastRun.processed }) }}
            </span>
            <span v-else class="text-muted">{{ t('admin.tasks.never_run') }}</span>
            <span v-if="task.lastRun && task.lastRun.failed.length > 0" class="text-error">{{
              t('admin.tasks.failed', { names: task.lastRun.failed.join(', ') })
            }}</span>
            <span v-if="task.nextRunAt" class="text-muted">{{
              t('admin.tasks.next_run', { date: format.dateTime(task.nextRunAt) })
            }}</span>
            <span v-else class="text-muted">{{ t('admin.tasks.not_scheduled') }}</span>
          </div>
          <v-btn
            variant="tonal"
            color="primary"
            :prepend-icon="msPlayArrowFill"
            :loading="isRunning(task)"
            data-test="task-run"
            @click="run.mutate(task.id)"
            >{{ t('admin.tasks.run_now') }}</v-btn
          >
        </div>
        <AutoImportInstances v-if="task.id === 'arr_auto_import'" class="mb-4" />
      </SettingsCard>
    </div>
  </section>
</template>

<style scoped>
/* Planification puis fréquence (ou jour et heure), empilées dans la colonne du contrôle. */
.task-schedule {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
/* Dernier et prochain passage à gauche, « Lancer maintenant » à droite. */
.task-run {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 24px;
  padding: 14px 0;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.task-run__status {
  display: flex;
  flex: 1 1 240px;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  font-size: var(--hb-text-secondary);
}
@media (min-width: 960px) {
  .task-run {
    padding-inline: 4px;
  }
}
</style>
