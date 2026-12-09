<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte d'un artiste (grille de la page Musique, lot 35), sur `PosterCard`
// carrée : point d'état et pistes présentes / attendues, nombre d'albums en
// sous-titre, barre de progression des pistes. Un clic ouvre la fiche ; le
// marque-page bascule le suivi.
import type { MusicArtist } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { pageReadOnly } from '../../app/access';
import PosterCard from '../../components/ds/PosterCard.vue';
import { msBookmark, msBookmarkFill } from '../../components/symbols';
import { musicImageUrl } from './music-api';
import { MUSIC_STATE_COLORS, artistState } from './music';

const props = defineProps<{ artist: MusicArtist; slug: string }>();
const emit = defineEmits<{ open: []; monitor: [] }>();
const { t } = useI18n();

const state = computed(() => artistState(props.artist));
const status = computed(() => ({
  label:
    props.artist.trackCount > 0
      ? `${props.artist.trackFileCount}/${props.artist.trackCount}`
      : t(`music.state.${state.value}`),
  color: MUSIC_STATE_COLORS[state.value],
  title: t(`music.state.${state.value}`),
}));
const progress = computed(() =>
  props.artist.trackCount > 0
    ? Math.round((props.artist.trackFileCount / props.artist.trackCount) * 100)
    : null,
);
const image = computed(() =>
  musicImageUrl(props.slug, 'artist', props.artist.id, props.artist.poster, 250),
);
const monitorLabel = computed(() =>
  t(props.artist.monitored ? 'music.actions.unmonitor' : 'music.actions.monitor'),
);
</script>

<template>
  <PosterCard
    :title="artist.name"
    :subtitle="t('music.albums_count', { count: artist.albumCount })"
    :image="image"
    :status="status"
    :progress="progress"
    square
    data-test="artist-card"
    @open="emit('open')"
  >
    <template #action>
      <component
        :is="pageReadOnly ? 'span' : 'button'"
        class="poster-monitor"
        :type="pageReadOnly ? undefined : 'button'"
        :aria-pressed="pageReadOnly ? undefined : artist.monitored"
        :aria-label="monitorLabel"
        :title="monitorLabel"
        data-test="artist-card-monitor"
        @click="!pageReadOnly && emit('monitor')"
      >
        <v-icon :icon="artist.monitored ? msBookmarkFill : msBookmark" size="16" />
      </component>
    </template>
  </PosterCard>
</template>
