<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Ajout d'un livre à Chaptarr (lot 36), en deux étapes :
// 1. type de média (livre ou livre audio) et recherche différée (400 ms,
//    2 caractères) dans le serveur de métadonnées de Chaptarr ; un exemplaire
//    déjà présent ouvre sa fiche ;
// 2. formulaire : dossier racine, profils de qualité et de métadonnées du type
//    choisi, suivi et recherche immédiate. « Retour » revient aux résultats.
// Issues propres à Chaptarr : ajout en attente des métadonnées (pas un échec,
// Chaptarr le termine plus tard), plusieurs exemplaires possibles (choix
// parmi les candidats, qui ouvrent leur fiche), refus déclaré du serveur de
// métadonnées (motif affiché, pas de nouvel essai) ; serveur de métadonnées
// momentanément indisponible (`METADATA_UNAVAILABLE`).
import {
  BOOK_MEDIA_TYPES,
  type BookAddRequest,
  type BookCandidate,
  type BookLookupItem,
  type BookMediaType,
} from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { ApiError } from '../../app/api/client';
import { apiErrorText } from '../../app/api/error-text';
import { notifyError } from '../../app/api/error-toast';
import { useNotifyStore } from '../../app/stores/notify';
import EmptyState from '../../components/EmptyState.vue';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import { msArrowBack, msCheck, msHeadphones, msMenuBook, msSearch } from '../../components/symbols';
import { booksApi, booksKeys } from './books-api';
import { yearOf } from './books';
import MediaTypeChip from './MediaTypeChip.vue';

const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{ added: [id: number | null]; show: [id: number] }>();
const { t } = useI18n();
const notify = useNotifyStore();

const MIN_TERM = 2;
const mediaType = ref<BookMediaType>('ebook');
const term = ref('');
const debounced = ref('');
let timer: ReturnType<typeof setTimeout> | undefined;
watch(term, (value) => {
  clearTimeout(timer);
  timer = setTimeout(() => (debounced.value = value.trim()), 400);
});
onBeforeUnmount(() => {
  clearTimeout(timer);
});

const lookup = useQuery({
  queryKey: computed(() => booksKeys.lookup(debounced.value, mediaType.value)),
  queryFn: ({ signal }) => booksApi.lookup(debounced.value, mediaType.value, signal),
  enabled: computed(() => open.value && debounced.value.length >= MIN_TERM),
  staleTime: 60_000,
  retry: false,
});
const options = useQuery({
  queryKey: computed(() => booksKeys.options(mediaType.value)),
  queryFn: ({ signal }) => booksApi.options(mediaType.value, signal),
  enabled: open,
  staleTime: 60_000,
});

/** Message d'une erreur de Chaptarr, avec le cas du serveur de métadonnées indisponible. */
function errorText(error: unknown, fallbackKey: string): string {
  if (error instanceof ApiError && error.code === 'METADATA_UNAVAILABLE')
    return t('books.errors.metadata_unavailable');
  return apiErrorText(error, t, fallbackKey);
}

const chosen = ref<BookLookupItem | null>(null);
const candidates = ref<BookCandidate[] | null>(null);
const refused = ref<string | null>(null);
const form = reactive<Omit<BookAddRequest, 'term' | 'foreignBookId' | 'mediaType'>>({
  rootFolderPath: '',
  qualityProfileId: 0,
  metadataProfileId: 0,
  monitored: true,
  searchForNewBook: true,
});
const saving = ref(false);

watch(open, (value) => {
  if (!value) return;
  term.value = '';
  debounced.value = '';
  chosen.value = null;
  candidates.value = null;
  refused.value = null;
});

/** Profils et dossier par défaut du type choisi (premiers de chaque liste). */
function resetForm(): void {
  const data = options.data.value;
  form.rootFolderPath = data?.rootFolders[0]?.path ?? '';
  form.qualityProfileId = data?.qualityProfiles[0]?.id ?? 0;
  form.metadataProfileId = data?.metadataProfiles[0]?.id ?? 0;
  form.monitored = true;
  form.searchForNewBook = true;
}
// Options arrivées après le choix d'un livre : le formulaire les reprend.
watch(
  () => options.data.value,
  () => {
    if (chosen.value !== null && form.qualityProfileId === 0) resetForm();
  },
);

