<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Recherche interactive de Radarr et Sonarr : `ReleaseList` avec les colonnes
// indexeur, qualité, score, formats, taille, seeds, langues et âge. Le score
// détaille les formats personnalisés du profil ; les premiers formats
// s'affichent en puces, les suivants se résument en « +N ».
import type { ArrRelease } from '@hubarr/shared';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../app/format';
import ReleaseList from './ReleaseList.vue';
import { ARR_RELEASE_SORT, type GrabState, type ReleaseColumn } from './release-sort';

defineProps<{
  releases: ArrRelease[];
  /** État du grab de chaque release (clé : guid). */
  grabs: Record<string, GrabState>;
  /** Étiquette par release (clé : guid), affichée près du titre : saison ou épisodes (Sonarr). */
  labels?: Record<string, string>;
}>();
const emit = defineEmits<{ grab: [release: ArrRelease] }>();
const { t } = useI18n();
const format = useFormat();

/** Nombre de formats affichés en puces ; les suivants se résument en « +N ». */
const VISIBLE_FORMATS = 2;

const COLUMNS: ReleaseColumn<ArrRelease>[] = [
  { id: 'indexer', label: 'media.films.detail.indexer_col', sort: ARR_RELEASE_SORT.indexer },
  { id: 'quality', label: 'media.films.detail.quality_col', sort: ARR_RELEASE_SORT.quality },
  {
    id: 'score',
    label: 'media.films.detail.score_col',
    end: true,
    sort: ARR_RELEASE_SORT.score,
    descendingFirst: true,
  },
  { id: 'formats', label: 'media.films.detail.formats_col' },
  {
    id: 'size',
    label: 'media.films.detail.size_col',
    end: true,
    sort: ARR_RELEASE_SORT.size,
    descendingFirst: true,
  },
  {
    id: 'seeders',
    label: 'media.films.detail.seeds_col',
    end: true,
    sort: ARR_RELEASE_SORT.seeders,
    descendingFirst: true,
  },
  { id: 'langs', label: 'media.films.detail.langs_col' },
  { id: 'age', label: 'media.films.detail.age_col', end: true, sort: ARR_RELEASE_SORT.age },
];

function detailTip(detail: { name: string; score: number }): string {
  return `${detail.name}: ${detail.score >= 0 ? '+' : ''}${detail.score}`;
}
function scoreTip(release: ArrRelease): string {
  return (
    release.scoreDetails.map(detailTip).join('\n') || t('media.films.detail.no_release_for_grab')
  );
}
function scoreClass(score: number): string {
  if (score > 0) return 'text-success font-weight-medium';
  return score < 0 ? 'text-error' : 'text-muted';
}
function hiddenFormatsTip(release: ArrRelease): string {
  return release.scoreDetails.slice(VISIBLE_FORMATS).map(detailTip).join('\n');
}
function seeds(release: ArrRelease): string {
  if (release.protocol !== 'torrent') return 'usenet';
  return release.seeders === null ? '—' : String(release.seeders);
}
const approved = (release: ArrRelease) => release.approved;
const rejections = (release: ArrRelease) => release.rejections;
</script>

<template>
  <ReleaseList
    :releases="releases"
    :columns="COLUMNS"
    :grabs="grabs"
    :approved="approved"
    :rejections="rejections"
    @grab="(release) => emit('grab', release)"
  >
    <template #label="{ release }">
      <v-chip
        v-if="labels?.[release.guid]"
        size="x-small"
        label
        variant="outlined"
        class="ml-1"
        data-test="release-label"
        >{{ labels[release.guid] }}</v-chip
      >
    </template>
    <template #cell-indexer="{ release }">
      <span class="text-muted">{{ release.indexer }}</span>
    </template>
    <template #cell-quality="{ release }">
      <v-chip size="x-small" variant="tonal" color="info">{{ release.quality }}</v-chip>
    </template>
    <template #cell-score="{ release }">
      <span :class="scoreClass(release.customFormatScore)" :title="scoreTip(release)">{{
        release.customFormatScore
      }}</span>
    </template>
    <template #cell-formats="{ release }">
      <v-chip
        v-for="detail in release.scoreDetails.slice(0, VISIBLE_FORMATS)"
        :key="detail.name"
        size="x-small"
        variant="tonal"
        class="mr-1"
        :title="detailTip(detail)"
        >{{ detail.name }}</v-chip
      >
      <v-chip
        v-if="release.scoreDetails.length > VISIBLE_FORMATS"
        size="x-small"
        variant="outlined"
        :title="hiddenFormatsTip(release)"
        data-test="release-more-formats"
        >+{{ release.scoreDetails.length - VISIBLE_FORMATS }}</v-chip
      >
      <span v-if="release.scoreDetails.length === 0" class="text-muted">—</span>
    </template>
    <template #cell-size="{ release }">
      <span class="text-muted">{{ format.bytes(release.sizeMb * 1_048_576) }}</span>
    </template>
    <template #cell-seeders="{ release }">
      <span :class="release.protocol === 'torrent' ? 'text-success' : 'text-muted'">{{
        seeds(release)
      }}</span>
    </template>
    <template #cell-langs="{ release }">{{ release.languages.join(', ') || '—' }}</template>
    <template #cell-age="{ release }">
      <span class="text-muted">{{ t('profile.stats.days_short', { count: release.age }) }}</span>
    </template>
    <template #meta="{ release }">
      <v-chip size="x-small" variant="tonal" color="info">{{ release.quality }}</v-chip>
      <v-chip
        v-if="labels?.[release.guid]"
        size="x-small"
        label
        variant="outlined"
        data-test="release-label"
        >{{ labels[release.guid] }}</v-chip
      >
      <span>{{ release.indexer }}</span>
      <span>· {{ format.bytes(release.sizeMb * 1_048_576) }}</span>
      <span>· {{ seeds(release) }}</span>
      <span>· {{ t('profile.stats.days_short', { count: release.age }) }}</span>
      <span :class="scoreClass(release.customFormatScore)">· {{ release.customFormatScore }}</span>
    </template>
  </ReleaseList>
</template>
