<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Édition des raccourcis (lot 9.3) : une ligne par raccourci (libellé,
// page de Hubarr ou adresse externe), ordre réglable, ajout d'une page de la
// barre latérale ou d'une adresse libre ; enregistrement de la liste entière.
import {
  HOME_SHORTCUTS_MAX,
  HOME_SHORTCUT_LABEL_MAX,
  isShortcutUrl,
  type HomeShortcut,
} from '@hubarr/shared';
import { useMutation, useQueryClient } from '@tanstack/vue-query';
import { computed, nextTick, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { apiErrorText } from '../../../app/api/error-text';
import { useNotifyStore } from '../../../app/stores/notify';
import ResponsiveDialog from '../../../components/ResponsiveDialog.vue';
import {
  msAdd,
  msArrowDownward,
  msArrowUpward,
  msClose,
  msLink,
} from '../../../components/symbols';
import { dashboardApi, type ShortcutPage } from '../dashboard-api';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{ items: readonly HomeShortcut[]; pages: readonly ShortcutPage[] }>();
const { t } = useI18n();
const notify = useNotifyStore();
const queryClient = useQueryClient();

interface Row extends HomeShortcut {
  key: number;
}
let nextKey = 0;
const rows = ref<Row[]>(props.items.map((item) => ({ ...item, key: nextKey++ })));
const full = computed(() => rows.value.length >= HOME_SHORTCUTS_MAX);
const valid = computed(() =>
  rows.value.every(
    (row) =>
      row.label.trim() !== '' &&
      row.label.trim().length <= HOME_SHORTCUT_LABEL_MAX &&
      isShortcutUrl(row.url.trim()),
  ),
);

const labelRule = (value: string) => value.trim() !== '' || t('dashboard.shortcuts.label_required');
const urlRule = (value: string) =>
  isShortcutUrl(value.trim()) || t('dashboard.shortcuts.invalid_url');

async function add(row: HomeShortcut) {
  if (full.value) return;
  rows.value.push({ ...row, key: nextKey++ });
  await nextTick();
  document.querySelector<HTMLInputElement>('[data-test="shortcut-row"]:last-child input')?.focus();
}
function move(index: number, delta: number) {
  const target = index + delta;
  const list = rows.value;
  const row = list[index];
  const other = list[target];
  if (row === undefined || other === undefined) return;
  list.splice(index, 1, other);
  list.splice(target, 1, row);
}

const save = useMutation({
  mutationFn: () =>
    dashboardApi.saveShortcuts({
      items: rows.value.map((row) => ({ label: row.label.trim(), url: row.url.trim() })),
    }),
  onSuccess: (value) => {
    queryClient.setQueryData(['dashboard', 'shortcuts'], value);
    notify.success('dashboard.shortcuts.saved');
    open.value = false;
  },
  onError: (error) => {
    notify.error('common.labels.text', { text: apiErrorText(error, t, 'error.generic.message') });
  },
});
</script>

<template>
  <ResponsiveDialog v-model="open" :title="t('dashboard.shortcuts.dialog_title')" :max-width="640">
    <p class="text-body-medium text-muted mb-4">{{ t('dashboard.shortcuts.hint') }}</p>
    <p v-if="rows.length === 0" class="text-body-medium text-muted" data-test="shortcuts-none">
      {{ t('dashboard.shortcuts.none') }}
    </p>
    <ol class="shortcut-rows" data-test="shortcut-rows">
      <li v-for="(row, index) in rows" :key="row.key" class="shortcut-row" data-test="shortcut-row">
        <v-text-field
          v-model="row.label"
          :label="t('dashboard.shortcuts.label')"
          :rules="[labelRule]"
          :maxlength="HOME_SHORTCUT_LABEL_MAX"
          density="compact"
          hide-details="auto"
          class="shortcut-row__label"
          data-test="shortcut-label"
        />
        <v-text-field
          v-model="row.url"
          :label="t('dashboard.shortcuts.url')"
          :rules="[urlRule]"
          :placeholder="t('dashboard.shortcuts.url_placeholder')"
          density="compact"
          hide-details="auto"
          class="shortcut-row__url mono"
          inputmode="url"
          data-test="shortcut-url"
        />
        <div class="shortcut-row__actions">
          <v-btn
            :icon="msArrowUpward"
            :disabled="index === 0"
            :aria-label="t('dashboard.shortcuts.move_up', { label: row.label })"
            variant="text"
            size="small"
            @click="move(index, -1)"
          />
          <v-btn
            :icon="msArrowDownward"
            :disabled="index === rows.length - 1"
            :aria-label="t('dashboard.shortcuts.move_down', { label: row.label })"
            variant="text"
            size="small"
            @click="move(index, 1)"
          />
          <v-btn
            :icon="msClose"
            :aria-label="t('dashboard.shortcuts.remove', { label: row.label })"
            variant="text"
            size="small"
            data-test="shortcut-remove"
            @click="rows.splice(index, 1)"
          />
        </div>
      </li>
    </ol>
    <div class="d-flex flex-wrap ga-2 mt-2">
      <v-menu>
        <template #activator="{ props: menu }">
          <v-btn
            v-bind="menu"
            :prepend-icon="msAdd"
            :disabled="full || pages.length === 0"
            variant="tonal"
            data-test="shortcut-add-page"
            >{{ t('dashboard.shortcuts.add_page') }}</v-btn
          >
        </template>
        <v-list density="compact" max-height="320" data-test="shortcut-pages">
          <v-list-item
            v-for="page in pages"
            :key="page.path"
            :title="page.label"
            :prepend-icon="page.icon"
            :data-path="page.path"
            data-test="shortcut-page"
            @click="add({ label: page.label, url: page.path })"
          />
        </v-list>
      </v-menu>
      <v-btn
        :prepend-icon="msLink"
        :disabled="full"
        variant="tonal"
        data-test="shortcut-add-url"
        @click="add({ label: '', url: 'https://' })"
        >{{ t('dashboard.shortcuts.add_url') }}</v-btn
      >
    </div>
    <p v-if="full" class="text-body-small text-muted mt-2 mb-0">
      {{ t('dashboard.shortcuts.max', { max: HOME_SHORTCUTS_MAX }) }}
    </p>
    <template #actions>
      <v-btn variant="text" @click="open = false">{{ t('common.action.cancel') }}</v-btn>
      <v-btn
        color="primary"
        variant="flat"
        :disabled="!valid"
        :loading="save.isPending.value"
        data-test="shortcuts-save"
        @click="save.mutate()"
        >{{ t('common.action.save') }}</v-btn
      >
    </template>
  </ResponsiveDialog>
</template>

<style scoped>
.shortcut-rows {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.shortcut-row {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr) auto;
  align-items: start;
  gap: 8px;
}
.shortcut-row__actions {
  display: flex;
}
@media (max-width: 599px) {
  .shortcut-row {
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .shortcut-row__url {
    grid-row: 2;
  }
  .shortcut-row__actions {
    grid-row: 1 / span 2;
    grid-column: 2;
    flex-direction: column;
  }
}
</style>
