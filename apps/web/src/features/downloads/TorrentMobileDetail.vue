<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Détail d'un torrent sur mobile (plan des écarts B5, maquette
// `MobileDownloadDetail`) : écran plein, retour et client en tête, nom,
// progression en grand avec l'état, débits et fin estimée ; film ou
// série lié (catégorie Radarr/Sonarr, lien vers sa fiche) ; infos (taille,
// seeds · pairs, ratio, catégorie, ajout, dossier). Barre d'actions fixe :
// Pause ou Reprise (50 px), Forcer (qBittorrent), Fichiers et pairs (fiche
// complète), Supprimer.
import {
  SERVICE_SETTINGS,
  TORRENT_CAPABILITIES,
  serviceColor,
  torrentPipelineOf,
  type Torrent,
  type TorrentClientId,
} from '@hubarr/shared';
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useServiceAccess, vWrite } from '../../app/access';
import { apiErrorText } from '../../app/api/error-text';
import { useFormat } from '../../app/format';
import { useHubarrTheme } from '../../app/theme/controller';
import ServiceDot from '../../components/ds/ServiceDot.vue';
import StatusDot from '../../components/ds/StatusDot.vue';
import {
  msArrowBack,
  msBolt,
  msChevronRight,
  msDelete,
  msFolderOpen,
  msPauseFill,
  msPlayArrowFill,
} from '../../components/symbols';
import { torrentsApi } from './torrents-api';
import { DOWNLOAD_STATE_COLORS, torrentRow } from './unified';
import { useTorrentI18n } from './use-torrent-i18n';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{ client: TorrentClientId; torrent: Torrent | null }>();
const emit = defineEmits<{ delete: [hash: string]; details: []; changed: [] }>();
const { t } = useI18n();
const format = useFormat();
const router = useRouter();
const theme = useHubarrTheme();
const queryClient = useQueryClient();
const { duration, say, t: tt } = useTorrentI18n(() => props.client);
const caps = computed(() => TORRENT_CAPABILITIES[props.client]);
// Droit sur le client : l'écran sert aussi la page Téléchargements, qui n'a
// pas de service propre (#416). Sans écriture, ni actions ni trackers et pairs.
const { canWrite } = useServiceAccess(() => props.client);
const row = computed(() => (props.torrent ? torrentRow(props.client, props.torrent) : null));
const busy = ref<string | null>(null);

// Film ou série lié : catégorie d'une chaîne Radarr/Sonarr, fiche résolue par le serveur.
const pipeline = computed(() => (props.torrent ? torrentPipelineOf(props.torrent.category) : null));
const linked = useQuery({
  queryKey: computed(() => ['downloads', 'resolve', props.client, props.torrent?.hash]),
  queryFn: () =>
    torrentsApi(props.client).resolve(pipeline.value ?? 'radarr', props.torrent?.hash ?? ''),
  enabled: computed(() => open.value && pipeline.value !== null && props.torrent !== null),
  staleTime: 5 * 60_000,
  retry: false,
});

const infos = computed(() => {
  const torrent = props.torrent;
  if (!torrent) return [];
  return [
    [
      'downloads.detail.size',
      `${format.bytes(torrent.downloaded)} / ${format.bytes(torrent.size)}`,
    ],
    ['downloads.detail.seeds_peers', `${torrent.seeds} · ${torrent.leechs}`],
    ['downloads.detail.ratio', torrent.ratio.toFixed(2)],
    ['downloads.detail.category', torrent.category || '—'],
    [
      'downloads.detail.added',
      torrent.addedOn ? (format.dateTime(torrent.addedOn * 1000) ?? '—') : '—',
    ],
    ['downloads.detail.folder', torrent.savePath || '—'],
  ] as const;
});

async function act(verb: string, body: unknown = {}): Promise<void> {
  const torrent = props.torrent;
  if (!torrent) return;
  busy.value = verb;
  try {
    await torrentsApi(props.client).torrent(torrent.hash, verb, body);
    emit('changed');
    await queryClient.invalidateQueries({ queryKey: ['downloads', 'unified', props.client] });
  } catch (error) {
    say.error(apiErrorText(error, tt, 'qbittorrent.toast.error_generic'));
  } finally {
    busy.value = null;
  }
}
const paused = computed(() => props.torrent?.state === 'paused');
function openLinked(): void {
  const url = linked.data.value?.url;
  if (!url) return;
  open.value = false;
  void router.push(url);
}
</script>

