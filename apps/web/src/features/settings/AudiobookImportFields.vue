<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Section « Import dans BookOrbit » de la carte Livres audio (#511) :
// bibliothèque et dossier de BookOrbit qui reçoivent les livres importés,
// puis correspondances de chemins (dossier vu par le client → même dossier
// monté en lecture seule dans le conteneur Hubarr), chacune avec « Tester
// l'accès ». Les champs appartiennent au formulaire de la carte (v-model),
// enregistré par son bouton.
import {
  type AudiobookPathCheckResponse,
  type AudiobookPathMapping,
  type AudiobookSettingsOptions,
} from '@hubarr/shared';
import { useMutation } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { notifyError } from '../../app/api/error-toast';
import { useNotifyStore } from '../../app/stores/notify';
import { msAdd, msArrowForward, msDelete } from '../../components/symbols';
import { checkAudiobookPath } from './settings-api';

const props = defineProps<{
  /** Choix lus à l'ouverture de la carte ; `undefined` tant qu'ils ne sont pas là. */
  options: AudiobookSettingsOptions['bookorbit'] | undefined;
}>();
const libraryId = defineModel<number | null>('libraryId', { required: true });
const folderId = defineModel<number | null>('folderId', { required: true });
const mappings = defineModel<AudiobookPathMapping[]>('mappings', { required: true });

const { t } = useI18n();
const notify = useNotifyStore();

const libraries = computed(() => props.options?.libraries ?? []);
const library = computed(() => libraries.value.find((item) => item.id === libraryId.value) ?? null);
const libraryItems = computed(() =>
  libraries.value.map((item) => ({ value: item.id, title: item.name })),
);
const folderItems = computed(() =>
  (library.value?.folders ?? []).map((item) => ({ value: item.id, title: item.name })),
);
// Une autre bibliothèque : son dossier, le seul s'il n'y en a qu'un.
function setLibrary(value: number | null): void {
  libraryId.value = value;
  const folders = libraries.value.find((item) => item.id === value)?.folders ?? [];
  folderId.value = folders.length === 1 ? (folders[0]?.id ?? null) : null;
}

function addMapping(): void {
  mappings.value = [...mappings.value, { from: '', to: '' }];
}
function removeMapping(index: number): void {
  mappings.value = mappings.value.filter((_, position) => position !== index);
  results.value = {};
}
function setMapping(index: number, key: keyof AudiobookPathMapping, value: string): void {
  mappings.value = mappings.value.map((item, position) =>
    position === index ? { ...item, [key]: value } : item,
  );
  if (key === 'to') results.value = { ...results.value, [index]: undefined };
}

/** Résultat du dernier « Tester l'accès » de chaque correspondance. */
const results = ref<Record<number, AudiobookPathCheckResponse | undefined>>({});
const check = useMutation({
  mutationFn: (input: { index: number; path: string }) => checkAudiobookPath(input.path),
  onSuccess: (result, input) => {
    results.value = { ...results.value, [input.index]: result };
  },
  onError: (error) => {
    notifyError(notify, error, t, 'error.generic.message');
  },
});
function checking(index: number): boolean {
  return check.isPending.value && check.variables.value?.index === index;
}
function statusText(result: AudiobookPathCheckResponse): string {
  return t(`admin.audiobooks.path_status.${result.status}`, { entries: result.entries ?? 0 });
}
</script>

<template>
  <section class="audiobook-import" data-test="audiobooks-import">
    <h3 class="audiobook-import__title">{{ t('admin.audiobooks.import_title') }}</h3>
    <p class="text-body-medium text-muted">{{ t('admin.audiobooks.import_help') }}</p>

    <v-alert
      v-if="options === null"
      type="info"
      variant="tonal"
      density="compact"
      data-test="audiobooks-no-bookorbit"
      >{{ t('admin.audiobooks.no_bookorbit') }}</v-alert
    >
    <template v-else-if="options">
      <v-alert
        v-if="options.libraries === null"
        type="warning"
        variant="tonal"
        density="compact"
        data-test="audiobooks-bookorbit-error"
        >{{ t('admin.audiobooks.bookorbit_error') }}</v-alert
      >
      <v-alert
        v-else-if="!options.canUpload"
        type="warning"
        variant="tonal"
        density="compact"
        data-test="audiobooks-key-upload"
        >{{ t('admin.audiobooks.key_upload') }}</v-alert
      >
      <div class="audiobook-import__row">
        <v-select
          :model-value="libraryId"
          :items="libraryItems"
          :label="t('admin.audiobooks.library')"
          :hint="t('admin.audiobooks.library_hint')"
          persistent-hint
          clearable
          data-test="audiobooks-library"
          @update:model-value="(value: number | null) => setLibrary(value)"
        />
        <v-select
          v-model="folderId"
          :items="folderItems"
          :label="t('admin.audiobooks.folder')"
          :disabled="library === null"
          hide-details="auto"
          data-test="audiobooks-folder"
        />
      </div>
      <v-alert
        v-if="library && !library.multiFile"
        type="warning"
        variant="tonal"
        density="compact"
        data-test="audiobooks-library-single-file"
        >{{ t('admin.audiobooks.library_single_file') }}</v-alert
      >
    </template>

    <div class="audiobook-import__mappings">
      <div class="audiobook-import__label">{{ t('admin.audiobooks.mappings') }}</div>
      <p class="text-body-small text-muted">{{ t('admin.audiobooks.mappings_hint') }}</p>
      <div
        v-for="(mapping, index) in mappings"
        :key="index"
        class="audiobook-import__mapping"
        data-test="audiobooks-mapping"
      >
        <div class="audiobook-import__paths">
          <v-text-field
            :model-value="mapping.from"
            :label="t('admin.audiobooks.mapping_from')"
            hide-details
            spellcheck="false"
            data-test="audiobooks-mapping-from"
            @update:model-value="(value: string) => setMapping(index, 'from', value)"
          />
          <v-icon :icon="msArrowForward" class="audiobook-import__arrow" aria-hidden="true" />
          <v-text-field
            :model-value="mapping.to"
            :label="t('admin.audiobooks.mapping_to')"
            hide-details
            spellcheck="false"
            data-test="audiobooks-mapping-to"
            @update:model-value="(value: string) => setMapping(index, 'to', value)"
          />
          <v-btn
            :icon="msDelete"
            variant="text"
            size="small"
            :aria-label="t('admin.audiobooks.mapping_remove')"
            :title="t('admin.audiobooks.mapping_remove')"
            data-test="audiobooks-mapping-remove"
            @click="removeMapping(index)"
          />
        </div>
        <div class="audiobook-import__check">
          <v-btn
            variant="tonal"
            size="small"
            :disabled="!mapping.to.startsWith('/')"
            :loading="checking(index)"
            data-test="audiobooks-mapping-check"
            @click="check.mutate({ index, path: mapping.to })"
            >{{ t('admin.audiobooks.mapping_check') }}</v-btn
          >
          <span
            v-if="results[index]"
            :class="results[index].status === 'ok' ? 'text-success' : 'text-error'"
            class="text-body-small"
            role="status"
            data-test="audiobooks-mapping-status"
            :data-status="results[index].status"
            >{{ statusText(results[index]) }}</span
          >
        </div>
      </div>
      <div>
        <v-btn
          :prepend-icon="msAdd"
          variant="text"
          :disabled="mappings.length >= 20"
          data-test="audiobooks-mapping-add"
          @click="addMapping"
          >{{ t('admin.audiobooks.mapping_add') }}</v-btn
        >
      </div>
    </div>
  </section>
</template>

<style scoped>
.audiobook-import {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 16px;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.audiobook-import__title,
.audiobook-import p {
  margin: 0;
}
.audiobook-import__title {
  font-size: 14px;
  font-weight: 700;
}
.audiobook-import__label {
  font-size: 13px;
  font-weight: 600;
}
.audiobook-import__row {
  display: grid;
  grid-template-columns: 1fr;
  align-items: start;
  gap: 16px 12px;
}
.audiobook-import__mappings {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.audiobook-import__mapping {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.audiobook-import__paths {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 8px;
  align-items: center;
}
/* Mobile : chemins l'un sous l'autre, flèche masquée, « Retirer » à droite du premier. */
.audiobook-import__paths > :nth-child(1) {
  grid-column: 1;
}
.audiobook-import__arrow {
  display: none;
}
.audiobook-import__paths > :nth-child(3) {
  grid-column: 1;
  grid-row: 2;
}
.audiobook-import__paths > :nth-child(4) {
  grid-column: 2;
  grid-row: 1;
}
.audiobook-import__check {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 12px;
}
@media (min-width: 960px) {
  .audiobook-import__row {
    grid-template-columns: 1fr 1fr;
  }
  .audiobook-import__paths {
    grid-template-columns: 1fr auto 1fr auto;
  }
  .audiobook-import__paths > :nth-child(n) {
    grid-column: auto;
    grid-row: auto;
  }
  .audiobook-import__arrow {
    display: inline-flex;
    color: rgb(var(--v-theme-muted));
  }
}
</style>
