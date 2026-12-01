<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Confirmation d'une action de nettoyage sur un ou plusieurs titres (lot 15) :
// liste des titres et place récupérée, options d'une suppression (fichiers,
// demandes Seerr ; une saison perd toujours ses fichiers), puis exécution titre
// par titre avec la progression. Focus sur « Annuler » à l'ouverture : une
// validation au clavier par mégarde ne supprime rien.
import type { CleanupAction, CleanupSuggestion } from '@hubarr/shared';
import { formatBytes } from '@hubarr/shared';
import { computed, nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import { cleanupItemLabel } from './cleanup-display';
import { deleteChoices, totalBytes, type CleanupActionOptions } from './cleanup-api';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{
  action: CleanupAction;
  items: readonly CleanupSuggestion[];
  /** Titres traités pendant l'exécution (`null` : pas commencée). */
  progress: number | null;
}>();
const emit = defineEmits<{ confirm: [options: CleanupActionOptions] }>();
const { t, locale } = useI18n();

const deleteFiles = ref(true);
const deleteSeerrRequests = ref(false);
watch(open, async (value) => {
  if (!value) return;
  deleteFiles.value = true;
  deleteSeerrRequests.value = false;
  await nextTick();
  setTimeout(() => cancel.value?.$el.focus(), 50);
});
const cancel = ref<{ $el: HTMLElement } | null>(null);

const choices = computed(() => deleteChoices(props.items));
const running = computed(() => props.progress !== null);
const size = computed(() => formatBytes(totalBytes(props.items), locale.value));
/** Titres montrés : les premiers, puis « et N autres ». */
const SHOWN = 8;
const shown = computed(() => props.items.slice(0, SHOWN));
const freed = computed(
  () => props.action === 'delete' && (deleteFiles.value || !choices.value.filesOption),
);
</script>

<template>
  <ResponsiveDialog
    v-model="open"
    :title="t(`cleanup.confirm.${action}_title`, { count: items.length })"
    :max-width="560"
  >
    <div data-test="cleanup-confirm">
      <p class="text-body-medium mb-3">
        {{ t(`cleanup.confirm.${action}_text`, { count: items.length }) }}
      </p>
      <ul class="cleanup-confirm__list text-body-medium mb-3">
        <li v-for="item in shown" :key="item.key">{{ cleanupItemLabel(item, t) }}</li>
        <li v-if="items.length > SHOWN" class="text-muted">
          {{ t('cleanup.confirm.others', { count: items.length - SHOWN }) }}
        </li>
      </ul>
      <p v-if="action === 'delete'" class="text-body-medium mb-2">
        {{ freed ? t('cleanup.confirm.freed', { size }) : t('cleanup.confirm.kept_files') }}
      </p>
      <template v-if="action === 'delete'">
        <v-checkbox
          v-if="choices.filesOption"
          v-model="deleteFiles"
          :disabled="running"
          hide-details
          density="compact"
          :label="t('cleanup.confirm.delete_files')"
          data-test="cleanup-delete-files"
        />
        <v-checkbox
          v-if="choices.requests > 0"
          v-model="deleteSeerrRequests"
          :disabled="running"
          hide-details
          density="compact"
          :label="t('cleanup.confirm.delete_requests', { count: choices.requests })"
          data-test="cleanup-delete-requests"
        />
        <p v-if="choices.seasons" class="text-body-small text-muted mt-2">
          {{ t('cleanup.confirm.seasons_hint') }}
        </p>
      </template>
      <div v-if="running" class="mt-3" role="status">
        <v-progress-linear
          :model-value="((progress ?? 0) * 100) / Math.max(1, items.length)"
          color="primary"
          rounded
        />
        <p class="text-body-small text-muted mt-1">
          {{ t('cleanup.confirm.progress', { done: progress ?? 0, total: items.length }) }}
        </p>
      </div>
    </div>
    <template #actions>
      <v-btn ref="cancel" variant="text" :disabled="running" @click="open = false">{{
        t('common.action.cancel')
      }}</v-btn>
      <v-btn
        :color="action === 'delete' ? 'error' : 'primary'"
        variant="flat"
        :loading="running"
        data-test="cleanup-confirm-run"
        @click="emit('confirm', { deleteFiles, deleteSeerrRequests })"
        >{{ t(`cleanup.action.${action}`) }}</v-btn
      >
    </template>
  </ResponsiveDialog>
</template>

<style scoped>
.cleanup-confirm__list {
  margin: 0;
  padding-left: 20px;
}
</style>
