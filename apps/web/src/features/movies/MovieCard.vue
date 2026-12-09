<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte d'affiche d'un film (vues grille et mur), sur `PosterCard` : puce de
// statut en clair, qualité, titre et année (P5b.1 F3) ; badge de sous-titres
// Bazarr et « Vu » (Tracearr, lot 7) en bas à gauche. Un clic ouvre la fiche ; le marque-page bascule le
// suivi (`hover-monitor-btn-film`). Sous-titre : année, plus qualité ou état sur mobile.
import type { MovieLibraryItem } from '@hubarr/shared';
import { msBookmark, msBookmarkFill } from '../../components/symbols';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import PosterCard from '../../components/ds/PosterCard.vue';
import WatchedBadge from '../activity/WatchedBadge.vue';
import SubtitleBadge from '../bazarr/SubtitleBadge.vue';
import type { SubtitleBadgeStatus } from '../bazarr/bazarr-api';
import { STATUS_COLORS, displayStatusOf, posterSubtitle, statusLabelKey } from './library';
import { posterUrl, statusTitle } from './movie-display';
import { pageReadOnly } from '../../app/access';

const props = defineProps<{
  movie: MovieLibraryItem;
  selectMode: boolean;
  selected: boolean;
  /** Mur d'affiches : pas de légende sous l'affiche. */
  compact?: boolean;
  /** Badge de sous-titres Bazarr (`null` : aucun). */
  subtitle?: SubtitleBadgeStatus;
  /** Vu par l'utilisateur connecté (Tracearr). */
  watched?: boolean;
}>();
const emit = defineEmits<{
  select: [event: MouseEvent | KeyboardEvent];
  open: [];
  monitor: [];
  subtitles: [];
}>();
const { t } = useI18n();
const { smAndDown } = useDisplay();

const status = computed(() => {
  const value = displayStatusOf(props.movie);
  return {
    label: t(statusLabelKey(value)),
    color: STATUS_COLORS[value],
    title: statusTitle(t, props.movie),
  };
});
// Sous-titre : année, puis qualité ou état sur mobile (`B2-Films`).
const subtitleText = computed(() =>
  posterSubtitle(props.movie, smAndDown.value, status.value.label),
);
const poster = computed(() => posterUrl(props.movie.poster, props.compact ? 'w185' : 'w342'));
const monitorLabel = computed(() =>
  t(props.movie.monitored ? 'media.films.detail.unfollow' : 'media.films.detail.follow'),
);
</script>

<template>
  <PosterCard
    :title="movie.title"
    :subtitle="subtitleText"
    :image="poster"
    :status="status"
    :quality="movie.quality"
    :compact="compact"
    :select-mode="selectMode"
    :selected="selected"
    @open="emit('open')"
    @select="emit('select', $event)"
  >
    <template v-if="subtitle || watched" #badges>
      <SubtitleBadge
        v-if="subtitle"
        :id="movie.id"
        kind="movie"
        :status="subtitle"
        @search="emit('subtitles')"
      />
      <WatchedBadge v-if="watched" overlay :progress="{ kind: 'all' }" />
    </template>
    <template #action>
      <component
        :is="selectMode || pageReadOnly ? 'span' : 'button'"
        class="poster-monitor"
        :type="selectMode || pageReadOnly ? undefined : 'button'"
        :aria-pressed="selectMode || pageReadOnly ? undefined : movie.monitored"
        :aria-label="monitorLabel"
        :title="monitorLabel"
        data-test="movie-card-monitor"
        @click="!selectMode && !pageReadOnly && emit('monitor')"
      >
        <v-icon :icon="movie.monitored ? msBookmarkFill : msBookmark" size="16" />
      </component>
    </template>
  </PosterCard>
</template>
