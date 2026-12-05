<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Suivi de lecture d'un utilisateur (lot 8.2), sur sa page Plex ou Emby et sur
// la page d'un utilisateur (admin) : « Reprendre » et « À suivre » en
// rangées, comme les derniers ajouts, puis les séries en pause (commencées,
// pas finies, absentes des deux rangées) : en grille sur grand écran, en
// rangée défilante sur mobile, où la grille s'allongeait sans fin. Un titre
// ouvre l'aperçu rapide de sa fiche.
import type { PausedShow, UserProgress } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import PosterCard from '../../components/ds/PosterCard.vue';
import PosterTile from '../dashboard/cards/PosterTile.vue';
import MediaRow from '../discover/MediaRow.vue';
import type { MediaServerId } from './activity-api';
import { progressSubtitle, progressTitle } from './watch-progress';

const props = defineProps<{ service: MediaServerId; progress: UserProgress }>();
const emit = defineEmits<{ open: [id: string] }>();
const { t } = useI18n();
const { smAndDown } = useDisplay();

const rows = computed(() =>
  [
    { key: 'resume', title: t('watch_progress.resume'), items: props.progress.resume },
    { key: 'next_up', title: t('watch_progress.next_up'), items: props.progress.nextUp },
  ].filter((row) => row.items.length > 0),
);
// Sous une affiche de la grille, la place manque : le nombre d'épisodes restants seul.
const showSubtitle = (show: PausedShow) => t('watch_progress.remaining', { count: show.remaining });
</script>

<template>
  <MediaRow
    v-for="row in rows"
    :key="row.key"
    :title="row.title"
    :data-test="`${service}-progress-${row.key}`"
  >
    <PosterTile
      v-for="item in row.items"
      :key="item.id"
      :title="progressTitle(item)"
      :subtitle="progressSubtitle(item)"
      :poster="item.poster"
      :tv="item.mediaType === 'episode'"
      :progress="item.progressPercent"
      data-test="progress-item"
      @open="emit('open', item.id)"
    />
  </MediaRow>
  <MediaRow
    v-if="progress.paused.length > 0 && smAndDown"
    :title="t('watch_progress.paused')"
    :subtitle="t('watch_progress.paused_hint')"
    :data-test="`${service}-progress-paused`"
  >
    <PosterTile
      v-for="show in progress.paused"
      :key="show.id"
      :title="show.title ?? ''"
      :subtitle="showSubtitle(show)"
      :poster="show.poster"
      tv
      :progress="show.percent"
      data-test="progress-grid-item"
      @open="emit('open', show.id)"
    />
  </MediaRow>
  <section
    v-else-if="progress.paused.length > 0"
    class="mb-8"
    :data-test="`${service}-progress-paused`"
  >
    <h2 class="text-title-medium mb-1">{{ t('watch_progress.paused') }}</h2>
    <p class="text-body-small text-muted mb-3">{{ t('watch_progress.paused_hint') }}</p>
    <div class="progress-grid">
      <PosterCard
        v-for="show in progress.paused"
        :key="show.id"
        :title="show.title ?? ''"
        :subtitle="showSubtitle(show)"
        :image="show.poster"
        :progress="show.percent"
        data-test="progress-grid-item"
        @open="emit('open', show.id)"
      />
    </div>
  </section>
</template>

<style scoped>
.progress-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
  gap: 12px;
}
</style>
