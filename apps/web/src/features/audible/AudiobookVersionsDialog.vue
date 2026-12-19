<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Recherche interactive d'un tome d'un suivi Audible (#510, #628) : versions
// trouvées par Prowlarr sur les indexeurs du tag « Livres audio », classées
// par Hubarr (acceptées d'abord, meilleur score en tête). Présentées comme la
// recherche interactive de Radarr et Sonarr (`ReleaseList`) : version,
// indexeur, format, langue, intégrale et auteur reconnu, score, taille,
// sources (ou usenet), âge ; tri par colonne, motifs de rejet. Filtres :
// acceptées seulement, indexeur, format, langue. « Télécharger » (#531,
// compte qui peut écrire sur le client) envoie la version au client de la
// chaîne, rejetée comprise (sauf mauvais protocole) ; l'état du dernier
// téléchargement du tome est rappelé en tête.
import type { AudibleBook, AudiobookRelease } from '@hubarr/shared';
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { apiErrorText } from '../../app/api/error-text';
import { notifyError } from '../../app/api/error-toast';
import { useFormat } from '../../app/format';
import { languageNameFromCode } from '../../app/language-names';
import { serviceLabel } from '../../app/services';
import { useNotifyStore } from '../../app/stores/notify';
import EmptyState from '../../components/EmptyState.vue';
import ReleaseList from '../../components/ReleaseList.vue';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import FilterChips from '../../components/ds/FilterChips.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import type { GrabState } from '../../components/release-sort';
import { msFilterAlt, msSearchOff, msWarning } from '../../components/symbols';
import AudiobookDownloadChip from './AudiobookDownloadChip.vue';
import { useAudiobookDownload, useAudiobookVersions } from './audible-api';
import {
  AUDIOBOOK_RELEASE_COLUMNS,
  EMPTY_RELEASE_FILTERS,
  filterReleases,
  releaseFilterOptions,
  type ReleaseFilters,
} from './audiobook-releases';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{ followId: number; book: AudibleBook | null }>();
const { t, locale } = useI18n();
const format = useFormat();

const versions = useAudiobookVersions(
  () => props.followId,
  () => props.book?.asin ?? '',
  () => open.value && props.book !== null,
);
const data = computed(() => versions.data.value);
const releases = computed(() => data.value?.releases ?? []);

// ── Filtres ────────────────────────────────────────────────────────────────
const filters = reactive<ReleaseFilters>({ ...EMPTY_RELEASE_FILTERS });
function clearFilters(): void {
  Object.assign(filters, EMPTY_RELEASE_FILTERS);
}
// Autre tome : filtres remis à zéro.
watch(
  () => props.book?.asin,
  () => {
    clearFilters();
  },
);
const filtered = computed(() => filterReleases(releases.value, filters));
const acceptedCount = computed(
  () => releases.value.filter((r) => r.rejections.length === 0).length,
);
const scopeOptions = computed(() => [
  { value: 'all' as const, label: t('audiobooks.filter.all'), count: releases.value.length },
  {
    value: 'accepted' as const,
    label: t('audiobooks.filter.accepted'),
    count: acceptedCount.value,
  },
]);
const options = computed(() => releaseFilterOptions(releases.value));
const ALL = '';
function selectItems(values: string[], label: (value: string) => string) {
  return [
    { value: ALL, title: t('audiobooks.filter.any') },
    ...values.map((value) => ({ value, title: label(value) })),
  ];
}
const indexerItems = computed(() => selectItems(options.value.indexers, (value) => value));
const formatItems = computed(() =>
  selectItems(options.value.formats, (value) => value.toUpperCase()),
);
const languageItems = computed(() => selectItems(options.value.languages, language));

// ── Téléchargement ─────────────────────────────────────────────────────────
const notify = useNotifyStore();
const download = useAudiobookDownload();
const grabs = ref<Record<string, GrabState>>({});
watch(open, (value) => {
  if (value) grabs.value = {};
});
const clientName = computed(() =>
  data.value?.client === undefined ? '' : serviceLabel(data.value.client),
);
/** « Télécharger » proposé : droit d'écriture sur le client, protocole reçu par lui. */
function downloadable(release: AudiobookRelease): boolean {
  return data.value?.canDownload === true && !release.rejections.includes('protocol');
}
function send(release: AudiobookRelease): void {
  const book = props.book;
  if (book === null || grabs.value[release.guid] === 'pending') return;
  grabs.value[release.guid] = 'pending';
  download.mutate(
    { followId: props.followId, asin: book.asin, guid: release.guid },
    {
      onSuccess: () => {
        grabs.value[release.guid] = 'done';
        notify.success('audiobooks.download.sent', { client: clientName.value });
      },
      onError: (error) => {
        grabs.value[release.guid] = 'failed';
        notifyError(notify, error, t, 'audiobooks.download.failed');
      },
    },
  );
}

const title = computed(() =>
  props.book === null
    ? t('audiobooks.search.title')
    : t('audiobooks.search.title_book', { title: props.book.title }),
);

function sources(release: AudiobookRelease): string {
  if (release.protocol === 'usenet') return t('audiobooks.release.usenet');
  return t('audiobooks.release.seeders', {
    seeders: release.seeders ?? 0,
    leechers: release.leechers ?? 0,
  });
}
/** Colonne Sources (comme Seeds de Radarr) : sources seules, détail au survol. */
function seeds(release: AudiobookRelease): string {
  if (release.protocol === 'usenet') return t('audiobooks.release.usenet');
  return release.seeders === null ? '—' : String(release.seeders);
}
function age(release: AudiobookRelease): string {
  return t('profile.stats.days_short', { count: Math.round(release.ageHours / 24) });
}
function language(code: string): string {
  return languageNameFromCode(code, locale.value) ?? code;
}
function rejection(release: AudiobookRelease, code: AudiobookRelease['rejections'][number]) {
  return code === 'excluded'
    ? t('audiobooks.rejection.excluded_word', { word: release.excludedWord ?? '' })
    : t(`audiobooks.rejection.${code}`);
}
const approved = (release: AudiobookRelease) => release.rejections.length === 0;
const rejections = (release: AudiobookRelease) =>
  release.rejections.map((code) => rejection(release, code));
</script>

<template>
  <ResponsiveDialog v-model="open" :title="title" :max-width="1280" data-test="audiobook-versions">
    <div v-if="versions.isFetching.value" class="audiobook-versions__loading">
      <v-progress-linear indeterminate color="primary" />
      <p class="text-body-medium text-muted mt-3">{{ t('audiobooks.search.searching') }}</p>
    </div>
    <EmptyState
      v-else-if="versions.isError.value"
      inline
      :icon="msWarning"
      :title="apiErrorText(versions.error.value, t, 'audiobooks.error.failed')"
      data-test="audiobook-versions-error"
    >
      <v-btn variant="tonal" @click="versions.refetch()">{{ t('common.action.retry') }}</v-btn>
    </EmptyState>
    <template v-else-if="data">
      <div v-if="book?.download" class="audiobook-versions__current mb-3">
        <span class="text-body-medium text-muted">{{
          t('audiobooks.download.current', { release: book.download.release })
        }}</span>
        <AudiobookDownloadChip :download="book.download" />
      </div>
      <p class="text-body-medium text-muted mb-3" data-test="audiobook-versions-summary">
        {{
          t('audiobooks.search.summary', {
            query: data.query,
            indexers: data.indexers,
            total: data.releases.length,
          })
        }}
      </p>

      <EmptyState
        v-if="releases.length === 0"
        inline
        :icon="msSearchOff"
        :title="t('audiobooks.search.none')"
      />
      <template v-else>
        <div class="audiobook-versions__filters mb-3" data-test="audiobook-versions-filters">
          <FilterChips
            v-model="filters.scope"
            :options="scopeOptions"
            :label="t('audiobooks.filter.label')"
            test-prefix="audiobook-versions-scope"
          />
          <div class="audiobook-versions__selects">
            <v-select
              v-if="options.indexers.length > 1"
              v-model="filters.indexer"
              :items="indexerItems"
              :label="t('audiobooks.filter.indexer')"
              density="compact"
              hide-details
              data-test="audiobook-versions-indexer"
            />
            <v-select
              v-if="options.formats.length > 1"
              v-model="filters.format"
              :items="formatItems"
              :label="t('audiobooks.filter.format')"
              density="compact"
              hide-details
              data-test="audiobook-versions-format"
            />
            <v-select
              v-if="options.languages.length > 1"
              v-model="filters.language"
              :items="languageItems"
              :label="t('audiobooks.filter.language')"
              density="compact"
              hide-details
              data-test="audiobook-versions-language"
            />
          </div>
        </div>
        <EmptyState
          v-if="filtered.length === 0"
          inline
          :icon="msFilterAlt"
          :title="t('audiobooks.filter.none')"
          data-test="audiobook-versions-filtered-out"
        >
          <v-btn variant="tonal" @click="clearFilters">{{ t('audiobooks.filter.clear') }}</v-btn>
        </EmptyState>
        <ReleaseList
          v-else
          :releases="filtered"
          :columns="AUDIOBOOK_RELEASE_COLUMNS"
          :grabs="grabs"
          :approved="approved"
          :rejections="rejections"
          :can-grab="downloadable"
          title-label="audiobooks.release.version_col"
          count-label="audiobooks.release.count"
          @grab="send"
        >
          <template #cell-indexer="{ release }">
            <span class="text-muted">{{ release.indexer }}</span>
          </template>
          <template #cell-format="{ release }">
            <StatusChip
              v-if="release.format"
              :label="release.format.toUpperCase()"
              color="info"
              data-test="audiobook-version-format"
            />
            <span v-else class="text-muted">—</span>
          </template>
          <template #cell-language="{ release }">
            {{ release.language ? language(release.language) : '—' }}
          </template>
          <template #cell-details="{ release }">
            <span class="audiobook-versions__chips">
              <StatusChip
                v-if="release.unabridged"
                :label="t('audiobooks.release.unabridged')"
                color="success"
              />
              <StatusChip
                v-if="release.authorMatch"
                :label="t('audiobooks.release.author')"
                color="success"
              />
              <span v-if="!release.unabridged && !release.authorMatch" class="text-muted">—</span>
            </span>
          </template>
          <template #cell-score="{ release }">
            <span
              class="audiobook-versions__score"
              :title="t('audiobooks.release.score_hint')"
              data-test="audiobook-version-score"
              >{{ release.score }}</span
            >
          </template>
          <template #cell-size="{ release }">
            <span class="text-muted">{{
              release.size > 0 ? format.bytes(release.size) : '—'
            }}</span>
          </template>
          <template #cell-sources="{ release }">
            <span
              :class="release.protocol === 'torrent' ? 'text-success' : 'text-muted'"
              :title="sources(release)"
              >{{ seeds(release) }}</span
            >
          </template>
          <template #cell-age="{ release }">
            <span class="text-muted">{{ age(release) }}</span>
          </template>
          <template #meta="{ release }">
            <StatusChip
              v-if="release.format"
              :label="release.format.toUpperCase()"
              color="info"
              data-test="audiobook-version-format"
            />
            <StatusChip
              v-if="release.unabridged"
              :label="t('audiobooks.release.unabridged')"
              color="success"
            />
            <StatusChip
              v-if="release.authorMatch"
              :label="t('audiobooks.release.author')"
              color="success"
            />
            <span v-if="release.language">{{ language(release.language) }}</span>
            <span>· {{ release.indexer }}</span>
            <span v-if="release.size > 0">· {{ format.bytes(release.size) }}</span>
            <span>· {{ sources(release) }}</span>
            <span>· {{ age(release) }}</span>
            <span class="audiobook-versions__score" data-test="audiobook-version-score"
              >· {{ release.score }}</span
            >
          </template>
        </ReleaseList>
      </template>
    </template>
    <template #actions>
      <v-btn variant="text" data-test="audiobook-versions-close" @click="open = false">{{
        t('common.action.close')
      }}</v-btn>
    </template>
  </ResponsiveDialog>
</template>

<style scoped>
.audiobook-versions__loading {
  padding: 8px 0 16px;
}
.audiobook-versions__current {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
}
.audiobook-versions__filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.audiobook-versions__selects {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.audiobook-versions__selects > * {
  flex: 0 1 200px;
  min-width: 160px;
}
.audiobook-versions__chips {
  display: inline-flex;
  gap: 6px;
}
.audiobook-versions__score {
  font-family: var(--hb-font-heading);
  font-weight: 700;
}
@media (max-width: 599px) {
  .audiobook-versions__selects > * {
    flex: 1 1 140px;
  }
}
</style>
