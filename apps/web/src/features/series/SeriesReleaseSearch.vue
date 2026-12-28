<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Recherche interactive d'un épisode ou d'une saison de Sonarr : interroge les
// indexeurs à l'ouverture, puis liste les releases trouvées avec leur
// téléchargement. Le bilan d'un téléchargement remonte au parent (`result`),
// qui l'affiche à sa façon. Fiche d'une série et page des manquants.
import type { ArrRelease } from '@hubarr/shared';
import { computed, onScopeDispose, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { ApiError } from '../../app/api/client';
import ArrReleaseList from '../../components/ArrReleaseList.vue';
import type { GrabState } from '../../components/release-sort';
import { seriesApi } from './series-api';
import { releaseLabels, type ReleaseTarget } from './series-detail';

const props = defineProps<{ slug: string; target: ReleaseTarget }>();
const emit = defineEmits<{ result: [type: 'success' | 'error', text: string] }>();
const { t } = useI18n();

type Releases = Awaited<ReturnType<typeof seriesApi.episodeReleases>>;
const loading = ref(false);
const failure = ref<'timeout' | 'error' | null>(null);
const releases = ref<Releases>([]);
const grabs = ref<Record<string, GrabState>>({});
const labels = computed(() => releaseLabels(t, releases.value));

// Une recherche dure jusqu'à une minute : celle d'une cible quittée est abandonnée.
let controller: AbortController | null = null;
onScopeDispose(() => controller?.abort());

async function load(): Promise<void> {
  controller?.abort();
  const current = new AbortController();
  controller = current;
  loading.value = true;
  failure.value = null;
  releases.value = [];
  grabs.value = {};
  const { slug, target } = props;
  try {
    const list =
      target.kind === 'episode'
        ? await seriesApi.episodeReleases(slug, target.episodeId, current.signal)
        : await seriesApi.seasonReleases(slug, target.seriesId, target.season, current.signal);
    if (!current.signal.aborted) releases.value = list;
  } catch (error) {
    if (current.signal.aborted) return;
    failure.value =
      error instanceof ApiError && error.code === 'SEARCH_TIMED_OUT' ? 'timeout' : 'error';
  } finally {
    if (!current.signal.aborted) loading.value = false;
  }
}
watch(() => [props.slug, props.target], load, { immediate: true });

async function grab(release: ArrRelease): Promise<void> {
  grabs.value = { ...grabs.value, [release.guid]: 'pending' };
  try {
    await seriesApi.grab(props.slug, release.guid, release.indexerId);
    grabs.value = { ...grabs.value, [release.guid]: 'done' };
    emit('result', 'success', t('media.series.detail.download_started'));
  } catch (error) {
    grabs.value = { ...grabs.value, [release.guid]: 'failed' };
    const message = error instanceof ApiError ? (error.serverMessage ?? '') : '';
    emit(
      'result',
      'error',
      t('media.series.detail.grab_error_tpl', {
        error: message || t('media.series.detail.unknown_error'),
      }),
    );
  }
}
</script>

<template>
  <div data-test="series-releases">
    <div v-if="loading" class="d-flex align-center ga-2 pa-3 text-body-small">
      <v-progress-circular indeterminate size="16" width="2" />
      {{
        target.kind === 'season'
          ? t('media.series.detail.interrogating_indexers_season_tpl', { n: target.season })
          : t('media.series.detail.interrogating_indexers')
      }}
    </div>
    <p v-else-if="failure" class="text-error text-body-small pa-3">
      {{
        failure === 'timeout'
          ? t('media.series.detail.loading_error_indexers')
          : t('media.series.detail.loading_error_full')
      }}
    </p>
    <p v-else-if="releases.length === 0" class="text-muted text-body-small pa-3">
      {{ t('media.series.detail.no_release_found') }}
    </p>
    <ArrReleaseList v-else :releases="releases" :grabs="grabs" :labels="labels" @grab="grab" />
  </div>
</template>
