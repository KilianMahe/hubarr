<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Temps de lecture par genre d'une période (#578) : les six genres les plus
// lus selon BookOrbit (chaque livre compte sous son genre principal), une
// ligne de progression par genre (part du temps total), avec sa durée et ses
// principaux auteurs ; les autres genres sont résumés en une ligne. Un genre
// ou un auteur sans nom est affiché « Sans genre » / « Sans auteur ».
// Partagé avec « Mon Audiobookshelf » (#619), qui ne compte que de l'écoute.
import type { BookorbitPeriodStats } from '@hubarr/shared';
import { useI18n } from 'vue-i18n';
import MetaLine from '../../components/ds/MetaLine.vue';
import ProgressRow from '../../components/ds/ProgressRow.vue';
import { durationLabel } from './activity-api';
import { share } from './reading-stats';

const props = defineProps<{ genres: BookorbitPeriodStats['genres'] }>();
const { t } = useI18n();

type Genre = BookorbitPeriodStats['genres']['items'][number];
const authors = (genre: Genre) =>
  genre.authors.map(
    (author) =>
      `${author.name ?? t('activity.reading.genres.no_author')} ${durationLabel(author.seconds)}`,
  );
const percent = (seconds: number) => share(seconds, props.genres.totalSeconds);
</script>

<template>
  <p
    v-if="genres.items.length === 0"
    class="text-center text-muted py-6"
    data-test="reading-genres-empty"
  >
    {{ t('activity.reading.genres.empty') }}
  </p>
  <ul v-else class="reading-genres" data-test="reading-genres">
    <li
      v-for="(genre, index) in genres.items"
      :key="genre.name ?? `none-${index}`"
      data-test="reading-genre"
    >
      <div class="d-flex align-baseline ga-2 mb-1">
        <span class="text-body-medium font-weight-medium text-truncate">{{
          genre.name ?? t('activity.reading.genres.no_genre')
        }}</span>
        <v-spacer />
        <span class="text-body-small text-muted text-no-wrap reading-genres__value">{{
          durationLabel(genre.seconds)
        }}</span>
      </div>
      <ProgressRow :value="percent(genre.seconds)" color="primary">
        <span v-for="author in authors(genre)" :key="author">{{ author }}</span>
        <span v-if="genre.moreAuthors > 0">{{
          t('activity.reading.genres.more_authors', { count: genre.moreAuthors })
        }}</span>
      </ProgressRow>
    </li>
    <li v-if="genres.moreGenres > 0" data-test="reading-genres-more">
      <MetaLine>
        <span>{{ t('activity.reading.genres.more', { count: genres.moreGenres }) }}</span>
        <span class="reading-genres__value">{{ durationLabel(genres.moreGenresSeconds) }}</span>
      </MetaLine>
    </li>
  </ul>
</template>

<style scoped>
.reading-genres {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.reading-genres__value {
  font-variant-numeric: tabular-nums;
}
</style>
