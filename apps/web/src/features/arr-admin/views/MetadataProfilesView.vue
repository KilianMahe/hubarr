<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Profils de métadonnées de Lidarr (lot 35b) : types d'album principaux et
// secondaires, statuts de sortie retenus. Liste avec résumé des choix, ajout
// (depuis le modèle de l'instance), modification, suppression confirmée. Les
// noms des types viennent de Lidarr (MusicBrainz), affichés tels quels.
import {
  metadataProfileSchema,
  metadataProfilesPageSchema,
  type MetadataProfile,
  type MetadataProfileChoice,
} from '@hubarr/shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import ConfirmDialog from '../../../components/ConfirmDialog.vue';
import { msAdd, msDelete, msEdit } from '../../../components/symbols';
import AdminDialog from '../AdminDialog.vue';
import AdminPage from '../AdminPage.vue';
import { useAdminPage, useConfirmAction } from '../admin-api';

const { t } = useI18n();
const { ctx, query, feedback, error, title, run } = useAdminPage(
  'metadata_profiles',
  '/profils-metadonnees',
  metadataProfilesPageSchema,
);
const confirm = useConfirmAction();

const GROUPS = [
  { field: 'primaryAlbumTypes', labelKey: 'primary', column: 'col_primary' },
  { field: 'secondaryAlbumTypes', labelKey: 'secondary', column: 'col_secondary' },
  { field: 'releaseStatuses', labelKey: 'statuses', column: 'col_statuses' },
] as const;
type GroupField = (typeof GROUPS)[number]['field'];

const profiles = computed(() =>
  (query.data.value?.profiles ?? []).filter(
    (profile): profile is MetadataProfile & { id: number } => typeof profile.id === 'number',
  ),
);
const template = computed(() => query.data.value?.template ?? null);

/** Nom affiché d'un choix (type d'album ou statut de sortie). */
function choiceName(choice: MetadataProfileChoice): string {
  return choice.albumType?.name ?? choice.releaseStatus?.name ?? '—';
}

/** Choix retenus d'un groupe, séparés par des virgules. */
function allowedSummary(profile: MetadataProfile, field: GroupField): string {
  const names = (profile[field] ?? []).filter((choice) => choice.allowed).map(choiceName);
  return names.length > 0 ? names.join(', ') : t(ctx.key('none'));
}

// ── Formulaire ──────────────────────────────────────────────────────────────

const open = ref(false);
const saving = ref(false);
const formError = ref<string | null>(null);
const editingId = ref<number | null>(null);
const form = ref<MetadataProfile>({});

/** Copie profonde d'un profil (données JSON de l'API, réactives : pas de `structuredClone`). */
function copy(profile: MetadataProfile): MetadataProfile {
  return metadataProfileSchema.parse(JSON.parse(JSON.stringify(profile)));
}

function openAdd(): void {
  if (template.value === null) return;
  editingId.value = null;
  form.value = { ...copy(template.value), name: '' };
  delete form.value.id;
  formError.value = null;
  open.value = true;
}

function openEdit(profile: MetadataProfile & { id: number }): void {
  editingId.value = profile.id;
  form.value = copy(profile);
  formError.value = null;
  open.value = true;
}

const dialogTitle = computed(() =>
  editingId.value === null
    ? t(ctx.key('modal_add'))
    : t(ctx.key('modal_edit'), { name: form.value.name ?? '' }),
);

function setAllowed(field: GroupField, index: number, allowed: boolean | null): void {
  const choice = form.value[field]?.[index];
  if (choice) choice.allowed = allowed === true;
}

async function save(): Promise<void> {
  const name = (form.value.name ?? '').trim();
  if (name === '') {
    formError.value = t(ctx.key('error_name_required'));
    return;
  }
  saving.value = true;
  formError.value = null;
  const body = { ...form.value, name };
  try {
    await (editingId.value === null
      ? ctx.post('/profils-metadonnees/ajouter', body, metadataProfileSchema)
      : ctx.post(`/profils-metadonnees/${editingId.value}/modifier`, body, metadataProfileSchema));
    open.value = false;
    await query.refetch();
  } catch (failure) {
    formError.value = ctx.errorMessage(failure, ctx.key('error_save'));
  } finally {
    saving.value = false;
  }
}

