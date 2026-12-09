<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Accueil de Bazarr (`bazarr/index.html.twig`, route n° 15) : films et
// épisodes recherchés, fournisseurs actifs, rangée des sous-titres les plus
// manquants (affiche, titre, recherche automatique ; une série mène à ses
// épisodes).
import { useQuery } from '@tanstack/vue-query';
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useNotifyStore } from '../../../app/stores/notify';
import { posterUrl } from '../../movies/movie-display';
import BazarrPage from '../BazarrPage.vue';
import { bazarrApi, bazarrKeys } from '../bazarr-api';
import StatTile from '../../../components/ds/StatTile.vue';
import StatusChip from '../../../components/ds/StatusChip.vue';
import SubPageHead from '../../../components/ds/SubPageHead.vue';
import ScrollRow from '../../../components/ScrollRow.vue';

const { t } = useI18n();
const notify = useNotifyStore();
const overview = useQuery({
  queryKey: bazarrKeys.overview,
  queryFn: ({ signal }) => bazarrApi.overview(signal),
  retry: false,
});
const running = ref<string | null>(null);
async function auto(kind: 'movie' | 'series', id: number): Promise<void> {
  running.value = `${kind}-${id}`;
  try {
    await bazarrApi.auto(kind, id);
    notify.success('bazarr.auto.started');
  } catch {
    notify.error('bazarr.modal.error');
  } finally {
    running.value = null;
  }
}
const TILES = [
  ['movies', 'bazarr.stat.movies_wanted', 'primary'],
  ['episodes', 'bazarr.stat.episodes_wanted', 'info'],
  ['providers', 'bazarr.stat.providers', 'success'],
] as const;
</script>

<template>
  <BazarrPage
    :loading="overview.isPending.value"
    :error="overview.isError.value"
    :warming="overview.data.value?.state === 'warming'"
    @reload="overview.refetch()"
  >
    <template v-if="overview.data.value">
      <div class="bazarr-tiles mb-4">
        <StatTile
          v-for="[key, label, color] in TILES"
          :key="key"
          :value="overview.data.value.counts[key]"
          :label="t(label)"
          :color="color"
          :data-test="`bazarr-tile-${key}`"
        />
      </div>
      <!-- Rangée des plus manquants (section d'affiches, design/cinema/DESIGN.md
           §4 bis, sur Découvrir) : en-tête de sous-page et liens vers les grilles. -->
      <SubPageHead :title="t('bazarr.landing.most_missing_title')">
        <v-btn variant="outlined" :to="{ name: 'bazarr-movies' }">{{
          t('bazarr.landing.view_movies')
        }}</v-btn>
        <v-btn variant="outlined" :to="{ name: 'bazarr-series' }">{{
          t('bazarr.landing.view_series')
        }}</v-btn>
      </SubPageHead>
      <p
        v-if="overview.data.value.mostMissing.length === 0"
        class="hb-list-card hb-list-card__empty"
      >
        {{ t('bazarr.landing.empty') }}
      </p>
      <ScrollRow v-else item-width="190px">
        <div
          v-for="item in overview.data.value.mostMissing"
          :key="`${item.kind}-${item.id}`"
          class="bazarr-row__item"
          data-test="bazarr-missing"
        >
          <div class="bazarr-row__poster">
            <img
              v-if="posterUrl(item.poster, 'w185')"
              :src="posterUrl(item.poster, 'w185') ?? ''"
              :alt="item.title"
              loading="lazy"
            />
            <div v-else class="bazarr-row__no-poster text-body-small">{{ item.title }}</div>
            <StatusChip
              overlay
              color="warning"
              :label="t('bazarr.badge.missing_count', { count: item.missingCount })"
              class="bazarr-row__chip"
            />
          </div>
          <router-link
            v-if="item.kind === 'series'"
            :to="{ name: 'bazarr-series-detail', params: { seriesId: item.id } }"
            class="bazarr-row__title bazarr-row__title--link text-truncate"
            >{{ item.title }}</router-link
          >
          <div v-else class="bazarr-row__title text-truncate">{{ item.title }}</div>
          <div class="bazarr-row__year num">{{ item.year ?? '' }}</div>
          <v-btn
            v-write
            block
            size="small"
            variant="outlined"
            class="mt-2"
            :loading="running === `${item.kind}-${item.id}`"
            data-test="bazarr-auto"
            @click="auto(item.kind, item.id)"
            >{{ t('bazarr.auto.button') }}</v-btn
          >
        </div>
      </ScrollRow>
    </template>
  </BazarrPage>
</template>

<style scoped>
.bazarr-tiles {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 12px;
}
/* Affiche de rangée : 2:3 au rayon 16 (design/cinema/DESIGN.md §5), badge
   d'état clair en haut à gauche. */
.bazarr-row__poster {
  position: relative;
  aspect-ratio: 2 / 3;
  border-radius: var(--hb-radius-tile);
  overflow: hidden;
  background: rgb(var(--v-theme-surface-alt));
}
.bazarr-row__poster img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.bazarr-row__no-poster {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  padding: 8px;
  text-align: center;
}
.bazarr-row__chip {
  position: absolute;
  top: 8px;
  left: 8px;
}
.bazarr-row__title {
  display: block;
  margin-top: 8px;
  font-family: var(--hb-font-heading);
  font-size: 14px;
  font-weight: 600;
}
.bazarr-row__title--link {
  color: inherit;
  text-decoration: none;
}
.bazarr-row__title--link:hover {
  text-decoration: underline;
}
.bazarr-row__year {
  color: rgb(var(--v-theme-muted));
  font-size: 12px;
}
</style>
