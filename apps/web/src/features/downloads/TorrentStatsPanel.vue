<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte de statistiques d'un client torrent (`updateStats`, `refreshVpn` de
// l'original ; design/cinema/DESIGN.md §4 Téléchargements, `PC-Telechargements`,
// `B2-Telechargements`) : débits ↓ / ↑ en Sora avec le point de connexion,
// « Limite de vitesse » (vitesses alternatives : bouton secondaire sur PC, rond
// sur mobile), méta à valeurs en gras (espace libre, ratio, session, durée ;
// totaux et pics sur grand écran), puis la ligne VPN (Gluetun) avec le badge de
// synchronisation du port pour qBittorrent. Les compteurs par état sont portés
// par les filtres de la vue.
import {
  TORRENT_CAPABILITIES,
  type TorrentClientId,
  type TorrentStats,
  type TorrentVpn,
} from '@hubarr/shared';
import { msShieldLock, msSpeed } from '../../components/symbols';
import { computed } from 'vue';
import { useDisplay } from 'vuetify';
import { useFormat } from '../../app/format';
import DownloadStatsCard from './DownloadStatsCard.vue';
import DownloadStatsMeta from './DownloadStatsMeta.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import { useTorrentI18n } from './use-torrent-i18n';
import { vWrite } from '../../app/access';

const props = defineProps<{
  client: TorrentClientId;
  stats: TorrentStats | null;
  vpn: TorrentVpn | null;
  peaks: { dl: number; up: number };
  uptimeMs: number;
}>();
const emit = defineEmits<{ limits: [] }>();
const format = useFormat();
const { t, tk, tl, uptime } = useTorrentI18n(() => props.client);
const caps = computed(() => TORRENT_CAPABILITIES[props.client]);
const { mdAndUp } = useDisplay();

const connectionLabel = computed(() =>
  tk(`stats.connection_${props.stats?.connection ?? 'disconnected'}`),
);
const connectionColor = computed(() =>
  props.stats?.connection === 'connected'
    ? 'success'
    : props.stats?.connection === 'firewalled'
      ? 'warning'
      : 'error',
);
const portSync = computed(() => {
  const vpn = props.vpn;
  if (vpn?.portSync === true)
    return { color: 'success', label: tk('vpn.sync_ok'), title: tk('vpn.sync_title_match') };
  if (vpn?.portSync === false)
    return {
      color: 'error',
      label: tk('vpn.sync_ko'),
      title: tl('vpn.sync_title_desync_tpl', {
        VPN: vpn.forwardedPort ?? '—',
        QBT: vpn.clientPort ?? '—',
      }),
    };
  return { color: 'neutral', label: tk('vpn.sync_unknown'), title: tk('vpn.sync_title_unknown') };
});
const dash = (value: string | number | null | undefined) =>
  value === null || value === undefined || value === '' ? '—' : String(value);
const location = computed(() =>
  [props.vpn?.country, props.vpn?.city].filter((part) => part).join(' · '),
);
</script>

<template>
  <DownloadStatsCard
    :down="stats?.dlSpeed ?? 0"
    :up="stats?.upSpeed ?? 0"
    :connection="connectionColor"
    :connection-label="connectionLabel"
    data-test="torrent-stats"
  >
    <template #actions>
      <v-btn
        v-if="mdAndUp"
        v-write
        :prepend-icon="msSpeed"
        :variant="stats?.altSpeed ? 'flat' : 'outlined'"
        :color="stats?.altSpeed ? 'primary' : undefined"
        :aria-pressed="stats?.altSpeed === true"
        data-test="torrent-limits-open"
        @click="emit('limits')"
        >{{ t('usenet.toolbar.speed_limit') }}</v-btn
      >
      <v-btn
        v-else
        v-write
        :icon="msSpeed"
        :variant="stats?.altSpeed ? 'flat' : 'outlined'"
        :color="stats?.altSpeed ? 'primary' : undefined"
        :title="t('usenet.toolbar.speed_limit')"
        :aria-label="t('usenet.toolbar.speed_limit')"
        :aria-pressed="stats?.altSpeed === true"
        data-test="torrent-limits-open"
        @click="emit('limits')"
      />
    </template>
    <DownloadStatsMeta data-test="torrent-summary">
      <span
        >{{ tk('stats.free_space') }}
        <strong>{{ format.bytes(stats?.freeSpace ?? 0) }}</strong></span
      >
      <span
        >{{ tk('session.ratio') }} <strong>{{ (stats?.globalRatio ?? 0).toFixed(2) }}</strong></span
      >
      <span
        >{{ tk('session.label') }} ↓ <strong>{{ format.bytes(stats?.dlSession ?? 0) }}</strong> ↑
        <strong>{{ format.bytes(stats?.upSession ?? 0) }}</strong></span
      >
      <template v-if="mdAndUp">
        <span
          >{{ tk('stats.total') }} ↓ <strong>{{ format.bytes(stats?.dlAllTime ?? 0) }}</strong> ↑
          <strong>{{ format.bytes(stats?.upAllTime ?? 0) }}</strong></span
        >
        <span
          >{{ tk('stats.peak_dl') }} <strong>{{ format.speed(peaks.dl) }}</strong></span
        >
        <span
          >{{ tk('stats.peak_up') }} <strong>{{ format.speed(peaks.up) }}</strong></span
        >
      </template>
      <span>{{ uptime(uptimeMs) }}</span>
    </DownloadStatsMeta>
    <template v-if="caps.vpn && vpn" #vpn>
      <DownloadStatsMeta class="torrent-vpn" data-test="torrent-vpn">
        <span>
          <v-icon :icon="msShieldLock" size="16" :color="vpn.ok ? 'success' : 'error'" />
          <strong>{{ tk('vpn.label') }}</strong>
          {{ dash(vpn.organization) }}
        </span>
        <span>{{ dash(vpn.publicIp) }}</span>
        <span v-if="location">{{ location }}</span>
        <span
          >{{ tk('vpn.port_vpn') }} <strong>{{ dash(vpn.forwardedPort) }}</strong></span
        >
        <span
          >{{ tk('vpn.port_qbt') }} <strong>{{ dash(vpn.clientPort) }}</strong>
          <StatusChip
            :label="portSync.label"
            :color="portSync.color"
            :title="portSync.title"
            data-test="vpn-sync"
        /></span>
      </DownloadStatsMeta>
    </template>
  </DownloadStatsCard>
</template>
