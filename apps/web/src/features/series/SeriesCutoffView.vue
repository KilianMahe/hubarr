<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Épisodes sous le seuil de qualité (`media/series_cutoff.html.twig`) : série
// (lien vers sa fiche), épisode, titre, qualité actuelle, date ; 50 par page.
import { keepPreviousData, useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import ArrPager from '../../components/ArrPager.vue';
import EmptyState from '../../components/EmptyState.vue';
import QualityChip from '../../components/ds/QualityChip.vue';
import SubPageHead from '../../components/ds/SubPageHead.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import { useCutoffList } from '../movies/useArrList';
import CutoffFilters from '../movies/CutoffFilters.vue';
import SonarrNav from './SonarrNav.vue';
import { episodeCode } from './library';
import { seriesApi, seriesKeys } from './series-api';
import { mediaDetailLocation } from '../../app/media-links';
import { posterUrl } from '../movies/movie-display';

const { t } = useI18n();
const { slug, query, params, setPage, setProfile, search } = useCutoffList();

const cutoff = useQuery({
  queryKey: computed(() =>
    seriesKeys.page(slug.value, 'cutoff', new URLSearchParams(params.value).toString()),
  ),
  queryFn: ({ signal }) => seriesApi.cutoff(slug.value, params.value, signal),
  placeholderData: keepPreviousData,
  retry: false,
});
const records = computed(() => cutoff.data.value?.records ?? []);
// Profils de qualité de l'instance (filtre, P5c.5).
const config = useQuery({
  queryKey: computed(() => seriesKeys.config(slug.value)),
  queryFn: ({ signal }) => seriesApi.config(slug.value, signal),
  staleTime: 60_000,
  retry: false,
});
const profiles = computed(() => config.data.value?.qualityProfiles ?? []);
const filtered = computed(() => query.value.q !== '' || query.value.profile > 0);
</script>

<template>
  <v-container fluid class="sonarr-page hb-page">
    <ServiceDownBanner service="sonarr" :instance="slug" />
    <SonarrNav />
    <SubPageHead :title="t('media.series_cutoff.title')" :count="cutoff.data.value?.totalRecords" />
    <CutoffFilters
      v-model:search="search"
      :profiles="profiles"
      :profile="query.profile"
      :placeholder="t('media.arr_lists.search_series')"
      @update:profile="setProfile"
    />
    <v-progress-linear v-if="cutoff.isPending.value" indeterminate color="service" />
    <template v-else>
      <EmptyState
        v-if="records.length === 0"
        :title="
          query.q
            ? t('media.arr_lists.no_match', { q: query.q })
            : filtered
              ? t('media.arr_lists.no_match_filters')
              : t('media.series_cutoff.empty')
        "
      />
      <!-- Une ligne par épisode (Cinéma §4 bis) : affiche, série, puis code,
           titre, date et qualité actuelle. -->
      <ul v-else class="hb-list-card">
        <li
          v-for="episode in records"
          :key="episode.id"
          class="hb-list-card__row"
          data-test="cutoff-row"
        >
          <img
            v-if="posterUrl(episode.poster ?? null, 'w92')"
            :src="posterUrl(episode.poster ?? null, 'w92') ?? ''"
            alt=""
            class="sonarr-poster"
            loading="lazy"
            data-test="series-poster"
          />
          <div v-else class="sonarr-poster" />
          <div class="hb-list-card__main">
            <div class="hb-list-card__title">
              <router-link
                v-if="episode.seriesId !== null"
                :to="mediaDetailLocation('sonarr', slug, episode.seriesId)"
                class="sonarr-page__link text-truncate"
                >{{ episode.seriesTitle }}</router-link
              >
              <span v-else class="text-truncate">{{ episode.seriesTitle }}</span>
            </div>
            <div class="hb-list-card__line hb-list-card__line--wrap mt-1">
              <span class="num font-weight-bold">{{
                episodeCode(episode.seasonNumber, episode.episodeNumber)
              }}</span>
              <span v-if="episode.title" class="text-truncate">{{ episode.title }}</span>
              <span class="num">{{ episode.airDate ?? '—' }}</span>
              <QualityChip v-if="episode.quality" :quality="episode.quality" />
            </div>
          </div>
        </li>
      </ul>
      <ArrPager
        :page="query.page"
        :count="records.length"
        :total="cutoff.data.value?.totalRecords ?? 0"
        :page-size="cutoff.data.value?.pageSize ?? 50"
        i18n-prefix="media.series_cutoff"
        pages-summary
        @update:page="setPage"
      />
    </template>
  </v-container>
</template>

<style scoped>
.sonarr-poster {
  flex: none;
  width: 36px;
  height: 54px;
  border-radius: 4px;
  object-fit: cover;
  background: rgb(var(--v-theme-surface-alt));
}
.sonarr-page__link {
  min-width: 0;
  color: inherit;
  text-decoration: none;
}
.sonarr-page__link:hover {
  text-decoration: underline;
}
</style>
