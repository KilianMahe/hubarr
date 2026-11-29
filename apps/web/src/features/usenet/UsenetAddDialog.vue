<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Ajout de NZB (liens, un par ligne, et fichiers `.nzb` glissés ou choisis),
// avec catégorie : partagé par la page du client Usenet et la page
// Téléchargements (plan des écarts B6).
import type { UsenetClientId } from '@hubarr/shared';
import { useQueryClient } from '@tanstack/vue-query';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { apiErrorText } from '../../app/api/error-text';
import { useFormat } from '../../app/format';
import { useNotifyStore } from '../../app/stores/notify';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import { msDelete, msUploadFile } from '../../components/symbols';
import { fileToBase64 } from '../downloads/torrents-api';
import { usenetApi, usenetKeys } from './usenet';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{ client: UsenetClientId; categories: readonly string[] }>();
const emit = defineEmits<{ added: [] }>();
const { t } = useI18n();
const format = useFormat();
const notify = useNotifyStore();
const queryClient = useQueryClient();
const api = computed(() => usenetApi(props.client));

const urls = ref('');
const category = ref<string | null>(null);
const files = ref<File[]>([]);
const adding = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);
watch(open, (visible) => {
  if (!visible) return;
  urls.value = '';
  files.value = [];
});

async function run(task: () => Promise<unknown>): Promise<boolean> {
  try {
    await task();
    notify.success('usenet.toast.added');
    return true;
  } catch (error) {
    notify.error('common.labels.text', { text: apiErrorText(error, t, 'usenet.toast.error') });
    return false;
  }
}

async function submit(): Promise<void> {
  const links = urls.value
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '');
  if (links.length === 0 && files.value.length === 0) {
    notify.error('usenet.modal_add.required');
    return;
  }
  adding.value = true;
  const trimmed = category.value?.trim();
  const target = trimmed === undefined || trimmed === '' ? null : trimmed;
  let ok = true;
  try {
    if (files.value.length > 0) {
      const payload = await Promise.all(
        files.value.map(async (file) => ({ name: file.name, content: await fileToBase64(file) })),
      );
      ok = (await run(() => api.value.addFiles(payload, target))) && ok;
    }
    for (const url of links) ok = (await run(() => api.value.addUrl(url, target))) && ok;
  } finally {
    adding.value = false;
    await queryClient.invalidateQueries({ queryKey: usenetKeys.all(props.client) });
  }
  if (ok) {
    open.value = false;
    emit('added');
  }
}
</script>

<template>
  <ResponsiveDialog v-model="open" :title="t('usenet.modal_add.title')" :max-width="600">
    <div data-test="usenet-add">
      <v-textarea
        v-model="urls"
        :label="t('usenet.modal_add.urls_label')"
        :placeholder="t('usenet.modal_add.urls_placeholder')"
        :hint="t('usenet.modal_add.urls_hint')"
        persistent-hint
        rows="3"
        auto-grow
        data-test="usenet-add-urls"
      />
      <div class="text-caption text-muted mt-4 mb-1">{{ t('usenet.modal_add.file_label') }}</div>
      <v-sheet
        border
        rounded
        class="pa-4 text-center cursor-pointer"
        @click="fileInput?.click()"
        @dragover.prevent
        @drop.prevent="files.push(...Array.from(($event as DragEvent).dataTransfer?.files ?? []))"
      >
        <v-icon :icon="msUploadFile" size="28" />
        <div class="text-body-medium">{{ t('usenet.modal_add.drop_text') }}</div>
        <div class="text-caption text-muted">{{ t('usenet.modal_add.drop_browse') }}</div>
        <input
          ref="fileInput"
          type="file"
          accept=".nzb"
          multiple
          hidden
          data-test="usenet-add-file"
          @change="
            files.push(...Array.from(($event.target as HTMLInputElement).files ?? []));
            ($event.target as HTMLInputElement).value = '';
          "
        />
      </v-sheet>
      <v-list v-if="files.length > 0" density="compact">
        <v-list-item
          v-for="(file, index) in files"
          :key="index"
          :title="file.name"
          :subtitle="format.bytes(file.size)"
        >
          <template #append>
            <v-btn
              :icon="msDelete"
              size="small"
              variant="text"
              :aria-label="t('usenet.modal_add.file_remove_title')"
              @click="files.splice(index, 1)"
            />
          </template>
        </v-list-item>
      </v-list>
      <v-combobox
        v-model="category"
        :items="[...categories]"
        :label="t('usenet.modal_add.category_label')"
        :placeholder="t('usenet.modal_add.category_placeholder')"
        clearable
        density="compact"
        class="mt-3"
      />
    </div>
    <template #actions>
      <v-btn variant="text" @click="open = false">{{ t('usenet.modal_add.cancel') }}</v-btn>
      <v-btn
        color="primary"
        variant="flat"
        :loading="adding"
        data-test="usenet-add-submit"
        @click="submit"
        >{{ t('usenet.modal_add.submit') }}</v-btn
      >
    </template>
  </ResponsiveDialog>
</template>
