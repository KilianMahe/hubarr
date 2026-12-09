<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Épisodes manquants de l'instance (`media/series_missing.html.twig`) : série
// (lien vers sa fiche), épisode, titre, date de diffusion ; recherche d'un
// épisode (état sur la ligne) ; « Rechercher tous les manquants »
// (`MissingEpisodeSearch`) suivie dans la bannière ; 50 par page.
import type { WantedEpisode } from '@hubarr/shared';
import { msCheck, msClose, msSearch } from '../../components/symbols';
import { keepPreviousData, useQuery } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import ArrPager from '../../components/ArrPager.vue';
import EmptyState from '../../components/EmptyState.vue';
import SubPageHead from '../../components/ds/SubPageHead.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import { useRoutePage } from '../movies/useRoutePage';
import SonarrNav from './SonarrNav.vue';
import { episodeCode } from './library';
import { seriesApi, seriesKeys } from './series-api';
import { mediaDetailLocation } from '../../app/media-links';
import { posterUrl } from '../movies/movie-display';
import { vWrite } from '../../app/access';

const { t } = useI18n();
const { slug, page, setPage } = useRoutePage();

const missing = useQuery({
  queryKey: computed(() => seriesKeys.page(slug.value, 'missing', String(page.value))),
  queryFn: ({ signal }) => seriesApi.missing(slug.value, page.value, signal),
  placeholderData: keepPreviousData,
  retry: false,
});
const records = computed(() => missing.data.value?.records ?? []);

type RowState = 'running' | 'done' | 'failed';
const states = ref<Record<number, RowState>>({});
async function searchEpisode(episode: WantedEpisode): Promise<void> {
  states.value = { ...states.value, [episode.id]: 'running' };
  try {
    await seriesApi.episodeSearch(slug.value, [episode.id]);
    states.value = { ...states.value, [episode.id]: 'done' };
  } catch {
    states.value = { ...states.value, [episode.id]: 'failed' };
  }
}
const STATE_ICONS: Record<RowState, string> = {
  running: msSearch,
  done: msCheck,
  failed: msClose,
};

const banner = ref<{ type: 'info' | 'success' | 'error'; text: string } | null>(null);
const searchingAll = ref(false);
async function searchAll(): Promise<void> {
  searchingAll.value = true;
  banner.value = { type: 'info', text: t('media.series_missing.searching_label') };
  try {
    await seriesApi.missingSearch(slug.value);
    banner.value = { type: 'success', text: t('media.series_missing.search_launched') };
  } catch {
    banner.value = { type: 'error', text: t('media.series_missing.error') };
  } finally {
    searchingAll.value = false;
  }
}
</script>

<template>
  <v-container fluid class="sonarr-page hb-page">
    <ServiceDownBanner service="sonarr" :instance="slug" />
    <SonarrNav />
    <SubPageHead :title="t('media.series_missing.title')" :count="missing.data.value?.totalRecords">
      <v-btn
        v-if="records.length > 0"
        v-write
        :prepend-icon="msSearch"
        color="service"
        variant="flat"
        :loading="searchingAll"
        data-test="search-all-missing"
        @click="searchAll"
        >{{ t('media.series_missing.search_all') }}</v-btn
      >
    </SubPageHead>
    <v-alert
      v-if="banner"
      :type="banner.type"
      variant="tonal"
      density="compact"
      class="mb-3"
      data-test="missing-banner"
      >{{ banner.text }}</v-alert
    >
    <v-progress-linear v-if="missing.isPending.value" indeterminate color="service" />
    <template v-else>
      <EmptyState v-if="records.length === 0" :title="t('media.series_missing.empty')" />
      <!-- Une ligne par épisode (Cinéma §4 bis, comme les manquants de Radarr) :
           affiche, série, puis code, titre et date ; recherche à droite. -->
      <ul v-else class="hb-list-card">
        <li
          v-for="episode in records"
          :key="episode.id"
          class="hb-list-card__row"
          data-test="missing-row"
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
            </div>
          </div>
          <div class="hb-list-card__actions">
            <v-btn
              v-write
              :icon="STATE_ICONS[states[episode.id] ?? 'running']"
              :loading="states[episode.id] === 'running'"
              :color="
                states[episode.id] === 'failed'
                  ? 'error'
                  : states[episode.id] === 'done'
                    ? 'success'
                    : 'service-text'
              "
              variant="text"
              :aria-label="t('media.series_missing.search_title')"
              :title="t('media.series_missing.search_title')"
              data-test="missing-search"
              @click="searchEpisode(episode)"
            />
          </div>
        </li>
      </ul>
      <ArrPager
        :page="page"
        :count="records.length"
        :total="missing.data.value?.totalRecords ?? 0"
        :page-size="missing.data.value?.pageSize ?? 50"
        i18n-prefix="media.series_missing"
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
