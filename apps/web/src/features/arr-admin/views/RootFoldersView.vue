<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Dossiers racine (`radarr/root_folders.html.twig`) : chemin (inaccessible
// signalé), espace libre et total, ajout, suppression confirmée. Écart : la
// colonne « Films » de l'original comptait les dossiers non associés sous un
// libellé trompeur ; elle n'est pas reprise. Lidarr (lot 35b) : chaque
// dossier porte un nom et des profils de qualité et de métadonnées par défaut,
// choisis à l'ajout. Chaptarr (lot 36b, `bookFormats`) : un dossier est réservé
// aux livres, aux livres audio ou mixte, avec les profils de chacun de ses
// formats ; une bibliothèque Calibre est signalée (elle se crée dans Chaptarr).
import {
  BOOK_MEDIA_TYPES,
  rootFolderSchema,
  type BookMediaType,
  type RootFolder,
  type RootFolderAddRequest,
} from '@hubarr/shared';
import { useQueries, useQuery } from '@tanstack/vue-query';
import { msAdd, msDelete, msErrorFill } from '../../../components/symbols';
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { z } from 'zod';
import { useFormat } from '../../../app/format';
import ConfirmDialog from '../../../components/ConfirmDialog.vue';
import AdminDialog from '../AdminDialog.vue';
import AdminPage from '../AdminPage.vue';
import { useAdminPage, useConfirmAction } from '../admin-api';
import { musicApi, musicKeys } from '../../music/music-api';
import { booksApi, booksKeys } from '../../books/books-api';

const { t } = useI18n();
const format = useFormat();
const { ctx, query, feedback, error, title, run } = useAdminPage(
  'root_folders',
  '/dossiers-racine',
  z.array(rootFolderSchema),
);
const confirm = useConfirmAction();

const open = ref(false);
const path = ref('');
const saving = ref(false);
const formError = ref<string | null>(null);

// Lidarr : nom et profils par défaut (options de l'ajout d'un artiste).
const withDefaults = computed(() => ctx.has('rootFolderDefaults'));
const name = ref('');
const qualityProfileId = ref<number | null>(null);
const metadataProfileId = ref<number | null>(null);
const options = useQuery({
  queryKey: computed(() => musicKeys.options(ctx.slug.value)),
  queryFn: ({ signal }) => musicApi.options(ctx.slug.value, signal),
  enabled: computed(() => withDefaults.value && open.value),
  staleTime: 60_000,
  retry: false,
});
const qualityItems = computed(() =>
  (options.data.value?.qualityProfiles ?? []).map((item) => ({ value: item.id, title: item.name })),
);
const metadataItems = computed(() =>
  (options.data.value?.metadataProfiles ?? []).map((item) => ({
    value: item.id,
    title: item.name,
  })),
);

/** Profils proposés d'office : le profil de qualité par défaut, le premier profil de métadonnées. */
function applyDefaults(): void {
  const data = options.data.value;
  if (data === undefined) return;
  qualityProfileId.value ??= data.defaultQualityProfileId ?? data.qualityProfiles[0]?.id ?? null;
  metadataProfileId.value ??= data.metadataProfiles[0]?.id ?? null;
}
watch(() => options.data.value, applyDefaults);

// Chaptarr : type du dossier et profils de chaque format (options de l'ajout d'un livre).
const withFormats = computed(() => ctx.has('bookFormats'));
type FolderType = NonNullable<RootFolder['folderType']>;
const FOLDER_TYPES: readonly FolderType[] = ['ebook', 'audiobook', 'mixed'];
const folderType = ref<FolderType>('ebook');
const folderFormats = computed((): BookMediaType[] =>
  folderType.value === 'mixed' ? [...BOOK_MEDIA_TYPES] : [folderType.value],
);
const bookProfiles = reactive<
  Record<BookMediaType, { quality: number | null; metadata: number | null }>
>({
  ebook: { quality: null, metadata: null },
  audiobook: { quality: null, metadata: null },
});
const bookOptions = useQueries({
  queries: computed(() =>
    BOOK_MEDIA_TYPES.map((mediaType) => ({
      queryKey: booksKeys.options(mediaType),
      queryFn: ({ signal }: { signal: AbortSignal }) => booksApi.options(mediaType, signal),
      enabled: withFormats.value && open.value,
      staleTime: 60_000,
      retry: false,
    })),
  ),
});
const bookItems = computed(
  () =>
    Object.fromEntries(
      BOOK_MEDIA_TYPES.map((mediaType, index) => {
        const data = bookOptions.value[index]?.data;
        const items = (list: { id: number; name: string }[] | undefined) =>
          (list ?? []).map((item) => ({ value: item.id, title: item.name }));
        return [
          mediaType,
          { quality: items(data?.qualityProfiles), metadata: items(data?.metadataProfiles) },
        ];
      }),
    ) as Record<BookMediaType, { quality: SelectItem[]; metadata: SelectItem[] }>,
);
interface SelectItem {
  value: number;
  title: string;
}
const bookOptionsLoading = computed(() => bookOptions.value.some((item) => item.isFetching));
/** Premier profil de chaque liste, proposé d'office. */
function applyBookDefaults(): void {
  for (const mediaType of BOOK_MEDIA_TYPES) {
    const profiles = bookProfiles[mediaType];
    profiles.quality ??= bookItems.value[mediaType].quality[0]?.value ?? null;
    profiles.metadata ??= bookItems.value[mediaType].metadata[0]?.value ?? null;
  }
}
watch(bookItems, applyBookDefaults);
function folderTypeLabel(type: FolderType): string {
  return t(ctx.key(`folder_type_${type}`));
}

function openAdd(): void {
  path.value = '';
  name.value = '';
  qualityProfileId.value = null;
  metadataProfileId.value = null;
  applyDefaults();
  folderType.value = 'ebook';
  for (const mediaType of BOOK_MEDIA_TYPES) {
    Object.assign(bookProfiles[mediaType], { quality: null, metadata: null });
  }
  applyBookDefaults();
  formError.value = null;
  open.value = true;
}
function bookRequestBody(): RootFolderAddRequest | null {
  const body: RootFolderAddRequest = {
    path: path.value.trim(),
    folderType: folderType.value,
    ...(name.value.trim() === '' ? {} : { name: name.value.trim() }),
  };
  for (const mediaType of folderFormats.value) {
    const { quality, metadata } = bookProfiles[mediaType];
    if (quality === null || metadata === null) return null;
    body[`${mediaType}QualityProfileId`] = quality;
    body[`${mediaType}MetadataProfileId`] = metadata;
  }
  return body;
}
function requestBody(): RootFolderAddRequest | null {
  if (withFormats.value) return bookRequestBody();
  const body: RootFolderAddRequest = { path: path.value.trim() };
  if (!withDefaults.value) return body;
  if (qualityProfileId.value === null || metadataProfileId.value === null) return null;
  return {
    ...body,
    ...(name.value.trim() === '' ? {} : { name: name.value.trim() }),
    defaultQualityProfileId: qualityProfileId.value,
    defaultMetadataProfileId: metadataProfileId.value,
  };
}
async function add(): Promise<void> {
  if (path.value.trim() === '') {
    formError.value = t(ctx.key('error_path_required'));
    return;
  }
  const body = requestBody();
  if (body === null) {
    formError.value = t(ctx.key('error_profiles_required'));
    return;
  }
  saving.value = true;
  formError.value = null;
  try {
    await ctx.post('/dossiers-racine/ajouter', body, rootFolderSchema);
    open.value = false;
    await query.refetch();
  } catch (failure) {
    formError.value = ctx.errorMessage(failure, ctx.kindKey('error_add'));
  } finally {
    saving.value = false;
  }
}

function askDelete(folder: RootFolder): void {
  confirm.ask(t(ctx.key('confirm_delete_tpl'), { path: folder.path }), () =>
    run(() => ctx.post(`/dossiers-racine/${folder.id}/supprimer`), ctx.key('error_delete')),
  );
}
</script>

<template>
  <AdminPage
    v-model:feedback="feedback"
    :kind="ctx.kind.value"
    :slug="ctx.slug.value"
    :title="title"
    :count="query.data.value?.length ?? null"
    :loading="query.isPending.value"
    :error="error"
  >
    <template #actions>
      <v-btn
        color="service"
        size="small"
        :prepend-icon="msAdd"
        data-test="root-folder-add"
        @click="openAdd"
        >{{ t(ctx.key('add')) }}</v-btn
      >
    </template>
    <v-card variant="flat" border>
      <v-table density="compact">
        <thead>
          <tr>
            <th v-if="withDefaults || withFormats">{{ t(ctx.key('col_name')) }}</th>
            <th v-if="withFormats">{{ t(ctx.key('col_type')) }}</th>
            <th>{{ t(ctx.key('col_path')) }}</th>
            <th>{{ t(ctx.key('col_free')) }}</th>
            <th>{{ t(ctx.key('col_total')) }}</th>
            <th class="text-end">{{ t(ctx.key('col_actions')) }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="folder in query.data.value" :key="folder.id" data-test="root-folder-row">
            <td v-if="withDefaults || withFormats">{{ folder.name ?? '—' }}</td>
            <td v-if="withFormats" class="text-no-wrap">
              <v-chip v-if="folder.folderType" size="x-small" label variant="tonal">{{
                folderTypeLabel(folder.folderType)
              }}</v-chip>
              <v-chip
                v-if="folder.calibre"
                size="x-small"
                label
                variant="tonal"
                color="info"
                class="ms-1"
                data-test="root-folder-calibre"
                >{{ t(ctx.key('calibre')) }}</v-chip
              >
            </td>
            <td class="font-monospace text-body-small">
              <v-icon
                v-if="!folder.accessible"
                :icon="msErrorFill"
                color="error"
                size="small"
                class="me-1"
              />{{ folder.path }}
            </td>
            <td class="text-muted">
              {{ folder.freeSpace === null ? '—' : format.bytes(folder.freeSpace) }}
            </td>
            <td class="text-muted">
              {{ folder.totalSpace === null ? '—' : format.bytes(folder.totalSpace) }}
            </td>
            <td class="text-end">
              <v-btn
                :icon="msDelete"
                variant="text"
                color="error"
                size="small"
                :aria-label="t(ctx.key('delete'))"
                :title="t(ctx.key('delete'))"
                data-test="root-folder-delete"
                @click="askDelete(folder)"
              />
            </td>
          </tr>
          <tr v-if="(query.data.value ?? []).length === 0">
            <td
              :colspan="withFormats ? 6 : withDefaults ? 5 : 4"
              class="text-center text-muted py-6"
            >
              {{ t(ctx.key('empty')) }}
            </td>
          </tr>
        </tbody>
      </v-table>
    </v-card>
    <AdminDialog
      v-model="open"
      :title="t(ctx.key('modal_title'))"
      :error="formError"
      :saving="saving"
      :save-label="t(ctx.key('add_btn'))"
      :max-width="520"
      @save="add"
    >
      <v-text-field
        v-model="path"
        :label="t(ctx.key('path_label'))"
        :placeholder="t(ctx.key('path_placeholder'))"
        :hint="t(ctx.kindKey('path_hint'))"
        persistent-hint
        variant="outlined"
        density="compact"
        autofocus
        data-test="root-folder-path"
      />
      <template v-if="withFormats">
        <v-text-field
          v-model="name"
          :label="t(ctx.key('name_label'))"
          :hint="t(ctx.key('name_hint'))"
          persistent-hint
          variant="outlined"
          density="compact"
          class="mt-3"
          data-test="root-folder-name"
        />
        <v-select
          v-model="folderType"
          :items="FOLDER_TYPES.map((type) => ({ value: type, title: folderTypeLabel(type) }))"
          :label="t(ctx.key('folder_type_label'))"
          :hint="t(ctx.key('folder_type_hint'))"
          persistent-hint
          variant="outlined"
          density="compact"
          class="mt-3 mb-2"
          data-test="root-folder-type"
        />
        <div v-for="mediaType in folderFormats" :key="mediaType" class="mt-2">
          <div class="text-label-large mb-2">{{ t(`books.media.${mediaType}`) }}</div>
          <v-select
            v-model="bookProfiles[mediaType].quality"
            :items="bookItems[mediaType].quality"
            :label="t(ctx.key('book_quality_profile_label'))"
            :loading="bookOptionsLoading"
            variant="outlined"
            density="compact"
            :data-test="`root-folder-quality-${mediaType}`"
          />
          <v-select
            v-model="bookProfiles[mediaType].metadata"
            :items="bookItems[mediaType].metadata"
            :label="t(ctx.key('book_metadata_profile_label'))"
            :loading="bookOptionsLoading"
            variant="outlined"
            density="compact"
            :data-test="`root-folder-metadata-${mediaType}`"
          />
        </div>
      </template>
      <template v-if="withDefaults">
        <v-text-field
          v-model="name"
          :label="t(ctx.key('name_label'))"
          :hint="t(ctx.key('name_hint'))"
          persistent-hint
          variant="outlined"
          density="compact"
          class="mt-3"
          data-test="root-folder-name"
        />
        <v-select
          v-model="qualityProfileId"
          :items="qualityItems"
          :label="t(ctx.key('quality_profile_label'))"
          :loading="options.isFetching.value"
          variant="outlined"
          density="compact"
          class="mt-3"
          data-test="root-folder-quality"
        />
        <v-select
          v-model="metadataProfileId"
          :items="metadataItems"
          :label="t(ctx.key('metadata_profile_label'))"
          :loading="options.isFetching.value"
          variant="outlined"
          density="compact"
          data-test="root-folder-metadata"
        />
      </template>
    </AdminDialog>
    <ConfirmDialog
      v-model="confirm.open.value"
      :message="confirm.message.value"
      danger
      @confirm="confirm.confirm"
    />
  </AdminPage>
</template>
