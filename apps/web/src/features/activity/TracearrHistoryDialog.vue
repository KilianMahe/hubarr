<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Détail d'une lecture de l'historique Tracearr (onglet Historique, résumé,
// fiche d'un utilisateur) : affiche, titre, utilisateur (lien vers sa fiche),
// serveur, plateforme, lecteur, début et fin, temps regardé, progression,
// « Vu », puis, quand Tracearr les donne, qualité, mode de lecture et débit.
// « Voir la fiche » ouvre l'aperçu rapide du titre (fiche TMDB connue).
import type { TracearrHistory } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';
import { openQuickLook } from '../../app/overlays';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import { durationLabel } from './activity-api';
import { TRACEARR_USER_ROUTE } from './tracearr-nav';

type HistoryRow = TracearrHistory['rows'][number];

const props = defineProps<{ row: HistoryRow | null }>();
const emit = defineEmits<{ close: [] }>();
const { t } = useI18n();
const format = useFormat();
const open = computed({
  get: () => props.row !== null,
  set: (value: boolean) => {
    if (!value) emit('close');
  },
});

const DECISIONS: Record<string, string> = {
  transcode: 'dashboard.plex.decision.transcode',
  copy: 'dashboard.plex.decision.direct_stream',
  'direct play': 'dashboard.plex.decision.direct_play',
};
const decision = (value: string | null | undefined) => {
  if (value === null || value === undefined || value === '') return null;
  const key = DECISIONS[value.toLowerCase()];
  return key === undefined ? value : t(key);
};
const join = (...parts: (string | null | undefined)[]) =>
  parts.filter((part) => part !== null && part !== undefined && part !== '').join(' · ') || null;

const rows = computed(() => {
  const r = props.row;
  if (r === null) return [];
  const total = r.totalDurationMs ?? null;
  const all: [string, string | null][] = [
    ['server', r.serverName],
    ['player', join(r.player, r.product)],
    ['device', join(r.device, r.platform)],
    ['started', r.watchedAt > 0 ? format.dateTime(r.watchedAt * 1000) : null],
    [
      'stopped',
      r.stoppedAt !== undefined && r.stoppedAt !== null && r.stoppedAt > 0
        ? format.dateTime(r.stoppedAt * 1000)
        : null,
    ],
    [
      'watch_time',
      r.durationMs > 0
        ? total !== null
          ? t('activity.history_detail.watch_time_of', {
              watched: durationLabel(Math.round(r.durationMs / 1000)),
              total: durationLabel(Math.round(total / 1000)),
            })
          : durationLabel(Math.round(r.durationMs / 1000))
        : null,
    ],
    ['quality', r.quality ?? null],
    ['stream', decision(r.transcodeDecision)],
    ['video', decision(r.videoDecision)],
    ['audio', decision(r.audioDecision)],
    [
      'bandwidth',
      r.bitrateKbps !== undefined && r.bitrateKbps !== null && r.bitrateKbps > 0
        ? `${Math.round((r.bitrateKbps / 1000) * 10) / 10} ${t('dashboard.plex.mbps')}`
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
  const look = props.row?.quickLook;
  if (look?.type && look.id) {
    openQuickLook({ kind: 'tmdb', type: look.type, id: look.id });
    open.value = false;
  }
}
</script>

<template>
  <ResponsiveDialog v-model="open" :title="t('activity.history_detail.title')" :max-width="620">
    <div v-if="row" data-test="tracearr-history-detail">
      <div class="d-flex ga-4 mb-4">
        <v-img
          v-if="row.poster"
          :src="row.poster"
          width="84"
          :aspect-ratio="2 / 3"
          cover
          class="flex-grow-0 rounded bg-surface-alt"
        />
        <div class="min-w-0">
          <div class="text-title-medium" data-test="tracearr-history-detail-title">
            {{ row.title ?? t('dashboard.plex.unknown_title') }}
          </div>
          <div v-if="row.year" class="text-body-small text-muted">{{ row.year }}</div>
          <div class="text-body-medium mt-1">
            <router-link
              v-if="row.userKey"
              :to="{ name: TRACEARR_USER_ROUTE.name, params: { key: row.userKey } }"
              class="text-link"
              data-test="tracearr-history-detail-user"
              @click="open = false"
              >{{ row.userDisplayName ?? '—' }}</router-link
            >
            <span v-else>{{ row.userDisplayName ?? '—' }}</span>
          </div>
          <v-chip
            v-if="row.watched"
            size="x-small"
            variant="tonal"
            color="success"
            class="mt-2"
            data-test="tracearr-history-detail-watched"
            >{{ t('activity.watched.all') }}</v-chip
          >
        </div>
      </div>
      <div class="mb-4">
        <div class="d-flex text-body-small mb-1">
          <span>{{ t('activity.detail.progress') }}</span><v-spacer /><span class="mono"
            >{{ Math.round(row.percentComplete) }} %</span
          >
        </div>
        <v-progress-linear
          :model-value="row.percentComplete"
          color="service"
          height="6"
          rounded
          :aria-label="t('activity.detail.progress')"
        />
      </div>
      <dl class="history-detail__grid">
        <template v-for="[key, value] in rows" :key="key">
          <dt class="text-body-small text-muted">{{ label(key) }}</dt>
          <dd class="text-body-medium" :data-test="`tracearr-history-detail-${key}`">
            {{ value }}
          </dd>
        </template>
      </dl>
    </div>
    <template #actions>
      <v-btn
        v-if="row?.quickLook?.type && row.quickLook.id"
        variant="tonal"
        data-test="tracearr-history-detail-open"
        @click="openMedia"
        >{{ t('activity.detail.open_media') }}</v-btn
      >
      <v-btn variant="text" @click="open = false">{{ t('common.action.close') }}</v-btn>
    </template>
  </ResponsiveDialog>
</template>

<style scoped>
.history-detail__grid {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 6px 16px;
  margin: 0;
}
.history-detail__grid dd {
  margin: 0;
  overflow-wrap: anywhere;
}
</style>
