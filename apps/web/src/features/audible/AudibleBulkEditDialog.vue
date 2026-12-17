<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Modification en masse de la bibliothèque Audible (#544), comme celle des
// Séries : surveillance du suivi et des nouveaux tomes, « Ne pas modifier »
// par défaut ; seuls les champs choisis sont envoyés.
import type { AudibleFollowsMonitor } from '@hubarr/shared';
import { computed, reactive, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';

const open = defineModel<boolean>({ required: true });
defineProps<{ count: number; loading: boolean }>();
const emit = defineEmits<{ save: [changes: Omit<AudibleFollowsMonitor, 'ids'>] }>();
const { t } = useI18n();

const empty = { monitored: '', monitorNew: '' };
const form = reactive({ ...empty });
watch(open, (value) => {
  if (value) Object.assign(form, empty);
});

const keep = computed(() => ({ value: '', title: t('audible.bulk.keep') }));
const monitoredItems = computed(() => [
  keep.value,
  { value: 'true', title: t('audible.monitor.on') },
  { value: 'false', title: t('audible.monitor.off') },
]);
const monitorNewItems = computed(() => [
  keep.value,
  { value: 'true', title: t('common.status.yes') },
  { value: 'false', title: t('common.status.no') },
]);
const unchanged = computed(() => form.monitored === '' && form.monitorNew === '');

function save(): void {
  const changes: Omit<AudibleFollowsMonitor, 'ids'> = {};
  if (form.monitored !== '') changes.monitored = form.monitored === 'true';
  if (form.monitorNew !== '') changes.monitorNew = form.monitorNew === 'true';
  emit('save', changes);
}

const field = { density: 'compact', variant: 'outlined', hideDetails: true } as const;
</script>

<template>
  <ResponsiveDialog
    v-model="open"
    :title="t('audible.bulk.edit')"
    data-test="audible-bulk-edit-dialog"
  >
    <div class="audible-bulk-grid">
      <v-select
        v-bind="field"
        v-model="form.monitored"
        :items="monitoredItems"
        :label="t('audible.bulk.monitored')"
        data-test="audible-bulk-monitored"
      />
      <v-select
        v-bind="field"
        v-model="form.monitorNew"
        :items="monitorNewItems"
        :label="t('audible.bulk.monitor_new')"
        data-test="audible-bulk-monitor-new"
      />
    </div>
    <p class="text-body-small text-muted mt-3">
      {{ t('audible.bulk.selected_info', { count }) }}
    </p>
    <template #actions>
      <v-btn variant="text" @click="open = false">{{ t('common.action.cancel') }}</v-btn>
      <v-btn
        color="primary"
        variant="flat"
        :loading="loading"
        :disabled="unchanged"
        data-test="audible-bulk-save"
        @click="save"
        >{{ t('common.action.save') }}</v-btn
      >
    </template>
  </ResponsiveDialog>
</template>

<style scoped>
.audible-bulk-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 12px;
}
</style>