/** Exemplaire du type choisi déjà dans la bibliothèque. */
function inLibrary(book: BookLookupItem): boolean {
  return book.libraryId !== null && book.mediaType === mediaType.value;
}

function choose(book: BookLookupItem): void {
  if (book.libraryId !== null && inLibrary(book)) {
    emit('show', book.libraryId);
    open.value = false;
    return;
  }
  resetForm();
  refused.value = null;
  candidates.value = null;
  chosen.value = book;
}

function back(): void {
  chosen.value = null;
  candidates.value = null;
  refused.value = null;
}

const valid = computed(
  () =>
    form.rootFolderPath !== '' &&
    form.qualityProfileId > 0 &&
    form.metadataProfileId > 0 &&
    refused.value === null,
);

async function add(): Promise<void> {
  const book = chosen.value;
  if (book === null || !valid.value) return;
  saving.value = true;
  try {
    const result = await booksApi.add({
      term: debounced.value || book.title,
      foreignBookId: book.foreignBookId,
      mediaType: mediaType.value,
      ...form,
    });
    switch (result.status) {
      case 'added':
        notify.success('books.add.added', { name: result.title });
        emit('added', result.id);
        open.value = false;
        break;
      case 'pending':
        notify.info('books.add.pending', { name: book.title });
        emit('added', null);
        open.value = false;
        break;
      case 'ambiguous':
        candidates.value = result.candidates;
        break;
      case 'refused':
        refused.value = result.message ?? t('books.add.refused_default');
        break;
    }
  } catch (error) {
    if (error instanceof ApiError && error.code === 'METADATA_UNAVAILABLE')
      notify.error('books.errors.metadata_unavailable');
    else notifyError(notify, error, t, 'books.add.error');
  } finally {
    saving.value = false;
  }
}

function showCandidate(candidate: BookCandidate): void {
  emit('show', candidate.id);
  open.value = false;
}

const mediaToggle = computed(() =>
  BOOK_MEDIA_TYPES.map((value) => ({
    value,
    label: t(`books.media.${value}`),
    icon: value === 'audiobook' ? msHeadphones : msMenuBook,
  })),
);
const dialogTitle = computed(() => {
  if (candidates.value !== null) return t('books.add.ambiguous_title');
  return chosen.value ? chosen.value.title : t('books.add.title');
});
</script>

