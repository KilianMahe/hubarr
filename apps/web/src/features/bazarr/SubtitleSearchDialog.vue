<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Recherche manuelle de sous-titres (`bazarr/_search_modal.html.twig`) :
// résultats des fournisseurs (fournisseur, langue, malentendants, forcé,
// score, version, auteur) et téléchargement d'un résultat ; un épisode porte
// aussi sa série (exigée par Bazarr). Utilisé par les pages Bazarr et par les
// badges des bibliothèques.
import type { BazarrSubtitleResult } from '@hubarr/shared';
import { msCheck, msDownload } from '../../components/symbols';
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useNotifyStore } from '../../app/stores/notify';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import { useServiceAccess, vWrite } from '../../app/access';
import { bazarrApi, bazarrKeys } from './bazarr-api';

const props = defineProps<{
  kind: 'movie' | 'episode';
  /** Film Radarr ou épisode Sonarr. */
  itemId: number | null;
  /** Série Sonarr d'un épisode. */
  seriesId?: number | null;
}>();
const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{ downloaded: [] }>();
const { t } = useI18n();
// Recherche ouverte à la lecture ; téléchargement : droit d'écriture sur Bazarr.
const { canWrite: bazarrWrite } = useServiceAccess('bazarr');
const notify = useNotifyStore();
const queryClient = useQueryClient();

const search = useQuery({
  queryKey: computed(() => ['bazarr', 'search', props.kind, props.itemId ?? 0]),
  queryFn: ({ signal }) => bazarrApi.search(props.kind, props.itemId ?? 0, signal),
  enabled: computed(() => open.value && props.itemId !== null),
  staleTime: 0,
  gcTime: 0,
  retry: false,
});
const downloading = ref<number | null>(null);
const failed = ref(false);
watch(open, (value) => {
  if (value) failed.value = false;
});

async function download(result: BazarrSubtitleResult, index: number): Promise<void> {
  if (props.itemId === null) return;
  downloading.value = index;
  failed.value = false;
  const options = {
    hi: result.hi,
    forced: result.forced,
    originalFormat: result.originalFormat,
    provider: result.provider,
    subtitle: result.subtitle,
  };
  try {
    if (props.kind === 'movie')
      await bazarrApi.downloadMovie({ radarrId: props.itemId, ...options });
    else
      await bazarrApi.downloadEpisode({
        seriesId: props.seriesId ?? 0,
        episodeId: props.itemId,
        ...options,
      });
    notify.success('bazarr.modal.success');
    await queryClient.invalidateQueries({ queryKey: bazarrKeys.all });
    open.value = false;
    emit('downloaded');
  } catch {
    failed.value = true;
  } finally {
    downloading.value = null;
  }
}
const results = computed(() => search.data.value?.results ?? []);
</script>

<template>
  <!-- Fenêtre Cinéma (plein écran sur mobile, `B2-Indexeur-Edit`) ; résultats en
       tableau en carte, une ligne par sous-titre sur mobile
       (design/cinema/DESIGN.md §4 bis). -->
  <ResponsiveDialog
    v-model="open"
    :title="t('bazarr.modal.title')"
    :max-width="960"
    fullscreen
    data-test="bazarr-search-dialog"
  >
    <div v-if="search.isFetching.value" class="text-center text-muted py-6">
      <v-progress-circular indeterminate size="20" color="primary" class="me-2" />
      {{ t('bazarr.modal.searching') }}
    </div>
    <p
      v-else-if="search.isError.value"
      class="text-center text-error py-6"
      data-test="bazarr-search-error"
    >
      {{ t('bazarr.modal.error') }}
    </p>
    <p
      v-else-if="results.length === 0"
      class="text-center text-muted py-6"
      data-test="bazarr-search-empty"
    >
      {{ t('bazarr.modal.no_results') }}
    </p>
    <template v-else>
      <v-alert v-if="failed" type="error" variant="tonal" density="compact" class="mb-3">{{
        t('bazarr.modal.error')
      }}</v-alert>
      <v-card variant="outlined" class="hb-table-card hb-table-card--stack">
        <v-table>
          <thead>
            <tr>
              <th>{{ t('bazarr.modal.columns.provider') }}</th>
              <th>{{ t('bazarr.modal.columns.language') }}</th>
              <th class="text-center">{{ t('bazarr.modal.columns.hi') }}</th>
              <th class="text-center">{{ t('bazarr.modal.columns.forced') }}</th>
              <th>{{ t('bazarr.modal.columns.score') }}</th>
              <th>{{ t('bazarr.modal.columns.release') }}</th>
              <th>{{ t('bazarr.modal.columns.uploader') }}</th>
              <th class="text-end">{{ t('bazarr.modal.columns.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(result, index) in results"
              :key="`${result.provider}-${index}`"
              data-test="bazarr-result"
            >
              <td class="font-weight-bold">{{ result.provider }}</td>
              <td :data-label="t('bazarr.modal.columns.language')">{{ result.language }}</td>
              <td class="text-center">
                <StatusChip
                  v-if="result.hi"
                  :label="t('bazarr.modal.columns.hi')"
                  :icon="msCheck"
                />
              </td>
              <td class="text-center">
                <StatusChip
                  v-if="result.forced"
                  :label="t('bazarr.modal.columns.forced')"
                  :icon="msCheck"
                />
              </td>
              <td class="num" :data-label="t('bazarr.modal.columns.score')">
                {{ result.score ?? '' }}
              </td>
              <td class="hb-cell-wide bazarr-result__release" :title="result.release">
                {{ result.release }}
              </td>
              <td class="text-muted">{{ result.uploader ?? '' }}</td>
              <td class="hb-cell-actions text-end">
                <v-btn
                  v-write="bazarrWrite"
                  size="small"
                  color="primary"
                  variant="flat"
                  :prepend-icon="msDownload"
                  :loading="downloading === index"
                  :disabled="downloading !== null"
                  data-test="bazarr-download"
                  @click="download(result, index)"
                  >{{ t('bazarr.modal.download') }}</v-btn
                >
              </td>
            </tr>
          </tbody>
        </v-table>
      </v-card>
    </template>
    <template #actions>
      <v-btn variant="outlined" @click="open = false">{{ t('common.action.close') }}</v-btn>
    </template>
  </ResponsiveDialog>
</template>

<style scoped>
.bazarr-result__release {
  max-width: 260px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
