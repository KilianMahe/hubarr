<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Détail d'une lecture de l'historique (onglets Résumé et Historique de la
// page Activité, fiche d'un utilisateur Tracearr) : affiche, titre,
// utilisateur (lien vers sa fiche Tracearr), sources qui ont vu la lecture
// (pastilles), serveur, plateforme, lecteur, début et fin, temps regardé,
// progression, « Vu », puis, quand la source les donne, qualité, mode de
// lecture et débit. « Voir la fiche » ouvre l'aperçu rapide du titre (fiche
// TMDB connue, sinon résolue par Tautulli ou Plex).
import { SERVICE_SETTINGS, serviceColor, type HubPlay } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';
import { useHubarrTheme } from '../../app/theme/controller';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import ServiceDot from '../../components/ds/ServiceDot.vue';
import { durationLabel } from './activity-api';
import { useTracearrUserLink } from './activity-hub';
import { playTitle } from './plays';
import { hasMedia, openPlayMedia } from './quick-look';

const props = defineProps<{ play: HubPlay | null }>();
const emit = defineEmits<{ close: [] }>();
const { t } = useI18n();
const format = useFormat();
const theme = useHubarrTheme();
const open = computed({
  get: () => props.play !== null,
  set: (value: boolean) => {
    if (!value) emit('close');
  },
});

const DECISIONS: Record<string, string> = {
  transcode: 'dashboard.plex.decision.transcode',
  copy: 'dashboard.plex.decision.direct_stream',
  'direct play': 'dashboard.plex.decision.direct_play',
};
const decision = (value: string | null) => {
  if (value === null || value === '') return null;
  const key = DECISIONS[value.toLowerCase()];
  return key === undefined ? value : t(key);
};
const join = (...parts: (string | null)[]) =>
  parts.filter((part) => part !== null && part !== '').join(' · ') || null;
// Fiche de l'utilisateur : droit d'écriture sur Tracearr (#418).
const userLink = useTracearrUserLink();
const userTo = computed(() => userLink(props.play?.userKey));
const duration = (ms: number) => durationLabel(Math.round(ms / 1000));

const rows = computed(() => {
  const p = props.play;
  if (p === null) return [];
  const total = p.totalDurationMs;
  const all: [string, string | null][] = [
    ['server', p.serverName],
    ['player', join(p.player, p.product)],
    ['device', join(p.device, p.platform)],
    ['started', p.startedAt > 0 ? format.dateTime(p.startedAt * 1000) : null],
    [
      'stopped',
      p.stoppedAt !== null && p.stoppedAt > 0 ? format.dateTime(p.stoppedAt * 1000) : null,
    ],
    [
      'watch_time',
      p.watchedMs > 0
        ? total !== null && total !== p.watchedMs
          ? t('activity.history_detail.watch_time_of', {
              watched: duration(p.watchedMs),
              total: duration(total),
            })
          : duration(p.watchedMs)
        : null,
    ],
    ['quality', p.quality],
    ['stream', decision(p.transcodeDecision)],
    ['video', decision(p.videoDecision)],
    ['audio', decision(p.audioDecision)],
    [
      'bandwidth',
      p.bitrateKbps !== null && p.bitrateKbps > 0
        ? `${Math.round((p.bitrateKbps / 1000) * 10) / 10} ${t('dashboard.plex.mbps')}`
        : null,
    ],
  ];
  return all.filter((entry): entry is [string, string] => entry[1] !== null && entry[1] !== '');
});
const label = (key: string) =>
  ['started', 'stopped', 'watch_time'].includes(key)
    ? t(`activity.history_detail.${key}`)
    : t(`activity.detail.${key}`);

function openMedia(): void {
  if (props.play === null) return;
  void openPlayMedia(props.play);
  open.value = false;
}
</script>

<template>
  <ResponsiveDialog v-model="open" :title="t('activity.history_detail.title')" :max-width="620">
    <div v-if="play" data-test="play-detail">
      <div class="d-flex ga-4 mb-4">
        <v-img
          v-if="play.poster"
          :src="play.poster"
          width="84"
          :aspect-ratio="2 / 3"
          cover
          class="flex-grow-0 rounded bg-surface-alt"
        />
        <div class="min-w-0">
          <div class="text-title-medium" data-test="play-detail-title">
            {{ playTitle(play) ?? t('dashboard.plex.unknown_title') }}
          </div>
          <div v-if="play.year" class="text-body-small text-muted">{{ play.year }}</div>
          <div class="text-body-medium mt-1">
            <router-link
              v-if="userTo !== null"
              :to="userTo"
              class="text-link"
              data-test="play-detail-user"
              @click="open = false"
              >{{ play.userName ?? '—' }}</router-link
            >
            <span v-else>{{ play.userName ?? '—' }}</span>
          </div>
          <div class="play-detail__sources mt-2" data-test="play-detail-sources">
            <span v-for="source in play.sources" :key="source" class="play-detail__source">
              <ServiceDot :color="serviceColor(source, theme.dark.value)" />
              {{ SERVICE_SETTINGS[source].label }}
            </span>
            <v-chip
              v-if="play.watched"
              size="x-small"
              variant="tonal"
              color="success"
              data-test="play-detail-watched"
              >{{ t('activity.watched.all') }}</v-chip
            >
          </div>
        </div>
      </div>
      <div v-if="play.percentComplete !== null" class="mb-4">
        <div class="d-flex text-body-small mb-1">
          <span>{{ t('activity.detail.progress') }}</span><v-spacer /><span class="num"
            >{{ Math.round(play.percentComplete) }} %</span
          >
        </div>
        <v-progress-linear
          :model-value="play.percentComplete"
          color="primary"
          bg-color="track"
          bg-opacity="1"
          height="5"
          rounded
          :aria-label="t('activity.detail.progress')"
        />
      </div>
      <dl class="play-detail__grid">
        <template v-for="[key, value] in rows" :key="key">
          <dt class="text-body-small text-muted">{{ label(key) }}</dt>
          <dd class="text-body-medium" :data-test="`play-detail-${key}`">
            {{ value }}
          </dd>
        </template>
      </dl>
    </div>
    <template #actions>
      <v-btn
        v-if="play && hasMedia(play)"
        variant="tonal"
        data-test="play-detail-open"
        @click="openMedia"
        >{{ t('activity.detail.open_media') }}</v-btn
      >
      <v-btn variant="text" @click="open = false">{{ t('common.action.close') }}</v-btn>
    </template>
  </ResponsiveDialog>
</template>

<style scoped>
.play-detail__sources {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.play-detail__source {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 24px;
  padding: 0 10px;
  border-radius: var(--hb-radius-pill);
  background: rgb(var(--v-theme-surface-alt));
  font-size: 0.75rem;
  font-weight: 700;
}
.play-detail__grid {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 6px 16px;
  margin: 0;
}
.play-detail__grid dd {
  margin: 0;
  overflow-wrap: anywhere;
}
</style>