<template>
  <ResponsiveDialog v-model="open" :title="dialogTitle" :max-width="640">
    <div v-if="chosen === null" data-test="books-add-search">
      <v-btn-toggle
        v-model="mediaType"
        mandatory
        density="compact"
        variant="outlined"
        divided
        color="service-text"
        :aria-label="t('books.add.media_label')"
        class="mb-3"
        data-test="books-add-media"
      >
        <v-btn
          v-for="item in mediaToggle"
          :key="item.value"
          :value="item.value"
          :prepend-icon="item.icon"
          size="small"
          :data-test="`books-add-media-${item.value}`"
          >{{ item.label }}</v-btn
        >
      </v-btn-toggle>
      <v-text-field
        v-model="term"
        :prepend-inner-icon="msSearch"
        :label="t('books.add.search_label')"
        :placeholder="t('books.add.search_placeholder')"
        density="compact"
        variant="outlined"
        hide-details
        autofocus
        clearable
        class="mb-3"
        data-test="books-add-term"
      />
      <v-progress-linear v-if="lookup.isFetching.value" indeterminate color="service" />
      <v-alert
        v-else-if="lookup.isError.value"
        type="warning"
        variant="tonal"
        density="compact"
        data-test="books-add-search-error"
        >{{ errorText(lookup.error.value, 'books.add.search_error') }}</v-alert
      >
      <EmptyState
        v-else-if="debounced.length >= MIN_TERM && (lookup.data.value ?? []).length === 0"
        :title="t('books.add.no_result')"
      />
      <v-list v-else class="py-0" lines="two">
        <v-list-item
          v-for="book in lookup.data.value ?? []"
          :key="`${book.foreignBookId}:${book.libraryId ?? 0}`"
          :prepend-icon="msMenuBook"
          data-test="books-add-result"
          @click="choose(book)"
        >
          <v-list-item-title class="font-weight-medium">{{ book.title }}</v-list-item-title>
          <v-list-item-subtitle>
            {{
              [book.authorName, yearOf(book.releaseDate), book.seriesTitle, book.narrator]
                .filter(Boolean)
                .join(' · ')
            }}
          </v-list-item-subtitle>
          <template #append>
            <div class="d-flex align-center ga-1">
              <MediaTypeChip v-if="book.libraryId !== null" :media-type="book.mediaType" />
              <v-chip
                v-if="inLibrary(book)"
                size="x-small"
                label
                variant="tonal"
                color="success"
                :prepend-icon="msCheck"
                >{{ t('books.add.in_library') }}</v-chip
              >
            </div>
          </template>
        </v-list-item>
      </v-list>
    </div>

    <div v-else-if="candidates !== null" data-test="books-add-candidates">
      <p class="text-body-medium mb-3">{{ t('books.add.ambiguous_help') }}</p>
      <v-list class="py-0" lines="two">
        <v-list-item
          v-for="candidate in candidates"
          :key="candidate.id"
          :prepend-icon="candidate.mediaType === 'audiobook' ? msHeadphones : msMenuBook"
          data-test="books-add-candidate"
          @click="showCandidate(candidate)"
        >
          <v-list-item-title class="font-weight-medium">{{ candidate.title }}</v-list-item-title>
          <v-list-item-subtitle>
            {{
              [
                candidate.authorName,
                candidate.mediaType ? t(`books.media.${candidate.mediaType}`) : null,
                candidate.narrator,
                candidate.disambiguation,
              ]
                .filter(Boolean)
                .join(' · ')
            }}
          </v-list-item-subtitle>
          <template #append>
            <v-chip
              v-if="candidate.hasFiles"
              size="x-small"
              label
              variant="tonal"
              color="success"
              >{{ t('books.state.downloaded') }}</v-chip
            >
          </template>
        </v-list-item>
      </v-list>
    </div>

    <div v-else data-test="books-add-form">
      <div class="d-flex flex-wrap align-center ga-2 mb-3">
        <MediaTypeChip :media-type="mediaType" />
        <span class="text-body-small text-muted">{{
          [chosen.authorName, yearOf(chosen.releaseDate)].filter(Boolean).join(' · ')
        }}</span>
      </div>
      <p v-if="chosen.overview" class="text-body-small text-muted mb-3 books-add__overview">
        {{ chosen.overview }}
      </p>
      <v-alert
        v-if="refused !== null"
        type="error"
        variant="tonal"
        density="compact"
        class="mb-3"
        :title="t('books.add.refused_title')"
        data-test="books-add-refused"
        >{{ refused }}</v-alert
      >
      <v-select
        v-model="form.rootFolderPath"
        :items="options.data.value?.rootFolders ?? []"
        item-title="path"
        item-value="path"
        :label="t('books.add.root_folder')"
        density="compact"
        variant="outlined"
        class="mb-2"
        data-test="books-add-root"
      />
      <v-select
        v-model="form.qualityProfileId"
        :items="options.data.value?.qualityProfiles ?? []"
        item-title="name"
        item-value="id"
        :label="t('books.add.quality_profile')"
        density="compact"
        variant="outlined"
        class="mb-2"
      />
      <v-select
        v-model="form.metadataProfileId"
        :items="options.data.value?.metadataProfiles ?? []"
        item-title="name"
        item-value="id"
        :label="t('books.add.metadata_profile')"
        density="compact"
        variant="outlined"
        class="mb-2"
      />
      <v-checkbox
        v-model="form.monitored"
        :label="t('books.add.monitored')"
        density="compact"
        hide-details
      />
      <v-checkbox
        v-model="form.searchForNewBook"
        :label="t('books.add.search_now')"
        density="compact"
        hide-details
      />
    </div>

    <template v-if="chosen" #actions-start>
      <v-btn :prepend-icon="msArrowBack" variant="text" data-test="books-add-back" @click="back">{{
        t('common.action.back')
      }}</v-btn>
    </template>
    <template v-if="chosen && candidates === null" #actions>
      <v-btn
        color="primary"
        variant="flat"
        :loading="saving"
        :disabled="!valid"
        data-test="books-add-confirm"
        @click="add"
        >{{ t('books.add.confirm') }}</v-btn
      >
    </template>
  </ResponsiveDialog>
</template>

<style scoped>
.books-add__overview {
  display: -webkit-box;
  overflow: hidden;
  -webkit-line-clamp: 4;
  line-clamp: 4;
  -webkit-box-orient: vertical;
}
</style>
