<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Ajout d'un artiste à une instance Lidarr (lot 35), en deux étapes :
// 1. recherche différée (400 ms, 2 caractères) dans le serveur de métadonnées
//    de Lidarr ; un artiste déjà présent ouvre sa fiche ;
// 2. formulaire : dossier racine, profils de qualité et de métadonnées, albums
//    suivis et recherche des albums manquants. « Retour » revient aux résultats.
import {
  MUSIC_MONITOR_OPTIONS,
  type MusicAddRequest,
  type MusicLookupArtist,
} from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { apiErrorText } from '../../app/api/error-text';
import { notifyError } from '../../app/api/error-toast';
import { useNotifyStore } from '../../app/stores/notify';
import EmptyState from '../../components/EmptyState.vue';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import { msArrowBack, msCheck, msPerson, msSearch } from '../../components/symbols';
import { musicApi, musicKeys } from './music-api';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{ slug: string }>();
const emit = defineEmits<{ added: [id: number]; show: [id: number] }>();
const { t } = useI18n();
const notify = useNotifyStore();

const MIN_TERM = 2;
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
  queryKey: computed(() => musicKeys.lookup(props.slug, debounced.value)),
  queryFn: ({ signal }) => musicApi.lookup(props.slug, debounced.value, signal),
  enabled: computed(() => open.value && debounced.value.length >= MIN_TERM),
  staleTime: 60_000,
  retry: false,
});
const options = useQuery({
  queryKey: computed(() => musicKeys.options(props.slug)),
  queryFn: ({ signal }) => musicApi.options(props.slug, signal),
  enabled: open,
  staleTime: 60_000,
});

const chosen = ref<MusicLookupArtist | null>(null);
const form = reactive<Omit<MusicAddRequest, 'foreignArtistId'>>({
  rootFolderPath: '',
  qualityProfileId: 0,
  metadataProfileId: 0,
  monitor: 'all',
  searchForMissingAlbums: true,
});
const saving = ref(false);

watch(open, (value) => {
  if (!value) return;
  term.value = '';
  debounced.value = '';
  chosen.value = null;
});

function choose(artist: MusicLookupArtist): void {
  if (artist.libraryId !== null) {
    emit('show', artist.libraryId);
    open.value = false;
    return;
  }
  const data = options.data.value;
  form.rootFolderPath = data?.rootFolders[0]?.path ?? '';
  form.qualityProfileId = data?.defaultQualityProfileId ?? data?.qualityProfiles[0]?.id ?? 0;
  form.metadataProfileId = data?.metadataProfiles[0]?.id ?? 0;
  form.monitor = 'all';
  form.searchForMissingAlbums = true;
  chosen.value = artist;
}

const monitorItems = computed(() =>
  MUSIC_MONITOR_OPTIONS.map((value) => ({ value, title: t(`music.add.monitor.${value}`) })),
);
const valid = computed(
  () => form.rootFolderPath !== '' && form.qualityProfileId > 0 && form.metadataProfileId > 0,
);

async function add(): Promise<void> {
  const artist = chosen.value;
  if (artist === null || !valid.value) return;
  saving.value = true;
  try {
    const result = await musicApi.add(props.slug, {
      foreignArtistId: artist.foreignArtistId,
      ...form,
    });
    notify.success('music.add.added', { name: artist.name });
    emit('added', result.id);
    open.value = false;
  } catch (error) {
    notifyError(notify, error, t, 'music.add.error');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <ResponsiveDialog
    v-model="open"
    :title="chosen ? chosen.name : t('music.add.title')"
    :max-width="640"
  >
    <div v-if="chosen === null" data-test="music-add-search">
      <v-text-field
        v-model="term"
        :prepend-inner-icon="msSearch"
        :label="t('music.add.search_label')"
        :placeholder="t('music.add.search_placeholder')"
        density="compact"
        variant="outlined"
        hide-details
        autofocus
        clearable
        class="mb-3"
        data-test="music-add-term"
      />
      <v-progress-linear v-if="lookup.isFetching.value" indeterminate color="service" />
      <p v-else-if="lookup.isError.value" class="text-error text-body-small">
        {{ apiErrorText(lookup.error.value, t, 'music.add.search_error') }}
      </p>
      <EmptyState
        v-else-if="debounced.length >= MIN_TERM && (lookup.data.value ?? []).length === 0"
        :title="t('music.add.no_result')"
      />
      <v-list v-else class="py-0" lines="two">
        <v-list-item
          v-for="artist in lookup.data.value ?? []"
          :key="artist.foreignArtistId"
          :prepend-icon="msPerson"
          data-test="music-add-result"
          @click="choose(artist)"
        >
          <v-list-item-title class="font-weight-medium">
            {{ artist.name }}
            <span v-if="artist.disambiguation" class="text-muted">
              ({{ artist.disambiguation }})</span
            >
          </v-list-item-title>
          <v-list-item-subtitle>
            {{ [artist.artistType, ...artist.genres.slice(0, 3)].filter(Boolean).join(' · ') }}
          </v-list-item-subtitle>
          <template #append>
            <v-chip
              v-if="artist.libraryId !== null"
              size="x-small"
              label
              variant="tonal"
              color="success"
              :prepend-icon="msCheck"
              >{{ t('music.add.in_library') }}</v-chip
            >
          </template>
        </v-list-item>
      </v-list>
    </div>

    <div v-else data-test="music-add-form">
      <p v-if="chosen.overview" class="text-body-small text-muted mb-3 music-add__overview">
        {{ chosen.overview }}
      </p>
      <v-select
        v-model="form.rootFolderPath"
        :items="options.data.value?.rootFolders ?? []"
        item-title="path"
        item-value="path"
        :label="t('music.add.root_folder')"
        density="compact"
        variant="outlined"
        class="mb-2"
        data-test="music-add-root"
      />
      <v-select
        v-model="form.qualityProfileId"
        :items="options.data.value?.qualityProfiles ?? []"
        item-title="name"
        item-value="id"
        :label="t('music.add.quality_profile')"
        density="compact"
        variant="outlined"
        class="mb-2"
      />
      <v-select
        v-model="form.metadataProfileId"
        :items="options.data.value?.metadataProfiles ?? []"
        item-title="name"
        item-value="id"
        :label="t('music.add.metadata_profile')"
        density="compact"
        variant="outlined"
        class="mb-2"
      />
      <v-select
        v-model="form.monitor"
        :items="monitorItems"
        :label="t('music.add.monitor_label')"
        density="compact"
        variant="outlined"
        class="mb-2"
        data-test="music-add-monitor"
      />
      <v-checkbox
        v-model="form.searchForMissingAlbums"
        :label="t('music.add.search_missing')"
        density="compact"
        hide-details
      />
    </div>

    <template v-if="chosen" #actions-start>
      <v-btn :prepend-icon="msArrowBack" variant="text" @click="chosen = null">{{
        t('common.action.back')
      }}</v-btn>
    </template>
    <template v-if="chosen" #actions>
      <v-btn
        color="primary"
        variant="flat"
        :loading="saving"
        :disabled="!valid"
        data-test="music-add-confirm"
        @click="add"
        >{{ t('music.add.confirm') }}</v-btn
      >
    </template>
  </ResponsiveDialog>
</template>

<style scoped>
.music-add__overview {
  display: -webkit-box;
  overflow: hidden;
  -webkit-line-clamp: 4;
  line-clamp: 4;
  -webkit-box-orient: vertical;
}
</style>
