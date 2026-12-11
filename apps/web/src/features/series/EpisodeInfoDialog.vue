<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Informations d'un épisode, ouvertes au clic sur sa ligne dans la fiche série :
// code et titre, diffusion, état, résumé, puis le fichier (chemin complet,
// copiable, qualité, vidéo, audio, langues, sous-titres, taille, groupe,
// formats personnalisés et date d'ajout), et la page de la release sur
// l'indexeur (historique de l'épisode, lu à l'ouverture, #407). Bottom sheet
// sur mobile.
import type { Episode, EpisodeFile } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';
import { useNotifyStore } from '../../app/stores/notify';
import ReleasePageLink from '../../components/ReleasePageLink.vue';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import { releasePage } from '../../components/release-page';
import { msCheckCircleFill, msContentCopy } from '../../components/symbols';
import { episodeCode } from './library';
import { episodeInfoRows, type EpisodeInfoKey } from './series-detail';
import { seriesApi, seriesKeys } from './series-api';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{
  slug: string;
  episode: Episode | null;
  file: EpisodeFile | undefined;
  status: { color: string; label: string } | null;
  watched: boolean;
}>();
const { t } = useI18n();
const format = useFormat();
const notify = useNotifyStore();

const title = computed(() => {
  const episode = props.episode;
  if (episode === null) return '';
  const code = episodeCode(episode.seasonNumber, episode.episodeNumber);
  return episode.title ? `${code} · ${episode.title}` : code;
});
const rows = computed(() => (props.file ? episodeInfoRows(props.file) : []));
const history = useQuery({
  queryKey: computed(() => [
    ...seriesKeys.seriesSection(props.slug, props.episode?.seriesId ?? 0, 'history'),
    props.episode?.id ?? 0,
  ]),
  queryFn: ({ signal }) => {
    const episode = props.episode;
    const seriesId = episode?.seriesId ?? null;
    if (episode === null || seriesId === null) return Promise.resolve([]);
    return seriesApi.episodeHistory(props.slug, seriesId, episode.id, signal);
  },
  enabled: () =>
    open.value && props.file !== undefined && (props.episode?.seriesId ?? null) !== null,
});
const release = computed(() => (props.file ? releasePage(history.data.value ?? []) : null));
const path = computed(() => rows.value.find((row) => row.key === 'path')?.text ?? null);
const label = (key: EpisodeInfoKey) => t(`media.series.detail.episode_dialog.${key}`);
const signed = (score: number) => (score > 0 ? `+${score}` : String(score));

async function copyPath(): Promise<void> {
  if (path.value === null) return;
  try {
    await navigator.clipboard.writeText(path.value);
    notify.success('common.labels.copied', undefined, { history: false });
  } catch {
    notify.error('error.generic.message');
  }
}
</script>

<template>
  <ResponsiveDialog v-model="open" :title="title" :max-width="640">
    <div v-if="episode" class="d-flex flex-column ga-3" data-test="episode-info">
      <div class="d-flex flex-wrap align-center ga-2 text-body-medium">
        <v-chip v-if="status" :color="status.color" size="small" variant="tonal" label>{{
          status.label
        }}</v-chip>
        <span v-if="episode.airDateUtc || episode.airDate">{{
          t('media.series.detail.episode_dialog.aired', {
            date: format.date(episode.airDateUtc ?? episode.airDate),
          })
        }}</span>
        <span v-if="episode.runtime" class="text-muted">{{
          t('media.series.detail.episode_dialog.runtime_minutes', { minutes: episode.runtime })
        }}</span>
        <span v-if="watched" class="d-inline-flex align-center ga-1 text-success font-weight-medium"
          ><v-icon :icon="msCheckCircleFill" size="16" />{{ t('activity.watched.all') }}</span
        >
      </div>
      <p v-if="episode.overview" class="text-body-medium" data-test="episode-info-overview">
        {{ episode.overview }}
      </p>
      <div class="text-label-large">{{ t('media.series.detail.episode_dialog.file') }}</div>
      <dl v-if="rows.length > 0" class="episode-info__rows" data-test="episode-info-file">
        <template v-for="row in rows" :key="row.key">
          <dt class="text-muted">{{ label(row.key) }}</dt>
          <dd :data-test="`episode-info-${row.key}`">
            <span v-if="row.key === 'path'" class="episode-info__path">
              <code class="text-body-small">{{ row.text }}</code>
              <v-btn
                :icon="msContentCopy"
                variant="text"
                size="x-small"
                :aria-label="t('media.series.detail.episode_dialog.copy_path')"
                :title="t('media.series.detail.episode_dialog.copy_path')"
                data-test="episode-info-copy"
                @click="copyPath"
              />
            </span>
            <template v-else-if="row.chips">
              <v-chip
                v-for="chip in row.chips"
                :key="chip"
                size="x-small"
                variant="tonal"
                label
                class="mr-1"
                >{{ chip }}</v-chip
              >
              <span
                v-if="row.score !== undefined"
                class="text-body-small font-weight-medium"
                :class="row.score > 0 ? 'text-success' : 'text-error'"
                >{{ signed(row.score) }}</span
              >
            </template>
            <template v-else-if="row.bytes !== undefined">{{ format.bytes(row.bytes) }}</template>
            <template v-else-if="row.key === 'added'">{{ format.dateTime(row.text) }}</template>
            <template v-else>{{ row.text }}</template>
          </dd>
        </template>
        <template v-if="release">
          <dt class="text-muted">{{ t('media.release_page.label') }}</dt>
          <dd data-test="episode-info-release"><ReleasePageLink :page="release" /></dd>
        </template>
      </dl>
      <p v-else class="text-body-medium text-muted">
        {{ t('media.series.detail.episode_dialog.no_file') }}
      </p>
    </div>
  </ResponsiveDialog>
</template>

<style scoped>
.episode-info__rows {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 6px 12px;
  margin: 0;
  font-size: 0.85rem;
}
.episode-info__rows dd {
  margin: 0;
  min-width: 0;
  overflow-wrap: anywhere;
}
.episode-info__path {
  display: inline-flex;
  align-items: flex-start;
  gap: 2px;
}
.episode-info__path code {
  padding-top: 4px;
  word-break: break-all;
}
</style>