<template>
  <v-dialog v-model="open" fullscreen transition="dialog-bottom-transition" scrollable>
    <v-card v-if="torrent" class="dl-detail" data-test="torrent-mobile-detail">
      <header class="dl-detail__top">
        <v-btn
          :icon="msArrowBack"
          variant="text"
          :aria-label="t('common.action.back')"
          data-test="dialog-close"
          @click="open = false"
        />
        <span class="dl-detail__client">
          <ServiceDot :color="serviceColor(client, theme.dark.value)" />
          {{ SERVICE_SETTINGS[client].label }}
        </span>
      </header>

      <div class="dl-detail__body">
        <h2 class="dl-detail__name">{{ torrent.name }}</h2>

        <section class="dl-card dl-progress">
          <div class="dl-progress__head">
            <span class="dl-progress__value num"
              >{{ Math.floor(torrent.progress) }}<small>%</small></span
            >
            <StatusDot
              v-if="row"
              :color="DOWNLOAD_STATE_COLORS[row.state]"
              :label="t(row.labelKey)"
              data-test="torrent-mobile-state"
            />
          </div>
          <div class="dl-progress__bar" aria-hidden="true">
            <span :style="{ width: `${Math.min(100, torrent.progress)}%` }" />
          </div>
          <dl class="dl-progress__stats">
            <div>
              <dt>{{ t('downloads.detail.receive') }}</dt>
              <dd class="num">{{ format.speed(torrent.dlSpeed) }}</dd>
            </div>
            <div>
              <dt>{{ t('downloads.detail.send') }}</dt>
              <dd class="num">{{ format.speed(torrent.upSpeed) }}</dd>
            </div>
            <div>
              <dt>{{ t('downloads.detail.eta') }}</dt>
              <dd class="num">{{ torrent.eta === null ? '—' : duration(torrent.eta) }}</dd>
            </div>
          </dl>
        </section>

        <button
          v-if="pipeline && linked.data.value?.found"
          type="button"
          class="dl-card dl-linked"
          data-test="torrent-mobile-linked"
          @click="openLinked"
        >
          <span class="dl-linked__text">
            <span class="dl-linked__title">{{ linked.data.value.title }}</span>
            <span class="dl-linked__meta">
              <ServiceDot :color="serviceColor(pipeline, theme.dark.value)" />
              {{ SERVICE_SETTINGS[pipeline].label }} · {{ t('downloads.detail.linked_auto') }}
            </span>
          </span>
          <v-icon :icon="msChevronRight" size="20" />
        </button>

        <dl class="dl-card dl-infos">
          <div v-for="[key, value] in infos" :key="key" class="dl-infos__row">
            <dt>{{ t(key) }}</dt>
            <dd class="num text-truncate" :title="value">{{ value }}</dd>
          </div>
        </dl>
      </div>

      <footer class="dl-detail__bar">
        <v-btn
          v-write="canWrite"
          class="dl-detail__main"
          variant="outlined"
          height="50"
          :prepend-icon="paused ? msPlayArrowFill : msPauseFill"
          :loading="busy === 'pause' || busy === 'resume'"
          data-test="torrent-mobile-toggle"
          @click="act(paused ? 'resume' : 'pause')"
          >{{ t(paused ? 'downloads.detail.resume' : 'downloads.detail.pause') }}</v-btn
        >
        <v-btn
          v-if="caps.advanced"
          v-write="canWrite"
          :icon="msBolt"
          variant="outlined"
          class="dl-detail__square"
          :color="torrent.forceStart ? 'primary' : undefined"
          :loading="busy === 'force-start'"
          :aria-label="t('downloads.detail.force')"
          :aria-pressed="torrent.forceStart"
          data-test="torrent-mobile-force"
          @click="act('force-start', { value: !torrent.forceStart })"
        />
        <v-btn
          :icon="msFolderOpen"
          variant="outlined"
          class="dl-detail__square"
          :aria-label="t(canWrite ? 'downloads.detail.more' : 'downloads.detail.files')"
          data-test="torrent-mobile-details"
          @click="emit('details')"
        />
        <v-btn
          v-write="canWrite"
          :icon="msDelete"
          variant="outlined"
          class="dl-detail__square dl-detail__danger"
          :aria-label="t('downloads.detail.delete')"
          data-test="torrent-mobile-delete"
          @click="emit('delete', torrent.hash)"
        />
      </footer>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.dl-detail {
  display: flex;
  flex-direction: column;
  background: rgb(var(--v-theme-background)) !important;
}
.dl-detail__top {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: max(env(safe-area-inset-top), 8px) 8px 0;
}
.dl-detail__client {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: rgb(var(--v-theme-muted));
  font-size: 0.875rem;
}
.dl-detail__body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 16px;
  padding: 12px 16px 24px;
  overflow-y: auto;
}
.dl-detail__name {
  margin: 0;
  font-size: 0.9375rem;
  font-weight: 500;
  word-break: break-all;
}
.dl-card {
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 16px;
  background: rgb(var(--v-theme-surface));
}
.dl-progress {
  padding: 16px;
}
.dl-progress__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}
.dl-progress__value {
  font-size: 2.25rem;
  font-weight: 500;
  line-height: 1;
}
.dl-progress__value small {
  margin-inline-start: 4px;
  color: rgb(var(--v-theme-muted));
  font-size: 0.875rem;
}
.dl-progress__bar {
  height: 6px;
  margin: 14px 0;
  overflow: hidden;
  border-radius: 3px;
  background: rgb(var(--v-theme-surface-alt));
}
.dl-progress__bar span {
  display: block;
  height: 100%;
  border-radius: 3px;
  background: rgb(var(--v-theme-primary));
}
.dl-progress__stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin: 0;
}
.dl-progress__stats dt,
.dl-infos__row dt {
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
}
.dl-progress__stats dd {
  margin: 2px 0 0;
  font-size: 0.9375rem;
}
.dl-linked {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 14px 16px;
  color: inherit;
  text-align: start;
  cursor: pointer;
}
.dl-linked__text {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.dl-linked__title {
  font-weight: 600;
}
.dl-linked__meta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: rgb(var(--v-theme-muted));
  font-size: 0.8125rem;
}
.dl-infos {
  margin: 0;
}
.dl-infos__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 48px;
  padding: 0 16px;
}
.dl-infos__row + .dl-infos__row {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.dl-infos__row dd {
  min-width: 0;
  margin: 0;
  font-size: 0.875rem;
}
.dl-detail__bar {
  display: flex;
  gap: 10px;
  padding: 12px 16px max(env(safe-area-inset-bottom), 12px);
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  background: rgb(var(--v-theme-surface));
}
.dl-detail__main {
  flex: 1 1 auto;
}
.dl-detail__square {
  flex: none;
  width: 50px !important;
  height: 50px !important;
  border-radius: 12px;
}
.dl-detail__danger {
  color: rgb(var(--v-theme-error));
}
</style>
