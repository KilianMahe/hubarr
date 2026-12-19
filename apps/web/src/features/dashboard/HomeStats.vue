<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Indicateurs de l'accueil (design/cinema/DESIGN.md §4) : débit actuel des
// clients torrent (↓/↑, torrents actifs), files d'attente (problèmes à
// traiter en orange), sorties sous 7 jours (prochaine sortie), lectures en
// cours, livres de BookOrbit (ebooks et livres audio, #507), livres audio
// d'Audiobookshelf (#617). Chaque tuile n'apparaît que si son service est utilisable ; les
// files, sorties et lectures reprennent les lectures des cartes de l'accueil
// (mêmes clés), le débit relit les statistiques des clients toutes les 10 s.
import {
  TORRENT_CLIENTS,
  sizeParts,
  vpnStatusSchema,
  type TorrentClientId,
  type VpnStatus,
} from '@hubarr/shared';
import { useQueries, useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';
import { currentRefreshInterval, useLiveQuery } from '../../app/live';
import { isConfigured } from '../../app/services';
import { useSessionStore } from '../../app/stores/session';
import { useStreamCount } from '../../app/streams';
import StatTile from '../../components/ds/StatTile.vue';
import { useAudiobookshelfStats } from '../audiobookshelf/audiobookshelf-api';
import { useBookorbitStats } from '../bookorbit/bookorbit-api';
import { torrentsApi } from '../downloads/torrents-api';
import { LIVE_POLL_MS, dashboardApi, weekdayKey } from './dashboard-api';
import { vFit } from '../../app/fit';
import { useDashboardQueue } from './use-dashboard-queue';
import { isMobileSmall, useWidgetSize } from './widget-size';

const { t, locale } = useI18n();
const format = useFormat();
// Taille S sur mobile (une case de 140 px) : une seule tuile, sur toute la
// largeur, plutôt que deux tuiles tronquées (ticket #376).
const size = useWidgetSize();
const single = computed(() => isMobileSmall(size.value));
const session = useSessionStore();

// Débit : clients torrent configurés (pages réservées aux admins).
const clients = computed<TorrentClientId[]>(() =>
  session.isAdmin ? TORRENT_CLIENTS.filter((id) => isConfigured(session.services, id)) : [],
);
const speeds = useQueries({
  queries: computed(() =>
    clients.value.map((client) => ({
      queryKey: ['dashboard', 'speed', client],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        torrentsApi(client).list(
          {
            page: 1,
            perPage: 1,
            filter: 'all',
            search: '',
            category: '',
            tag: '',
            sort: 'added',
            desc: '1',
          },
          signal,
        ),
      refetchInterval: currentRefreshInterval('downloads', LIVE_POLL_MS),
      retry: false,
    })),
  ),
});
const speed = computed(() => {
  const stats = speeds.value.flatMap((query) => (query.data ? [query.data.stats] : []));
  if (stats.length === 0) return null;
  return {
    down: stats.reduce((sum, s) => sum + s.dlSpeed, 0),
    up: stats.reduce((sum, s) => sum + s.upSpeed, 0),
    active: stats.reduce((sum, s) => sum + s.downloading, 0),
  };
});

const libraries = computed(
  () => isConfigured(session.services, 'radarr') || isConfigured(session.services, 'sonarr'),
);
const queue = useDashboardQueue();
// Même clé que la carte « Cette semaine ».
const upcoming = useQuery({
  queryKey: ['dashboard', 'upcoming'],
  queryFn: ({ signal }) => dashboardApi.upcoming(signal),
  enabled: libraries,
  retry: false,
});
const next = computed(() => {
  const data = upcoming.data.value;
  const first = data?.items.map((item) => item.day).sort()[0];
  if (data === undefined || first === undefined) return null;
  return first === data.today ? t('common.labels.today') : t(weekdayKey(first));
});
const streams = useStreamCount();
// VPN (Gluetun) dans le détail du débit (plan des écarts B3) : flux temps réel
// seulement (`vpn.gluetun`, 60 s), aucune relecture HTTP.
const gluetun = computed(
  () => isConfigured(session.services, 'gluetun') && session.can('gluetun', null, 'read'),
);
const vpn = useQuery<VpnStatus | null>({
  queryKey: ['dashboard', 'vpn'],
  queryFn: () => null,
  enabled: false,
});
useLiveQuery({
  topic: () => (gluetun.value ? 'vpn.gluetun' : null),
  queryKey: ['dashboard', 'vpn'],
  mode: 'set',
  map: (data) => vpnStatusSchema.parse(data),
  fallbackMs: 0,
});
const vpnLabel = computed(() => {
  const data = vpn.data.value;
  if (!gluetun.value || !data) return null;
  if (!data.ok) return t('dashboard.home.vpn_down');
  const place = data.country ?? data.city;
  return place ? t('dashboard.home.vpn_place', { place }) : t('dashboard.home.vpn_up');
});

// Livres de BookOrbit (#507) : bibliothèques visibles par la clé.
const bookorbit = computed(
  () => isConfigured(session.services, 'bookorbit') && session.can('bookorbit', null, 'read'),
);
const books = useBookorbitStats(bookorbit);

// Livres audio d'Audiobookshelf (#617) : bibliothèques de livres visibles par la clé.
const audiobookshelf = computed(
  () =>
    isConfigured(session.services, 'audiobookshelf') && session.can('audiobookshelf', null, 'read'),
);
const audiobooks = useAudiobookshelfStats(audiobookshelf);

interface Tile {
  key: string;
  label: string;
  value: string;
  unit?: string;
  detail: string;
  color?: string;
}
const tiles = computed<Tile[]>(() => {
  const list: Tile[] = [];
  if (clients.value.length > 0) {
    const value = speed.value;
    // Unité en petit (« ↓ 12.0 Mo/s ») : la valeur tient dans une tuile
    // étroite (mobile, taille S) sans être coupée (ticket #376).
    const down = value ? sizeParts(value.down, locale.value) : null;
    list.push({
      key: 'speed',
      label: t('dashboard.home.speed'),
      value: value ? `↓ ${down?.value ?? '—'}` : '…',
      ...(down ? { unit: `${down.unit}/s` } : {}),
      // Débit montant dans le détail : la tuile reste lisible sur une colonne étroite.
      detail: [
        value ? `↑ ${format.speed(value.up)}` : null,
        t('dashboard.home.speed_detail', { count: value?.active ?? 0 }),
        vpnLabel.value,
      ]
        .filter(Boolean)
        .join(' · '),
    });
  }
  if (libraries.value) {
    const problems = queue.problems.value.length;
    list.push({
      key: 'queues',
      label: t('dashboard.home.queues'),
      value: queue.loading.value ? '…' : String(queue.rows.value.length),
      detail:
        problems > 0
          ? t('dashboard.home.queues_blocked', { count: problems })
          : t('dashboard.home.queues_ok'),
      ...(problems > 0 ? { color: 'warning' } : {}),
    });
    list.push({
      key: 'upcoming',
      label: t('dashboard.home.upcoming'),
      value: upcoming.data.value ? String(upcoming.data.value.items.length) : '…',
      detail: next.value
        ? t('dashboard.home.upcoming_next', { day: next.value })
        : t('dashboard.home.upcoming_none'),
    });
  }
  if (streams.source.value !== null) {
    const activity = streams.activity.value;
    list.push({
      key: 'streams',
      label: t('dashboard.home.streams'),
      value: streams.loading.value ? '…' : String(streams.streamCount.value),
      detail: activity
        ? [
            activity.transcodeCount > 0
              ? t('dashboard.plex.summary.transcode', { count: activity.transcodeCount })
              : null,
            streams.source.value === 'tracearr' ? 'Tracearr' : 'Tautulli',
          ]
            .filter(Boolean)
            .join(' · ')
        : streams.source.value === 'tracearr'
          ? 'Tracearr'
          : 'Tautulli',
    });
  }
  if (bookorbit.value && !books.isError.value) {
    const data = books.data.value;
    list.push({
      key: 'books',
      label: t('dashboard.home.books'),
      value: data ? String(data.books) : '…',
      detail: data
        ? t('dashboard.home.books_detail', { ebooks: data.ebooks, audiobooks: data.audiobooks })
        : 'BookOrbit',
    });
  }
  if (audiobookshelf.value && !audiobooks.isError.value) {
    const data = audiobooks.data.value;
    list.push({
      key: 'audiobooks',
      label: t('dashboard.home.audiobooks'),
      value: data ? String(data.audiobooks) : '…',
      detail: data
        ? t('dashboard.home.audiobooks_detail', { count: data.libraries })
        : 'Audiobookshelf',
    });
  }
  return list;
});
</script>

<template>
  <section
    v-if="tiles.length > 0"
    v-fit
    class="home-stats"
    :class="{ 'home-stats--single': single }"
    :aria-label="t('dashboard.home.stats_label')"
    data-test="home-stats"
  >
    <StatTile
      v-for="tile in tiles"
      :key="tile.key"
      :value="tile.value"
      :unit="tile.unit"
      :label="tile.label"
      :detail="tile.detail"
      :color="tile.color"
      centered
      :data-test="`home-stat-${tile.key}`"
    />
  </section>
</template>

<style scoped>
.home-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 12px;
}
@media (max-width: 599px) {
  .home-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.home-stats.home-stats--single {
  grid-template-columns: minmax(0, 1fr);
}
</style>
