<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Sorties du jour (lot 9.2, ticket #430) : films et épisodes qui sortent
// aujourd'hui dans les bibliothèques Radarr et Sonarr (fuseau d'affichage),
// films d'abord puis épisodes par heure de diffusion, dans la rangée
// d'affiches commune (`PosterRow`), comme Tendances de la semaine. Sous
// l'affiche : le titre, puis « Film · Numérique » ou « S01E02 · 21:00 » ; le
// titre de l'épisode reste dans l'infobulle. En haut de l'affiche, l'état de
// téléchargement du calendrier (téléchargé, en cours, manquant, à venir, non
// surveillé) ; en bas, le badge « Vu » (Tracearr) comme dans les autres rangées. Même lecture que « Cette semaine » (aucun appel en
// plus) ; une affiche ouvre l'aperçu rapide, le lien mène au calendrier du jour.
import type { UpcomingItem } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../../app/format';
import { openQuickLook } from '../../../app/overlays';
import { STATUS_COLORS } from '../../../components/ds/status';
import { episodeKey, showEpisodes, useWatched, type WatchedProgress } from '../../activity/watched';
import { dashboardApi, todayReleases, upcomingRef } from '../dashboard-api';
import PosterRow from './PosterRow.vue';
import PosterTile from './PosterTile.vue';

const { t } = useI18n();
const format = useFormat();
const query = useQuery({
  // Même clé que « Cette semaine » : une seule lecture pour les deux.
  queryKey: ['dashboard', 'upcoming'],
  queryFn: ({ signal }) => dashboardApi.upcoming(signal),
  staleTime: 45_000,
  retry: false,
});
const items = computed(() => todayReleases(query.data.value));
const empty = computed(() =>
  query.data.value && items.value.length === 0 ? t('dashboard.today.empty') : null,
);

/** Sous la tuile : type et sortie d'un film, code et heure d'un épisode. */
function subtitle(item: UpcomingItem): string {
  if (item.type === 'movie')
    return [
      t('dashboard.type.film'),
      item.releaseKind ? t(`dashboard.release_badge.${item.releaseKind}`) : null,
    ]
      .filter(Boolean)
      .join(' · ');
  return [item.episodeCode, item.at ? format.time(item.at) : null].filter(Boolean).join(' · ');
}

// « Vu » (Tracearr) : le film par son ID TMDB, l'épisode par son code.
const watched = useWatched();
function watchedOf(item: UpcomingItem): WatchedProgress | null {
  if (item.type === 'movie')
    return item.tmdbId !== null && watched.value.movies.has(item.tmdbId) ? { kind: 'all' } : null;
  const code = /^S(\d+)E(\d+)/i.exec(item.episodeCode ?? '');
  if (!code) return null;
  const episodes = showEpisodes(watched.value, { tvdbId: item.tvdbId, tmdbId: item.tmdbId });
  return episodes?.has(episodeKey(Number(code[1]), Number(code[2]))) ? { kind: 'all' } : null;
}

const status = (item: UpcomingItem) => ({
  color: STATUS_COLORS[item.downloadStatus],
  label: t(`calendar.status.${item.downloadStatus}`),
});

function open(item: UpcomingItem): void {
  const ref = upcomingRef(item);
  if (ref !== null) openQuickLook(ref);
}
</script>

<template>
  <PosterRow
    v-if="query.data.value?.available !== false"
    :title="t('dashboard.today.title')"
    :to="
      query.data.value ? { name: 'calendar', query: { date: query.data.value.today } } : undefined
    "
    :link-label="t('dashboard.upcoming.calendar_cta')"
    :loading="query.isPending.value"
    :empty="empty"
    empty-test="today-empty"
    data-test="card-today"
  >
    <PosterTile
      v-for="item in items"
      :key="`${item.type}-${item.slug}-${item.id}-${item.episodeCode}`"
      :title="item.title"
      :subtitle="subtitle(item)"
      :detail="item.type === 'episode' ? item.episodeTitle : null"
      :poster="item.poster"
      :tv="item.type !== 'movie'"
      :watched="watchedOf(item)"
      :status="status(item)"
      data-test="today-item"
      @open="open(item)"
    />
  </PosterRow>
</template>
