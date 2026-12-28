<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Manquants regroupés par série, dans les modes d'affichage de la page Séries :
// grille ou mur d'affiches (`PosterCard`), liste ou tableau, avec le nombre
// d'épisodes manquants et les saisons concernées. Dans la liste, un clic déplie
// les épisodes sous la série ; ailleurs, il les ouvre dans une fenêtre.
// Recherche de toute la série ou d'un épisode, recherche interactive d'un
// épisode ou d'une saison.
import type { MissingSeries } from '@hubarr/shared';
import { computed, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { vWrite } from '../../app/access';
import { mediaDetailLocation } from '../../app/media-links';
import PosterCard from '../../components/ds/PosterCard.vue';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import { msCheck, msClose, msKeyboardArrowDown, msSearch } from '../../components/symbols';
import { posterUrl } from '../movies/movie-display';
import MissingEpisodeList from './MissingEpisodeList.vue';
import MissingSearchButton from './MissingSearchButton.vue';
import {
  lastMissingAirDate,
  missingSeasons,
  missingSeriesKey,
  missingSummary,
  type MissingViewMode,
} from './missing-series';
import { seriesApi } from './series-api';
import type { MissingSearchState, ReleaseTarget } from './series-detail';

const props = defineProps<{
  slug: string;
  series: readonly MissingSeries[];
  mode: MissingViewMode;
  /** État des recherches d'épisodes (clé : id de l'épisode). */
  states: Record<number, MissingSearchState>;
}>();
const emit = defineEmits<{
  searchEpisode: [id: number];
  interactive: [seriesTitle: string, target: ReleaseTarget];
}>();
const { t } = useI18n();

const countOf = (group: MissingSeries) =>
  t('media.series_missing.count', { count: group.episodes.length });
// Affiche : l'année en tête, la coupure du texte ne touche que les saisons.
const posterLine = (group: MissingSeries) =>
  [group.year, countOf(group), missingSeasons(group)].filter((part) => part !== null).join(' · ');
const searchLabel = (group: MissingSeries) =>
  t('media.series_missing.search_series', { title: group.seriesTitle });

// Liste : séries dépliées.
const expanded = reactive(new Set<string>());
function toggle(key: string): void {
  if (!expanded.delete(key)) expanded.add(key);
}

// Grille, mur et tableau : épisodes de la série choisie dans une fenêtre.
const dialog = ref(false);
const current = ref<MissingSeries | null>(null);
const seriesPage = computed(() =>
  current.value === null || current.value.seriesId === null
    ? null
    : mediaDetailLocation('sonarr', props.slug, current.value.seriesId),
);
function openEpisodes(group: MissingSeries): void {
  current.value = group;
  dialog.value = true;
}

const seriesStates = ref<Record<string, MissingSearchState>>({});
const stateOf = (group: MissingSeries) => seriesStates.value[missingSeriesKey(group)];
/**
 * La recherche d'une série (saisons entières en pack) laisse les épisodes
 * spéciaux de côté : ils sont cherchés à part.
 */
async function searchSeries(group: MissingSeries): Promise<void> {
  const key = missingSeriesKey(group);
  if (seriesStates.value[key] === 'running') return;
  const { seriesId, episodes } = group;
  const apart = episodes.filter((episode) => seriesId === null || episode.seasonNumber === 0);
  seriesStates.value = { ...seriesStates.value, [key]: 'running' };
  try {
    if (seriesId !== null && apart.length < episodes.length)
      await seriesApi.search(props.slug, seriesId);
    if (apart.length > 0)
      await seriesApi.episodeSearch(
        props.slug,
        apart.map((episode) => episode.id),
      );
    seriesStates.value = { ...seriesStates.value, [key]: 'done' };
  } catch {
    seriesStates.value = { ...seriesStates.value, [key]: 'failed' };
  }
}
</script>

<template>
  <div data-test="missing-series-content" :data-view="mode">
    <div
      v-if="mode === 'grid' || mode === 'wall'"
      class="hb-library-grid"
      :class="{ 'hb-library-grid--wall': mode === 'wall' }"
    >
      <PosterCard
        v-for="group in series"
        :key="missingSeriesKey(group)"
        :title="group.seriesTitle"
        :subtitle="posterLine(group)"
        :image="posterUrl(group.poster, mode === 'wall' ? 'w185' : 'w342')"
        :status="{ label: String(group.episodes.length), color: 'error', title: countOf(group) }"
        :compact="mode === 'wall'"
        data-test="missing-series"
        @open="openEpisodes(group)"
      >
        <template #action>
          <button
            v-write
            type="button"
            class="poster-monitor"
            :aria-label="searchLabel(group)"
            :aria-busy="stateOf(group) === 'running'"
            :title="searchLabel(group)"
            data-test="missing-series-search"
            @click="searchSeries(group)"
          >
            <v-progress-circular
              v-if="stateOf(group) === 'running'"
              indeterminate
              size="16"
              width="2"
            />
            <v-icon
              v-else
              :icon="
                stateOf(group) === 'done'
                  ? msCheck
                  : stateOf(group) === 'failed'
                    ? msClose
                    : msSearch
              "
              size="16"
            />
          </button>
        </template>
      </PosterCard>
    </div>

    <ul v-else-if="mode === 'extended'" class="hb-list-card">
      <li
        v-for="group in series"
        :key="missingSeriesKey(group)"
        class="missing-series"
        data-test="missing-series"
      >
        <div
          class="hb-list-card__row hb-list-card__row--clickable"
          data-test="missing-series-row"
          @click="toggle(missingSeriesKey(group))"
        >
          <img
            v-if="posterUrl(group.poster, 'w92')"
            :src="posterUrl(group.poster, 'w92') ?? ''"
            alt=""
            class="missing-series__poster"
            loading="lazy"
          />
          <div v-else class="missing-series__poster" />
          <div class="hb-list-card__main">
            <div class="hb-list-card__title">
              <router-link
                v-if="group.seriesId !== null"
                :to="mediaDetailLocation('sonarr', slug, group.seriesId)"
                class="hb-list-card__link"
                @click.stop
                >{{ group.seriesTitle }}</router-link
              >
              <span v-else class="text-truncate">{{ group.seriesTitle }}</span>
            </div>
            <div class="hb-list-card__line hb-list-card__line--wrap mt-1">
              <span class="num" data-test="missing-series-count">{{ countOf(group) }}</span>
              <span class="num text-truncate">{{ missingSummary(group) }}</span>
            </div>
          </div>
          <div class="hb-list-card__actions">
            <MissingSearchButton
              :state="stateOf(group)"
              :label="searchLabel(group)"
              data-test="missing-series-search"
              @click.stop="searchSeries(group)"
            />
            <v-btn
              :icon="msKeyboardArrowDown"
              variant="text"
              class="missing-series__chevron"
              :class="{ 'missing-series__chevron--open': expanded.has(missingSeriesKey(group)) }"
              :aria-expanded="expanded.has(missingSeriesKey(group))"
              :aria-label="t('media.series_missing.toggle_series', { title: group.seriesTitle })"
              data-test="missing-series-toggle"
              @click.stop="toggle(missingSeriesKey(group))"
            />
          </div>
        </div>
        <MissingEpisodeList
          v-if="expanded.has(missingSeriesKey(group))"
          :series-id="group.seriesId"
          :episodes="group.episodes"
          :states="states"
          @search="emit('searchEpisode', $event)"
          @interactive="emit('interactive', group.seriesTitle, $event)"
        />
      </li>
    </ul>

    <v-card v-else variant="outlined" class="hb-table-card">
      <v-table density="compact" hover>
        <thead>
          <tr>
            <th class="missing-series__thumb-col" />
            <th>{{ t('media.series_missing.col_series') }}</th>
            <th>{{ t('media.series_missing.view_episodes') }}</th>
            <th class="d-none d-sm-table-cell">{{ t('media.series_missing.col_seasons') }}</th>
            <th class="d-none d-sm-table-cell">{{ t('media.series_missing.col_air_date') }}</th>
            <th class="missing-series__search-col" />
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="group in series"
            :key="missingSeriesKey(group)"
            class="missing-series__table-row"
            data-test="missing-series"
            @click="openEpisodes(group)"
          >
            <td>
              <img
                v-if="posterUrl(group.poster, 'w92')"
                :src="posterUrl(group.poster, 'w92') ?? ''"
                alt=""
                class="missing-series__poster missing-series__poster--small"
                loading="lazy"
              />
              <div v-else class="missing-series__poster missing-series__poster--small" />
            </td>
            <td>
              <button
                type="button"
                class="hb-list-card__open font-weight-medium"
                @click.stop="openEpisodes(group)"
              >
                {{ group.seriesTitle }}
              </button>
              <span v-if="group.year !== null" class="num text-muted ml-2">{{ group.year }}</span>
            </td>
            <td :title="countOf(group)">
              <span class="num">{{ group.episodes.length }}</span>
            </td>
            <td class="text-muted d-none d-sm-table-cell">
              <span class="num">{{ missingSeasons(group) }}</span>
            </td>
            <td class="text-muted d-none d-sm-table-cell">
              <span class="num">{{ lastMissingAirDate(group) ?? '—' }}</span>
            </td>
            <td>
              <MissingSearchButton
                :state="stateOf(group)"
                :label="searchLabel(group)"
                data-test="missing-series-search"
                @click.stop="searchSeries(group)"
              />
            </td>
          </tr>
        </tbody>
      </v-table>
    </v-card>

    <ResponsiveDialog
      v-model="dialog"
      :title="current?.seriesTitle ?? ''"
      :max-width="640"
      data-test="missing-series-dialog"
    >
      <template v-if="current">
        <p class="text-muted num mb-2">{{ countOf(current) }} · {{ missingSummary(current) }}</p>
        <MissingEpisodeList
          flush
          :series-id="current.seriesId"
          :episodes="current.episodes"
          :states="states"
          @search="emit('searchEpisode', $event)"
          @interactive="emit('interactive', current.seriesTitle, $event)"
        />
      </template>
      <template v-if="seriesPage" #actions>
        <v-btn variant="text" :to="seriesPage" data-test="missing-series-open">{{
          t('media.series_missing.open_series')
        }}</v-btn>
      </template>
    </ResponsiveDialog>
  </div>
</template>

<style scoped>
.missing-series + .missing-series {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.missing-series__poster {
  flex: none;
  width: 36px;
  height: 54px;
  border-radius: 4px;
  object-fit: cover;
  background: rgb(var(--v-theme-surface-alt));
}
.missing-series__poster--small {
  display: block;
  width: 30px;
  height: 45px;
}
.missing-series__thumb-col {
  width: 48px;
}
.missing-series__search-col {
  width: 64px;
}
.missing-series__table-row {
  cursor: pointer;
}
.missing-series__chevron :deep(.v-icon) {
  transition: transform 0.15s;
}
.missing-series__chevron--open :deep(.v-icon) {
  transform: rotate(180deg);
}
@media (prefers-reduced-motion: reduce) {
  .missing-series__chevron :deep(.v-icon) {
    transition: none;
  }
}
</style>
