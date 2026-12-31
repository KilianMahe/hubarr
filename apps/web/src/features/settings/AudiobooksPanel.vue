<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte « Livres audio » de « Services externes » (#510), à côté d'Audible :
// la chaîne de Hubarr, en parallèle de Chaptarr, qui cherche un livre suivi
// sur les indexeurs Prowlarr d'un tag dédié. Mêmes ligne repliable, état et
// boutons qu'une carte de service (`ServiceCard`) ; « Activé » s'enregistre
// tout de suite, le reste par « Enregistrer ». Les choix (tags et indexeurs de
// chacun, clients configurés et leurs catégories, bibliothèques BookOrbit pour
// l'import, #511) ne sont lus qu'à l'ouverture de la carte.
import {
  AUDIOBOOK_LANGUAGES,
  SERVICE_SETTINGS,
  audiobooksReady,
  type AudiobookClient,
  type AudiobookLanguage,
  type AudiobookPathMapping,
  type AudiobookSettings,
  type SettingsResponse,
} from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, reactive, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { notifyError } from '../../app/api/error-toast';
import { languageNameFromCode } from '../../app/language-names';
import { useOptimisticToggle } from '../../app/optimistic-toggle';
import { useNotifyStore } from '../../app/stores/notify';
import StatusDot from '../../components/ds/StatusDot.vue';
import type { StatusKind } from '../../components/ds/status';
import { msHeadphones } from '../../components/symbols';
import AudiobookImportFields from './AudiobookImportFields.vue';
import {
  AUDIOBOOK_OPTIONS_KEY,
  SETTINGS_KEY,
  fetchAudiobookOptions,
  saveSettings,
} from './settings-api';

const props = defineProps<{
  settings: AudiobookSettings;
  /** Carte dépliée : les choix sont lus à ce moment-là. */
  open: boolean;
}>();

const { t, locale } = useI18n();
const { mdAndUp } = useDisplay();
const notify = useNotifyStore();
const queryClient = useQueryClient();

const form = reactive({
  tagId: null as number | null,
  client: null as AudiobookClient | null,
  category: '',
  categories: [] as string[],
  languages: [] as AudiobookLanguage[],
  bookorbitLibraryId: null as number | null,
  bookorbitFolderId: null as number | null,
  pathMappings: [] as AudiobookPathMapping[],
});
/** Valeurs du formulaire tirées des réglages enregistrés. */
function formValues(value: AudiobookSettings): typeof form {
  return {
    tagId: value.tagId,
    client: value.client,
    category: value.category,
    categories: value.categories.map(String),
    languages: [...value.languages],
    bookorbitLibraryId: value.bookorbitLibraryId,
    bookorbitFolderId: value.bookorbitFolderId,
    pathMappings: value.pathMappings.map((mapping) => ({ ...mapping })),
  };
}
// Ne reprend que les champs changés côté serveur : « Activé » s'enregistre
// seul et ne doit pas effacer une saisie pas encore enregistrée.
watch(
  () => props.settings,
  (value, previous) => {
    const next = formValues(value);
    const before = previous === undefined ? null : formValues(previous);
    for (const key of Object.keys(next) as (keyof typeof form)[]) {
      if (before === null || JSON.stringify(before[key]) !== JSON.stringify(next[key])) {
        Object.assign(form, { [key]: next[key] });
      }
    }
  },
  { immediate: true },
);

const options = useQuery({
  queryKey: AUDIOBOOK_OPTIONS_KEY,
  queryFn: ({ signal }) => fetchAudiobookOptions(signal),
  enabled: () => props.open,
  staleTime: 30_000,
});
const data = computed(() => options.data.value);

const tagItems = computed(() =>
  (data.value?.tags ?? []).map((tag) => ({
    value: tag.id,
    title: tag.label,
    subtitle: t('admin.audiobooks.tag_indexers', { count: tag.indexers }),
  })),
);
const clientItems = computed(() =>
  (data.value?.clients ?? []).map((client) => ({
    value: client.id,
    title: SERVICE_SETTINGS[client.id].label,
  })),
);
const categorySuggestions = computed(
  () => data.value?.clients.find((client) => client.id === form.client)?.categories ?? [],
);
const languageItems = computed(() =>
  AUDIOBOOK_LANGUAGES.map((code) => ({
    value: code,
    title: languageNameFromCode(code, locale.value) ?? code,
  })),
);
/** Tag choisi sans indexeur actif : rien ne serait cherché. */
const tagEmpty = computed(
  () =>
    form.tagId !== null && data.value?.tags?.find((tag) => tag.id === form.tagId)?.indexers === 0,
);

/** Catégories saisies : entiers positifs seulement, sans doublon. */
const categories = computed(() => [
  ...new Set(
    form.categories
      .map((value) => Number(value.trim()))
      .filter((value) => Number.isInteger(value) && value > 0),
  ),
]);

const state = computed((): { key: string; kind: StatusKind } => {
  if (!props.settings.enabled) return { key: 'admin.services.state.disabled', kind: 'paused' };
  if (!audiobooksReady(props.settings)) {
    return { key: 'admin.audiobooks.state.incomplete', kind: 'missing' };
  }
  return { key: 'admin.audiobooks.state.ready', kind: 'downloaded' };
});

const save = useMutation({
  mutationFn: (audiobooks: Partial<AudiobookSettings>) => saveSettings({ audiobooks }),
  onSuccess: (next: SettingsResponse) => {
    queryClient.setQueryData(SETTINGS_KEY, next);
    notify.success('admin.flash.saved');
  },
  onError: (error) => {
    notifyError(notify, error, t, 'error.generic.message');
  },
});

const toggles = useOptimisticToggle<'enabled'>();
function setEnabled(enabled: boolean): void {
  toggles.run('enabled', enabled, () => save.mutateAsync({ enabled }));
}

function submit(): void {
  save.mutate({
    tagId: form.tagId,
    client: form.client,
    category: form.category.trim(),
    categories: categories.value.length > 0 ? categories.value : [3030],
    languages: [...form.languages],
    bookorbitLibraryId: form.bookorbitLibraryId,
    bookorbitFolderId: form.bookorbitLibraryId === null ? null : form.bookorbitFolderId,
    // Lignes vides ignorées ; le serveur refuse un chemin relatif.
    pathMappings: form.pathMappings
      .map((mapping) => ({ from: mapping.from.trim(), to: mapping.to.trim() }))
      .filter((mapping) => mapping.from !== '' || mapping.to !== ''),
  });
}
</script>

<template>
  <v-expansion-panel
    value="audiobooks"
    data-service-card="audiobooks"
    data-setting="service-audiobooks"
    elevation="0"
  >
    <v-expansion-panel-title>
      <div class="d-flex align-center ga-3 flex-grow-1 min-w-0">
        <v-avatar
          :size="mdAndUp ? 38 : 40"
          color="surface-alt"
          class="audiobooks-panel__logo"
          aria-hidden="true"
        >
          <v-icon :icon="msHeadphones" size="20" />
        </v-avatar>
        <div class="min-w-0 flex-grow-1">
          <div class="audiobooks-panel__name">{{ t('admin.audiobooks.title') }}</div>
          <div class="audiobooks-panel__subtitle text-truncate">
            {{ t('admin.audiobooks.subtitle') }}
          </div>
        </div>
        <StatusDot
          :status="state.kind"
          :label="t(state.key)"
          class="audiobooks-panel__state flex-shrink-0 me-2"
          data-test="audiobooks-state"
        />
      </div>
    </v-expansion-panel-title>

    <v-expansion-panel-text>
      <form class="audiobooks-panel__form" autocomplete="off" @submit.prevent="submit">
        <p class="text-body-medium text-muted mb-3">{{ t('admin.audiobooks.help') }}</p>
        <v-progress-linear v-if="options.isPending.value" indeterminate color="primary" />
        <v-alert
          v-else-if="data && !data.prowlarr"
          type="info"
          variant="tonal"
          density="compact"
          class="mb-3"
          data-test="audiobooks-no-prowlarr"
          >{{ t('admin.audiobooks.no_prowlarr') }}</v-alert
        >
        <v-alert
          v-else-if="data && data.tags === null"
          type="warning"
          variant="tonal"
          density="compact"
          class="mb-3"
          data-test="audiobooks-tags-error"
          >{{ t('admin.audiobooks.tags_error') }}</v-alert
        >
        <v-alert
          v-if="data && data.clients.length === 0"
          type="info"
          variant="tonal"
          density="compact"
          class="mb-3"
          data-test="audiobooks-no-client"
          >{{ t('admin.audiobooks.no_client') }}</v-alert
        >

        <div class="audiobooks-panel__row">
          <v-select
            v-model="form.tagId"
            :items="tagItems"
            :label="t('admin.audiobooks.tag')"
            :hint="t('admin.audiobooks.tag_hint')"
            persistent-hint
            clearable
            :item-props="true"
            data-test="audiobooks-tag"
          />
          <v-select
            v-model="form.client"
            :items="clientItems"
            :label="t('admin.audiobooks.client')"
            :hint="t('admin.audiobooks.client_hint')"
            persistent-hint
            clearable
            data-test="audiobooks-client"
          />
        </div>
        <v-alert
          v-if="tagEmpty"
          type="warning"
          variant="tonal"
          density="compact"
          class="my-2"
          data-test="audiobooks-tag-empty"
          >{{ t('admin.audiobooks.tag_empty') }}</v-alert
        >
        <div class="audiobooks-panel__row">
          <v-combobox
            v-model="form.category"
            :items="categorySuggestions"
            :label="t('admin.audiobooks.category')"
            :hint="t('admin.audiobooks.category_hint')"
            persistent-hint
            data-test="audiobooks-category"
          />
          <v-combobox
            v-model="form.categories"
            :label="t('admin.audiobooks.categories')"
            :hint="t('admin.audiobooks.categories_hint')"
            persistent-hint
            multiple
            chips
            closable-chips
            data-test="audiobooks-categories"
          />
        </div>
        <v-select
          v-model="form.languages"
          :items="languageItems"
          :label="t('admin.audiobooks.languages')"
          :hint="t('admin.audiobooks.languages_hint')"
          persistent-hint
          multiple
          chips
          closable-chips
          data-test="audiobooks-languages"
        />

        <AudiobookImportFields
          v-model:library-id="form.bookorbitLibraryId"
          v-model:folder-id="form.bookorbitFolderId"
          v-model:mappings="form.pathMappings"
          :options="data?.bookorbit"
        />

        <div class="audiobooks-panel__actions">
          <v-btn
            type="submit"
            color="primary"
            variant="flat"
            :loading="save.isPending.value && !toggles.isPending('enabled')"
            data-test="audiobooks-save"
            >{{ t('common.action.save') }}</v-btn
          >
          <v-switch
            :model-value="toggles.value('enabled', settings.enabled)"
            :label="t('admin.services.enabled')"
            hide-details
            data-test="audiobooks-enabled"
            @update:model-value="(value) => setEnabled(value === true)"
          />
        </div>
      </form>
    </v-expansion-panel-text>
  </v-expansion-panel>
</template>

<style scoped>
.audiobooks-panel__logo {
  border-radius: 11px;
  color: rgb(var(--v-theme-muted));
}
/* Interligne explicite : celui du titre d'un volet (1) colle les deux lignes et coupe le bas des lettres. */
.audiobooks-panel__name {
  font-size: 15px;
  font-weight: 700;
  line-height: 1.35;
}
.audiobooks-panel__subtitle {
  margin-top: 2px;
  color: rgb(var(--v-theme-muted));
  font-size: 12px;
  line-height: 1.4;
}
.audiobooks-panel__state {
  font-size: 0.8125rem;
  line-height: 1.4;
}
/* Très petit écran : le point seul, libellé lu (comme `ServiceStatusChip`). */
@media (max-width: 599px) {
  .audiobooks-panel__state :deep(.status-dot__label) {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
}
.audiobooks-panel__form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.audiobooks-panel__form :deep(.v-field--variant-outlined) {
  background: rgb(var(--v-theme-surface-alt));
}
.audiobooks-panel__row {
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px 12px;
}
@media (min-width: 960px) {
  .audiobooks-panel__row {
    grid-template-columns: 1fr 1fr;
  }
}
.audiobooks-panel__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin-top: 8px;
}
</style>
