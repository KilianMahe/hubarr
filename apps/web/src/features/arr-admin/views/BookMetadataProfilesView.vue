<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Profils de métadonnées de Chaptarr (lot 36b) : critères d'acceptation d'un
// livre (type du profil, popularité et nombre de pages minimum, langues,
// termes ignorés, éditions sans date, ISBN ou ASIN, omnibus, parties et
// coffrets, séries secondaires). Liste avec résumé, ajout (depuis le modèle de
// l'instance), modification, suppression confirmée. Le type d'un profil
// existant ne change pas : Chaptarr le lie à ses dossiers racine.
import StatusChip from '../../../components/ds/StatusChip.vue';
import {
  BOOK_PROFILE_TYPES,
  bookMetadataProfileSchema,
  bookMetadataProfilesPageSchema,
  type BookMetadataProfile,
  type BookProfileType,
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
  'book_metadata_profiles',
  '/profils-metadonnees',
  bookMetadataProfilesPageSchema,
);
const confirm = useConfirmAction();

/** Critères booléens, dans l'ordre du formulaire. */
const SKIPS = [
  'skipMissingDate',
  'skipMissingIsbn',
  'skipMissingAsin',
  'skipMissingIdentifierOmnibus',
  'skipOmnibus',
  'skipPartsAndSets',
  'skipSeriesSecondary',
] as const;

const profiles = computed(() =>
  (query.data.value?.profiles ?? []).filter(
    (profile): profile is BookMetadataProfile & { id: number } => typeof profile.id === 'number',
  ),
);
const template = computed(() => query.data.value?.template ?? null);

/** Type d'un profil (numéro de Chaptarr : 0 général, 1 livre audio, 2 livre). */
function typeOf(profile: BookMetadataProfile): BookProfileType {
  return BOOK_PROFILE_TYPES[profile.profileType ?? 0] ?? 'general';
}
const typeItems = computed(() =>
  BOOK_PROFILE_TYPES.map((type, index) => ({
    value: index,
    title: t(ctx.key(`type_${type}`)),
  })),
);

/** Minimums d'un profil (popularité, pages), `—` s'il n'y en a pas. */
function minimums(profile: BookMetadataProfile): string {
  const parts = [
    (profile.minPopularity ?? 0) > 0
      ? t(ctx.key('min_popularity_tpl'), { value: profile.minPopularity })
      : null,
    (profile.minPages ?? 0) > 0 ? t(ctx.key('min_pages_tpl'), { count: profile.minPages }) : null,
  ].filter((part): part is string => part !== null);
  return parts.length > 0 ? parts.join(' · ') : '—';
}
function languages(profile: BookMetadataProfile): string {
  const value = (profile.allowedLanguages ?? '').trim();
  return value === '' ? t(ctx.key('languages_all')) : value;
}

// ── Formulaire ──────────────────────────────────────────────────────────────

const open = ref(false);
const saving = ref(false);
const formError = ref<string | null>(null);
const editingId = ref<number | null>(null);
const form = ref<BookMetadataProfile>({});

/** Copie profonde d'un profil (données JSON de l'API, réactives : pas de `structuredClone`). */
function copy(profile: BookMetadataProfile): BookMetadataProfile {
  return bookMetadataProfileSchema.parse(JSON.parse(JSON.stringify(profile)));
}

function openAdd(): void {
  if (template.value === null) return;
  editingId.value = null;
  form.value = { ...copy(template.value), name: '' };
  delete form.value.id;
  formError.value = null;
  open.value = true;
}

function openEdit(profile: BookMetadataProfile & { id: number }): void {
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

/** Nombre saisi (champ vidé → 0). */
function numberOf(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

async function save(): Promise<void> {
  const name = (form.value.name ?? '').trim();
  if (name === '') {
    formError.value = t(ctx.key('error_name_required'));
    return;
  }
  saving.value = true;
  formError.value = null;
  const body: BookMetadataProfile = {
    ...form.value,
    name,
    minPopularity: numberOf(form.value.minPopularity),
    minPages: Math.trunc(numberOf(form.value.minPages)),
    allowedLanguages: (form.value.allowedLanguages ?? '').trim(),
  };
  try {
    await (editingId.value === null
      ? ctx.post('/profils-metadonnees/ajouter', body, bookMetadataProfileSchema)
      : ctx.post(
          `/profils-metadonnees/${editingId.value}/modifier`,
          body,
          bookMetadataProfileSchema,
        ));
    open.value = false;
    await query.refetch();
  } catch (failure) {
    formError.value = ctx.errorMessage(failure, ctx.key('error_save'));
  } finally {
    saving.value = false;
  }
}

function askDelete(profile: BookMetadataProfile & { id: number }): void {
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
            <th>{{ t(ctx.key('col_type')) }}</th>
            <th>{{ t(ctx.key('col_minimums')) }}</th>
            <th>{{ t(ctx.key('col_languages')) }}</th>
            <th class="text-end">{{ t(ctx.key('col_actions')) }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="profile in profiles" :key="profile.id" data-test="metadata-profile-row">
            <td class="font-weight-medium">{{ profile.name }}</td>
            <td>
              <StatusChip :label="t(ctx.key(`type_${typeOf(profile)}`))" />
            </td>
            <td class="text-muted text-body-small">{{ minimums(profile) }}</td>
            <td class="text-muted text-body-small">{{ languages(profile) }}</td>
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
            <td colspan="5" class="text-center text-muted py-6">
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
      <v-select
        v-model="form.profileType"
        :items="typeItems"
        :label="t(ctx.key('type_label'))"
        :hint="editingId === null ? t(ctx.key('type_hint')) : t(ctx.key('type_locked'))"
        persistent-hint
        :disabled="editingId !== null"
        variant="outlined"
        density="compact"
        class="mt-3"
        data-test="metadata-profile-type"
      />
      <v-row density="compact" class="mt-3">
        <v-col cols="12" sm="6">
          <v-text-field
            v-model.number="form.minPopularity"
            type="number"
            min="0"
            step="0.1"
            :label="t(ctx.key('min_popularity'))"
            variant="outlined"
            density="compact"
            data-test="metadata-profile-popularity"
          />
        </v-col>
        <v-col cols="12" sm="6">
          <v-text-field
            v-model.number="form.minPages"
            type="number"
            min="0"
            :label="t(ctx.key('min_pages'))"
            variant="outlined"
            density="compact"
            data-test="metadata-profile-pages"
          />
        </v-col>
      </v-row>
      <v-text-field
        v-model="form.allowedLanguages"
        :label="t(ctx.key('languages_label'))"
        :hint="t(ctx.key('languages_hint'))"
        persistent-hint
        variant="outlined"
        density="compact"
        data-test="metadata-profile-languages"
      />
      <v-combobox
        :model-value="form.ignored ?? []"
        :label="t(ctx.key('ignored_label'))"
        :hint="t(ctx.key('ignored_hint'))"
        persistent-hint
        multiple
        chips
        closable-chips
        variant="outlined"
        density="compact"
        class="mt-3"
        data-test="metadata-profile-ignored"
        @update:model-value="(value: string[]) => (form.ignored = value)"
      />
      <fieldset class="metadata-group mt-3" data-test="metadata-profile-skips">
        <legend class="text-label-large mb-1">{{ t(ctx.key('skips')) }}</legend>
        <v-checkbox
          v-for="skip in SKIPS"
          :key="skip"
          v-model="form[skip]"
          :label="t(ctx.key(`skip.${skip}`))"
          density="compact"
          hide-details
          :data-test="`metadata-profile-${skip}`"
        />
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
</style>
