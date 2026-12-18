<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Lectures en cours (`_now_playing`) : résumé (flux, Direct Play, Direct
// Stream, transcodages, bande passante), erreur du service, cartes ; en mode
// `compact` (cartes de l'accueil, design/cinema/DESIGN.md §4 « En cours de
// lecture »), une ligne de résumé puis, par lecture, l'affiche 64 × 96, le
// titre, utilisateur · appareil · décision · débit et un rail de progression,
// autant de lectures que la case en contient (`v-fit`). En mode `tile`
// (taille S de l'accueil sur mobile, ticket #587) : le nombre de lectures en
// gros et, s'il y en a, le nombre de transcodages.
import type { Activity, ActivityServiceId, ActivitySession } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { vFit } from '../../app/fit';
import EmptyState from '../../components/EmptyState.vue';
import MetaLine from '../../components/ds/MetaLine.vue';
import SessionCard from './SessionCard.vue';
import { activitySummary } from './activity-api';

const props = defineProps<{
  activity: Activity | undefined;
  service: ActivityServiceId;
  emptyKey: string;
  compact?: boolean;
  /** Avec `compact`, case d'une rangée : sans ligne de résumé, affiche de 52 × 78. */
  dense?: boolean;
  /** Avec `compact`, taille S sur mobile : nombre de lectures et de transcodages seuls. */
  tile?: boolean;
  /** Titre de la section (« En cours de lecture »), suivi du résumé en chiffres tabulaires. */
  title?: string | undefined;
  /** Sans `compact`, nombre de cartes au plus (onglet Résumé de la page Activité). */
  limit?: number;
}>();
const emit = defineEmits<{ open: [session: ActivitySession] }>();
const { t } = useI18n();
const errorKey = (error: string) =>
  props.service === 'tautulli'
    ? `dashboard.plex.error.${error}`
    : props.service === 'emby' || props.service === 'jellyfin'
      ? `dashboard.${props.service}.error.${error}`
      : props.service === 'plex'
        ? `activity.plex.error.${error}`
        : `dashboard.plex.error_tracearr.${error}`;
const mbps = (kbps: number) => Math.round((kbps / 1000) * 10) / 10;
function decisionOf(session: ActivitySession): { key: string; color: string } | null {
  switch (session.transcodeDecision) {
    case 'transcode':
      return { key: 'dashboard.plex.decision.transcode', color: 'warning' };
    case 'copy':
      return { key: 'dashboard.plex.decision.direct_stream', color: 'info' };
    case 'direct play':
      return { key: 'dashboard.plex.decision.direct_play', color: 'success' };
    default:
      return null;
  }
}
/** Utilisateur · appareil · décision · débit, sur une ligne. */
const metaOf = (session: ActivitySession) => {
  const decision = decisionOf(session);
  return [
    session.userDisplayName,
    session.player ?? session.device,
    decision ? t(decision.key) : null,
    session.bandwidthKbps > 0 ? `${mbps(session.bandwidthKbps)} ${t('dashboard.plex.mbps')}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
};
const cards = computed(() => {
  const sessions = props.activity?.sessions ?? [];
  return props.limit === undefined ? sessions : sessions.slice(0, props.limit);
});
const titleOf = (session: ActivitySession) =>
  session.grandparentTitle
    ? `${session.grandparentTitle}${session.episodeCode ? ` · ${session.episodeCode}` : ''}`
    : (session.title ?? t('dashboard.plex.unknown_title'));
</script>

<template>
  <div :class="{ 'activity-panel--compact': compact }" data-test="activity-panel">
    <v-progress-linear v-if="activity === undefined" indeterminate color="service" />
    <v-alert
      v-else-if="activity.error"
      type="warning"
      variant="tonal"
      density="compact"
      data-test="activity-error"
      >{{ t(errorKey(activity.error)) }}</v-alert
    >
    <template v-else-if="compact && tile">
      <p
        v-if="activity.sessions.length === 0"
        class="activity-panel__empty text-body-medium text-muted"
      >
        {{ t(emptyKey) }}
      </p>
      <p v-else class="activity-tile" data-test="activity-tile">
        <span class="activity-tile__count"
          ><span class="hb-figure hb-figure--xl" data-test="activity-tile-count">{{
            activity.streamCount
          }}</span>
          {{ t('dashboard.plex.tile.streams', { count: activity.streamCount }) }}</span
        >
        <span
          v-if="activity.transcodeCount > 0"
          class="activity-tile__caption"
          data-test="activity-tile-transcodes"
          >{{ t('dashboard.plex.tile.transcodes', { count: activity.transcodeCount }) }}</span
        >
      </p>
    </template>
    <template v-else-if="compact">
      <MetaLine v-if="!dense" class="mb-2" data-test="activity-summary">
        <span
          ><strong>{{ activity.streamCount }}</strong> {{ t('dashboard.plex.streams') }}</span
        >
        <span v-if="activity.directPlayCount > 0">{{
          t('dashboard.plex.summary.direct_play', { count: activity.directPlayCount })
        }}</span>
        <span v-if="activity.directStreamCount > 0">{{
          t('dashboard.plex.summary.direct_stream', { count: activity.directStreamCount })
        }}</span>
        <span v-if="activity.transcodeCount > 0">{{
          t('dashboard.plex.summary.transcode', { count: activity.transcodeCount })
        }}</span>
        <span v-if="activity.bandwidth"
          >{{ mbps(activity.bandwidth.totalKbps) }} {{ t('dashboard.plex.mbps') }}</span
        >
      </MetaLine>
      <p
        v-if="activity.sessions.length === 0"
        class="activity-panel__empty text-body-medium text-muted"
      >
        {{ t(emptyKey) }}
      </p>
      <div v-else v-fit.floor class="now-rows" :class="{ 'now-rows--dense': dense }">
        <div
          v-for="(session, i) in activity.sessions"
          :key="session.sessionKey ?? i"
          class="now-row"
          data-test="activity-row"
        >
          <button type="button" class="now-row__hit" @click="emit('open', session)">
            <span class="now-row__poster">
              <img v-if="session.poster" :src="session.poster" alt="" loading="lazy" />
            </span>
            <span class="now-row__body">
              <span class="now-row__title" :title="titleOf(session)">{{ titleOf(session) }}</span>
              <span class="now-row__meta">{{ metaOf(session) }}</span>
              <span
                class="now-row__rail"
                role="progressbar"
                :aria-valuenow="Math.round(session.progressPercent)"
                aria-valuemin="0"
                aria-valuemax="100"
                :aria-label="t('dashboard.plex.progress', { title: titleOf(session) })"
                ><span :style="{ width: `${session.progressPercent}%` }"
              /></span>
            </span>
          </button>
        </div>
      </div>
    </template>
    <template v-else>
      <div class="activity-head">
        <h2 v-if="title" class="activity-head__title">{{ title }}</h2>
        <span class="activity-head__summary num" data-test="activity-summary">{{
          activitySummary(activity, t)
        }}</span>
      </div>
      <EmptyState v-if="activity.sessions.length === 0" :title="t(emptyKey)" />
      <div v-else class="activity-grid">
        <SessionCard
          v-for="(session, i) in cards"
          :key="session.sessionKey ?? i"
          :session="session"
          @open="emit('open', session)"
        />
      </div>
    </template>
  </div>
</template>

<style scoped>
/* Compact (carte de l'accueil) : le panneau occupe la hauteur restante de la
   carte, et « aucun flux » s'y centre. */
.activity-panel--compact {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
}
.activity-panel--compact .activity-panel__empty {
  margin-block: auto;
  text-align: center;
}
/* Taille S : chiffre en Sora 40 posé en bas de la case, comme « Place
   récupérable ». */
.activity-tile {
  display: flex;
  flex-direction: column;
  margin: auto 0 0;
}
.activity-tile__count {
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
}
.activity-tile__caption {
  overflow: hidden;
  color: rgb(var(--v-theme-muted));
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.activity-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 12px;
  margin-bottom: 12px;
}
.activity-head__title {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
}
.activity-head__summary {
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
}
.activity-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 420px), 1fr));
  gap: 12px;
}
.now-rows {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.now-row__hit {
  display: flex;
  align-items: center;
  gap: 16px;
  width: 100%;
  padding: 0;
  border: 0;
  border-radius: 10px;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.now-row__hit:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}
.now-row__poster {
  flex: none;
  width: 64px;
  height: 96px;
  overflow: hidden;
  border-radius: 10px;
  background: rgb(var(--v-theme-surface-alt));
}
.now-rows--dense .now-row__poster {
  width: 52px;
  height: 78px;
}
.now-rows--dense .now-row__rail {
  margin-top: 8px;
}
.now-row__poster img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.now-row__body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
}
.now-row__title {
  overflow: hidden;
  font-size: 15px;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.now-row__meta {
  overflow: hidden;
  color: rgb(var(--v-theme-muted));
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.now-row__rail {
  display: block;
  height: 6px;
  margin-top: 12px;
  overflow: hidden;
  border-radius: 999px;
  background: rgb(var(--v-theme-track));
}
.now-row__rail > span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: rgb(var(--v-theme-primary));
}
</style>
