<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Lignes de l'historique fusionné (onglets Résumé et Historique de la page
// Activité, fiche d'un utilisateur Tracearr) : affiche 32 × 48, titre (série
// et épisode), puis spectateur · plateforme · date · durée vue, et le nombre
// de sources quand plusieurs ont vu la lecture. Une ligne ouvre son détail.
import type { HubPlay } from '@hubarr/shared';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';
import { durationLabel } from './activity-api';
import { playTitle } from './plays';

defineProps<{ plays: readonly HubPlay[] }>();
const emit = defineEmits<{ open: [play: HubPlay] }>();
const { t } = useI18n();
const format = useFormat();

const meta = (play: HubPlay) =>
  [
    play.userName ?? '—',
    play.platform ?? play.product,
    format.dateTime(play.startedAt * 1000),
    play.watchedMs > 0 ? durationLabel(Math.round(play.watchedMs / 1000)) : null,
  ]
    .filter((part) => part !== null && part !== '')
    .join(' · ');
</script>

<template>
  <ul class="play-rows" data-test="play-rows">
    <li v-for="play in plays" :key="play.id">
      <button
        type="button"
        class="play-rows__row"
        data-test="play-row"
        :data-sources="play.sources.join(',')"
        @click="emit('open', play)"
      >
        <span class="play-rows__poster">
          <img v-if="play.poster" :src="play.poster" alt="" loading="lazy" />
        </span>
        <span class="play-rows__body">
          <span class="play-rows__title text-truncate">{{
            playTitle(play) ?? t('dashboard.plex.unknown_title')
          }}</span>
          <span class="play-rows__meta text-truncate">{{ meta(play) }}</span>
        </span>
        <span
          v-if="play.sources.length > 1"
          class="play-rows__sources num"
          :title="t('activity.history.sources', { count: play.sources.length })"
          >{{ t('activity.history.sources', { count: play.sources.length }) }}</span
        >
      </button>
    </li>
  </ul>
</template>

<style scoped>
.play-rows {
  margin: 0;
  padding: 0;
  list-style: none;
}
.play-rows__row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 64px;
  padding: 8px 16px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}
.play-rows li + li .play-rows__row {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.play-rows__row:hover {
  background: rgba(var(--v-theme-on-surface), 0.04);
}
.play-rows__row:focus-visible {
  outline: var(--hb-focus-ring);
  outline-offset: -3px;
}
.play-rows__poster {
  flex: none;
  width: 32px;
  height: 48px;
  overflow: hidden;
  border-radius: 6px;
  background: rgb(var(--v-theme-surface-alt));
}
.play-rows__poster img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.play-rows__body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
}
.play-rows__title {
  font-size: 0.875rem;
  font-weight: 700;
}
.play-rows__meta {
  color: rgb(var(--v-theme-muted));
  font-size: 0.8125rem;
}
.play-rows__sources {
  flex: none;
  padding: 2px 8px;
  border-radius: var(--hb-radius-pill);
  background: rgb(var(--v-theme-surface-alt));
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
  font-weight: 700;
}
</style>