function askDelete(profile: MetadataProfile & { id: number }): void {
  confirm.ask(t(ctx.key('confirm_delete_tpl'), { name: profile.name ?? '' }), () =>
    run(() => ctx.post(`/profils-metadonnees/${profile.id}/supprimer`), ctx.key('error_delete')),
  );
}
</script>

<template>
  <AdminPage
    v-model:feedback="feedback"
    :kind="ctx.kind.value"
    :slug="ctx.slug.value"
    :title="title"
    :count="query.data.value ? profiles.length : null"
    :loading="query.isPending.value"
    :error="error"
  >
    <template #actions>
      <v-btn
        color="service"
        :prepend-icon="msAdd"
        :disabled="template === null"
        data-test="metadata-profile-add"
        @click="openAdd"
        >{{ t(ctx.key('add')) }}</v-btn
      >
    </template>
    <v-alert
      v-if="query.data.value && template === null"
      type="info"
      variant="tonal"
      density="compact"
      class="mb-3"
      >{{ t(ctx.key('no_template')) }}</v-alert
    >
    <v-card variant="outlined" class="hb-table-card hb-table-card--stack">
      <v-table density="compact">
        <thead>
          <tr>
            <th>{{ t(ctx.key('col_name')) }}</th>
            <th v-for="group in GROUPS" :key="group.field">{{ t(ctx.key(group.column)) }}</th>
            <th class="text-end">{{ t(ctx.key('col_actions')) }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="profile in profiles" :key="profile.id" data-test="metadata-profile-row">
            <td class="font-weight-medium">{{ profile.name }}</td>
            <td v-for="group in GROUPS" :key="group.field" class="text-muted text-body-small">
              {{ allowedSummary(profile, group.field) }}
            </td>
            <td class="text-end text-no-wrap hb-cell-actions">
              <v-btn
                :icon="msEdit"
                variant="text"
                size="small"
                :aria-label="t(ctx.key('edit'))"
                :title="t(ctx.key('edit'))"
                data-test="metadata-profile-edit"
                @click="openEdit(profile)"
              />
              <v-btn
                :icon="msDelete"
                variant="text"
                color="error"
                size="small"
                :aria-label="t(ctx.key('delete'))"
                :title="t(ctx.key('delete'))"
                data-test="metadata-profile-delete"
                @click="askDelete(profile)"
              />
            </td>
          </tr>
          <tr v-if="profiles.length === 0">
            <td :colspan="GROUPS.length + 2" class="text-center text-muted py-6">
              {{ t(ctx.key('empty')) }}
            </td>
          </tr>
        </tbody>
      </v-table>
    </v-card>
    <AdminDialog
      v-model="open"
      :title="dialogTitle"
      :error="formError"
      :saving="saving"
      :save-label="t(ctx.key('save'))"
      :max-width="640"
      @save="save"
    >
      <v-text-field
        v-model="form.name"
        :label="t(ctx.key('name_label'))"
        variant="outlined"
        density="compact"
        autofocus
        data-test="metadata-profile-name"
      />
      <fieldset
        v-for="group in GROUPS"
        :key="group.field"
        class="metadata-group mt-3"
        :data-test="`metadata-profile-${group.field}`"
      >
        <legend class="text-label-large mb-1">{{ t(ctx.key(group.labelKey)) }}</legend>
        <div class="metadata-group__choices">
          <v-checkbox
            v-for="(choice, index) in form[group.field] ?? []"
            :key="choiceName(choice)"
            :model-value="choice.allowed"
            :label="choiceName(choice)"
            density="compact"
            hide-details
            @update:model-value="(value: boolean | null) => setAllowed(group.field, index, value)"
          />
        </div>
      </fieldset>
    </AdminDialog>
    <ConfirmDialog
      v-model="confirm.open.value"
      :message="confirm.message.value"
      danger
      @confirm="confirm.confirm"
    />
  </AdminPage>
</template>

<style scoped>
.metadata-group {
  border: 0;
  padding: 0;
  margin-inline: 0;
}
.metadata-group__choices {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
}
</style>
