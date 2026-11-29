<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Profils de release (Radarr et Sonarr, absents de l'original) : termes requis
// ou ignorés dans le titre des releases, indexeur et étiquettes concernés.
// Liste par nom, ajout, modification, suppression confirmée. Les termes se
// saisissent comme des étiquettes (Entrée pour ajouter), les étiquettes et
// l'indexeur se choisissent par leur nom.
import {
  releaseProfileSchema,
  releaseProfilesPageSchema,
  type ReleaseProfile,
} from '@hubarr/shared';
import { msAdd, msDelete, msEdit } from '../../../components/symbols';
import { computed, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import ConfirmDialog from '../../../components/ConfirmDialog.vue';
import AdminDialog from '../AdminDialog.vue';
import AdminPage from '../AdminPage.vue';
import { useAdminPage, useConfirmAction, useInstanceTags } from '../admin-api';

const { t } = useI18n();
const { ctx, query, feedback, error, title, run } = useAdminPage(
  'release_profiles',
  '/profils-release',
  releaseProfilesPageSchema,
);
const tags = useInstanceTags(ctx);
const confirm = useConfirmAction();

const profiles = computed(() => query.data.value?.profiles ?? []);
const indexers = computed(() => [
  { value: 0, title: t(ctx.key('any_indexer')) },
  ...(query.data.value?.indexers ?? []).map((indexer) => ({
    value: indexer.id,
    title: indexer.name,
  })),
]);
const indexerName = (id: number | undefined) =>
  !id
    ? t(ctx.key('any_indexer'))
    : (query.data.value?.indexers.find((indexer) => indexer.id === id)?.name ?? `#${id}`);
/** Nom affiché ; un nom vide ou absent devient « Sans nom ». */
const nameOf = (profile: ReleaseProfile) =>
  profile.name?.trim() ? profile.name : t(ctx.key('unnamed'));

interface ReleaseForm {
  name: string;
  enabled: boolean;
  required: string[];
  ignored: string[];
  indexerId: number;
  tags: number[];
}

const open = ref(false);
const saving = ref(false);
const formError = ref<string | null>(null);
const editing = ref<ReleaseProfile | null>(null);
const form = reactive<ReleaseForm>({
  name: '',
  enabled: true,
  required: [],
  ignored: [],
  indexerId: 0,
  tags: [],
});

function edit(profile: ReleaseProfile | null): void {
  editing.value = profile;
  formError.value = null;
  Object.assign(form, {
    name: profile?.name ?? '',
    enabled: profile?.enabled ?? true,
    required: [...(profile?.required ?? [])],
    ignored: [...(profile?.ignored ?? [])],
    indexerId: profile?.indexerId ?? 0,
    tags: [...(profile?.tags ?? [])],
  });
  open.value = true;
}

/** Termes saisis : espaces retirés, vides et doublons écartés. */
const terms = (values: readonly string[]) => [
  ...new Set(values.map((value) => value.trim()).filter((value) => value !== '')),
];

async function save(): Promise<void> {
  const required = terms(form.required);
  const ignored = terms(form.ignored);
  if (required.length === 0 && ignored.length === 0) {
    formError.value = t(ctx.key('error_terms'));
    return;
  }
  saving.value = true;
  formError.value = null;
  const payload = { ...(editing.value ?? {}), ...form, required, ignored };
  try {
    const id = editing.value?.id;
    if (id === undefined) await ctx.post('/profils-release/ajouter', payload, releaseProfileSchema);
    else await ctx.post(`/profils-release/${id}/modifier`, payload, releaseProfileSchema);
    open.value = false;
    await query.refetch();
  } catch (failure) {
    formError.value = ctx.errorMessage(failure, ctx.key('error_save'));
  } finally {
    saving.value = false;
  }
}

function askDelete(profile: ReleaseProfile): void {
  if (profile.id === undefined) return;
  const id = profile.id;
  confirm.ask(t(ctx.key('confirm_delete_tpl'), { name: nameOf(profile) }), () =>
    run(() => ctx.post(`/profils-release/${id}/supprimer`), ctx.key('error_delete')),
  );
}
</script>

<template>
  <AdminPage
    v-model:feedback="feedback"
    :kind="ctx.kind.value"
    :slug="ctx.slug.value"
    :title="title"
    :count="query.data.value?.profiles.length ?? null"
    :loading="query.isPending.value"
    :error="error"
  >
    <template #actions>
      <v-btn
        color="service"
        :prepend-icon="msAdd"
        size="small"
        data-test="release-add"
        @click="edit(null)"
        >{{ t(ctx.key('add')) }}</v-btn
      >
    </template>
    <p class="text-body-2 text-muted mb-3">{{ t(ctx.key('intro')) }}</p>
    <v-card variant="flat" border>
      <v-table density="compact">
        <thead>
          <tr>
            <th>{{ t(ctx.key('col_name')) }}</th>
            <th>{{ t(ctx.key('col_required')) }}</th>
            <th>{{ t(ctx.key('col_ignored')) }}</th>
            <th>{{ t(ctx.key('col_indexer')) }}</th>
            <th>{{ t(ctx.key('col_tags')) }}</th>
            <th class="text-end">{{ t(ctx.key('col_actions')) }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="profile in profiles" :key="profile.id" data-test="release-row">
            <td class="font-weight-medium">
              {{ nameOf(profile) }}
              <v-chip
                v-if="profile.enabled === false"
                size="x-small"
                variant="tonal"
                class="ms-1"
                data-test="release-disabled"
                >{{ t(ctx.key('disabled')) }}</v-chip
              >
            </td>
            <td>
              <v-chip
                v-for="term in profile.required"
                :key="term"
                size="x-small"
                color="success"
                variant="tonal"
                class="me-1 mb-1"
                >{{ term }}</v-chip
              >
            </td>
            <td>
              <v-chip
                v-for="term in profile.ignored"
                :key="term"
                size="x-small"
                color="error"
                variant="tonal"
                class="me-1 mb-1"
                >{{ term }}</v-chip
              >
            </td>
            <td>{{ indexerName(profile.indexerId) }}</td>
            <td>
              <template v-if="(profile.tags ?? []).length > 0">
                <v-chip v-for="tag in profile.tags" :key="tag" size="x-small" class="me-1 mb-1">{{
                  tags.labelOf(tag)
                }}</v-chip>
              </template>
              <span v-else class="text-muted">{{ t(ctx.key('all_tags')) }}</span>
            </td>
            <td class="text-end text-no-wrap">
              <v-btn
                :icon="msEdit"
                variant="text"
                size="small"
                :aria-label="t(ctx.key('edit'))"
                :title="t(ctx.key('edit'))"
                data-test="release-edit"
                @click="edit(profile)"
              />
              <v-btn
                :icon="msDelete"
                variant="text"
                color="error"
                size="small"
                :aria-label="t(ctx.key('delete'))"
                :title="t(ctx.key('delete'))"
                data-test="release-delete"
                @click="askDelete(profile)"
              />
            </td>
          </tr>
          <tr v-if="profiles.length === 0">
            <td colspan="6" class="text-center text-muted py-6">{{ t(ctx.key('empty')) }}</td>
          </tr>
        </tbody>
      </v-table>
    </v-card>

    <AdminDialog
      v-model="open"
      :title="
        editing ? t(ctx.key('modal_edit_tpl'), { name: nameOf(editing) }) : t(ctx.key('modal_new'))
      "
      :error="formError"
      :saving="saving"
      :save-label="t(ctx.key(editing ? 'save' : 'create'))"
      @save="save"
    >
      <v-text-field
        v-model="form.name"
        :label="t(ctx.key('name'))"
        variant="outlined"
        density="compact"
        data-test="release-name"
      />
      <v-switch
        v-model="form.enabled"
        :label="t(ctx.key('enabled'))"
        color="service"
        density="compact"
        hide-details
        class="mb-2"
      />
      <v-combobox
        v-model="form.required"
        :label="t(ctx.key('required'))"
        :hint="t(ctx.key('required_hint'))"
        persistent-hint
        multiple
        chips
        closable-chips
        variant="outlined"
        density="compact"
        class="mb-3"
        data-test="release-required"
      />
      <v-combobox
        v-model="form.ignored"
        :label="t(ctx.key('ignored'))"
        :hint="t(ctx.key('ignored_hint'))"
        persistent-hint
        multiple
        chips
        closable-chips
        variant="outlined"
        density="compact"
        class="mb-3"
        data-test="release-ignored"
      />
      <v-select
        v-model="form.indexerId"
        :items="indexers"
        :label="t(ctx.key('indexer'))"
        :hint="t(ctx.key('indexer_hint'))"
        persistent-hint
        variant="outlined"
        density="compact"
        class="mb-3"
        data-test="release-indexer"
      />
      <v-select
        v-model="form.tags"
        :items="tags.items.value"
        :label="t('media.arr_admin.tags.page_title')"
        :hint="t(ctx.key('tags_hint'))"
        persistent-hint
        multiple
        chips
        closable-chips
        variant="outlined"
        density="compact"
        data-test="release-tags"
      />
    </AdminDialog>
    <ConfirmDialog
      v-model="confirm.open.value"
      :message="confirm.message.value"
      danger
      @confirm="confirm.confirm"
    />
  </AdminPage>
</template>
