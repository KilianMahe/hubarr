<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Épisodes manquants d'une série : code, titre, date de diffusion et recherche
// de l'épisode, automatique ou interactive, groupés par saison (recherche
// interactive de la saison, pour choisir un pack). Sous la ligne de la série (liste) ou dans sa fenêtre (`flush`).
import type { MissingSeries } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { vWrite } from '../../app/access';
import { msManageSearch } from '../../components/symbols';
import MissingSearchButton from './MissingSearchButton.vue';
import { episodeCode } from './library';
import { episodesBySeason } from './missing-series';
import {
  episodeTarget,
  seasonLabel,
  type MissingSearchState,
  type ReleaseTarget,
} from './series-detail';

const props = defineProps<{
  /** Série dans Sonarr ; `null` : pas de recherche par saison. */
  seriesId: number | null;
  episodes: MissingSeries['episodes'];
  /** État des recherches d'épisodes (clé : id de l'épisode). */
  states: Record<number, MissingSearchState>;
  /** Sans le retrait qui aligne les épisodes sur la ligne de la série. */
  flush?: boolean;
}>();
const emit = defineEmits<{ search: [id: number]; interactive: [target: ReleaseTarget] }>();
const { t } = useI18n();

const seasons = computed(() => episodesBySeason(props.episodes));
function searchSeason(season: number): void {
  if (props.seriesId !== null)
    emit('interactive', { kind: 'season', seriesId: props.seriesId, season });
}
</script>

<template>
  <ul class="missing-episodes" :class="{ 'missing-episodes--flush': flush }">
    <template v-for="group in seasons" :key="group.season">
      <li class="missing-episodes__row" data-test="missing-series-season">
        <span class="missing-episodes__season">{{ seasonLabel(t, group.season) }}</span>
        <v-btn
          v-if="seriesId !== null"
          v-write
          :icon="msManageSearch"
          color="service-text"
          variant="text"
          :aria-label="`${t('media.series.detail.season_interactive_search')} ${group.season}`"
          :title="`${t('media.series.detail.season_interactive_search')} ${group.season}`"
          data-test="missing-season-interactive"
          @click="searchSeason(group.season)"
        />
      </li>
      <li
        v-for="episode in group.episodes"
        :key="episode.id"
        class="missing-episodes__row"
        data-test="missing-series-episode"
      >
        <span class="missing-episodes__code num font-weight-bold">{{
          episodeCode(episode.seasonNumber, episode.episodeNumber)
        }}</span>
        <div class="missing-episodes__text">
          <span class="text-truncate">{{ episode.title ?? '—' }}</span>
          <span class="missing-episodes__date num">{{ episode.airDate ?? '—' }}</span>
        </div>
        <div class="missing-episodes__actions">
          <MissingSearchButton
            :state="states[episode.id]"
            :label="t('media.series_missing.search_title')"
            data-test="missing-search"
            @click="emit('search', episode.id)"
          />
          <v-btn
            v-write
            :icon="msManageSearch"
            color="service-text"
            variant="text"
            :aria-label="t('media.series.detail.interactive_search')"
            :title="t('media.series.detail.interactive_search')"
            data-test="missing-interactive"
            @click="emit('interactive', episodeTarget(episode))"
          />
        </div>
      </li>
    </template>
  </ul>
</template>

<style scoped>
.missing-episodes {
  margin: 0;
  padding: 0;
  list-style: none;
}
/* Sous la ligne d'une série : retrait de l'affiche sur PC, recherches alignées
   sur les boutons de la série. */
.missing-episodes__row {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 48px;
  padding: 2px 6px 2px 16px;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  font-size: var(--hb-text-secondary);
}
.missing-episodes__season {
  flex: 1 1 auto;
  color: rgb(var(--v-theme-muted));
  font-weight: 600;
}
.missing-episodes__actions {
  display: flex;
  flex: none;
}
.missing-episodes__code {
  flex: none;
  min-width: 52px;
}
.missing-episodes__text {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
}
.missing-episodes__date {
  flex: none;
  color: rgb(var(--v-theme-muted));
}
@media (min-width: 960px) {
  .missing-episodes__row {
    padding: 2px 10px 2px 68px;
  }
  .missing-episodes__text {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
}
.missing-episodes--flush .missing-episodes__row {
  padding-inline: 0;
}
.missing-episodes--flush .missing-episodes__row:first-child {
  border-top: 0;
}
</style>
