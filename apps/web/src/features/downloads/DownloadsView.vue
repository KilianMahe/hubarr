<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Téléchargements unifiés (route n° 231 ; design/refonte/DESIGN.md §4,
// `Downloads`, `MobileDownloads`) : une seule liste pour tous les clients
// configurés — torrents (qBittorrent, Transmission, Deluge) et Usenet
// (SABnzbd, NZBGet) —, relue toutes les 5 s. En tête : réception, envoi,
// espace libre et VPN (Gluetun, par qBittorrent). Filtres par client (avec
// compteur ; un client choisi propose sa page, qui garde ses outils : ajout,
// sélection…), par état et par catégorie. Tableau sur grand écran
// (défilement horizontal s'il manque de place), liste compacte sur mobile ;
// pause ou reprise par ligne. Torrents : un clic ouvre la fiche du client
// (fichiers, trackers, pairs, actions, suppression) ; Usenet : sa fiche et sa
// suppression (plan des écarts B6). « Ajouter » (torrents et NZB) et « Limite
// de débit » (torrents) ouvrent les fenêtres des pages des clients, pour le
// client filtré ou celui choisi dans un menu.
import {
  DOWNLOAD_SORTS,
  SERVICE_SETTINGS,
  TORRENT_CAPABILITIES,
  TORRENT_CLIENTS,
  USENET_CLIENTS,
  isUsenetClientId,
  serviceColor,
  type DownloadSort,
  type TorrentClientId,
  type UsenetClientId,
} from '@hubarr/shared';
import { useQueries, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { relativeTime, useFormat } from '../../app/format';
import { currentRefreshInterval, useRefreshInterval } from '../../app/live';
import { isConfigured } from '../../app/services';
import { useNotifyStore } from '../../app/stores/notify';
import { useSessionStore } from '../../app/stores/session';
import { useHubarrTheme } from '../../app/theme/controller';
import EmptyState from '../../components/EmptyState.vue';
import FilterChips from '../../components/ds/FilterChips.vue';
import PageHeader from '../../components/ds/PageHeader.vue';
import ServiceDot from '../../components/ds/ServiceDot.vue';
import StatTile from '../../components/ds/StatTile.vue';
import StatusDot from '../../components/ds/StatusDot.vue';
import { msAdd, msMoreVert, msPauseFill, msPlayArrowFill, msSpeed } from '../../components/symbols';
import { apiErrorText } from '../../app/api/error-text';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import TorrentAddDialog from './TorrentAddDialog.vue';
import TorrentDeleteDialog from './TorrentDeleteDialog.vue';
import TorrentDetailDialog from './TorrentDetailDialog.vue';
import TorrentMobileDetail from './TorrentMobileDetail.vue';
import UsenetAddDialog from '../usenet/UsenetAddDialog.vue';
import UsenetDetailDialog from '../usenet/UsenetDetailDialog.vue';
import TorrentLimitsDialog from './TorrentLimitsDialog.vue';
import { usenetApi } from '../usenet/usenet';
import { torrentsApi } from './torrents-api';
import { useTorrentI18n } from './use-torrent-i18n';
import {
  DOWNLOAD_STATES,
  DOWNLOAD_STATE_COLORS,
  filterRows,
  stateFilterFromPreference,
  torrentRow,
  usenetRow,
  type DownloadClient,
  type DownloadFilters,
  type DownloadRow,
} from './unified';

const POLL_MS = 5_000;
/** Torrents lus par client (les plus récents) : la limite du serveur. */
const PER_CLIENT = 500;

const { t, locale } = useI18n();
const format = useFormat();
const { mdAndUp } = useDisplay();
const session = useSessionStore();
const notify = useNotifyStore();
const theme = useHubarrTheme();
const queryClient = useQueryClient();
const { duration } = useTorrentI18n(() => 'qbittorrent');

const torrentClients = computed<TorrentClientId[]>(() =>
  TORRENT_CLIENTS.filter((id) => isConfigured(session.services, id)),
);
const usenetClients = computed<UsenetClientId[]>(() =>
  USENET_CLIENTS.filter((id) => isConfigured(session.services, id)),
);
const clients = computed<DownloadClient[]>(() => [...torrentClients.value, ...usenetClients.value]);

const torrents = useQueries({
  queries: computed(() =>
    torrentClients.value.map((client) => ({
      queryKey: ['downloads', 'unified', client],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        torrentsApi(client).list(
          {
            page: 1,
            perPage: PER_CLIENT,
            filter: 'all',
            search: '',
            category: '',
            tag: '',
            sort: 'added',
            desc: '1',
          },
          signal,
        ),
      refetchInterval: currentRefreshInterval('downloads', POLL_MS),
      retry: false,
    })),
  ),
});
const usenet = useQueries({
  queries: computed(() =>
    usenetClients.value.map((client) => ({
      queryKey: ['downloads', 'unified', client],
      queryFn: ({ signal }: { signal: AbortSignal }) => usenetApi(client).queue(signal),
      refetchInterval: currentRefreshInterval('downloads', POLL_MS),
      retry: false,
    })),
  ),
});
// VPN : Gluetun derrière qBittorrent (seul client qui le rapporte).
const vpnClient = computed(
  () => torrentClients.value.find((client) => TORRENT_CAPABILITIES[client].vpn) ?? null,
);
const vpn = useQuery({
  queryKey: computed(() => ['downloads', 'unified', 'vpn', vpnClient.value]),
  queryFn: ({ signal }) => torrentsApi(vpnClient.value ?? 'qbittorrent').vpn(signal),
  enabled: computed(() => vpnClient.value !== null && isConfigured(session.services, 'gluetun')),
  refetchInterval: useRefreshInterval('monitoring', 30_000),
  retry: false,
});

const rows = computed<DownloadRow[]>(() => [
  ...torrentClients.value.flatMap((client, index) =>
    (torrents.value[index]?.data?.torrents ?? []).map((torrent) => torrentRow(client, torrent)),
  ),
  ...usenetClients.value.flatMap((client, index) =>
    (usenet.value[index]?.data?.items ?? []).map((item) => usenetRow(client, item)),
  ),
]);
const loading = computed(() =>
  [...torrents.value, ...usenet.value].some((query) => query.isPending),
);
const unreachable = computed(() => [
  ...torrentClients.value.filter((_, index) => torrents.value[index]?.isError),
  ...usenetClients.value.filter((_, index) => usenet.value[index]?.isError),
]);
const connected = computed(() => clients.value.length - unreachable.value.length);
const truncated = computed(() =>
  torrents.value.some((query) => (query.data?.pagination.total ?? 0) > PER_CLIENT),
);

// Indicateurs : débits cumulés, ratio et espace libre du premier client qui les donne.
const stats = computed(() => {
  const torrentStats = torrents.value.flatMap((query) => (query.data ? [query.data.stats] : []));
  const queues = usenet.value.flatMap((query) => (query.data ? [query.data] : []));
  return {
    down:
      torrentStats.reduce((sum, s) => sum + s.dlSpeed, 0) +
      queues.reduce((sum, q) => sum + q.speed, 0),
    up: torrentStats.reduce((sum, s) => sum + s.upSpeed, 0),
    ratio: torrentStats[0]?.globalRatio ?? null,
    free: torrentStats[0]?.freeSpace ?? queues[0]?.freeSpace ?? null,
  };
});

// Capacité du disque de téléchargement (plan des écarts B4) : client qui donne
// l'espace libre, point de montage vu par Radarr/Sonarr. Relu toutes les 5 min.
const diskClient = computed(() => torrentClients.value[0] ?? null);
const disk = useQuery({
  queryKey: computed(() => ['downloads', 'unified', 'disk', diskClient.value]),
  queryFn: ({ signal }) => torrentsApi(diskClient.value ?? 'qbittorrent').disk(signal),
  enabled: computed(() => diskClient.value !== null),
  refetchInterval: 5 * 60_000,
  retry: false,
});
/** Jauge : capacité du disque et part utilisée (espace libre du client en priorité). */
const gauge = computed(() => {
  const mount = disk.data.value?.mount;
  if (!mount || mount.totalSpace <= 0) return null;
  const free = stats.value.free ?? mount.freeSpace;
  const used = Math.min(100, Math.max(0, ((mount.totalSpace - free) / mount.totalSpace) * 100));
  return { total: mount.totalSpace, used: Math.round(used), path: mount.path };
});

// Filtre « État » par défaut : celui des torrents choisi dans le profil.
const filters = reactive<DownloadFilters>({
  client: 'all',
  state: stateFilterFromPreference(session.userPreferences.torrentsFilter),
  category: '',
});
// Tri par défaut : celui choisi dans le profil.
const sort = ref<DownloadSort>(session.userPreferences.downloadsSort);
const sortItems = computed(() =>
  DOWNLOAD_SORTS.map((value) => ({ value, title: t(`downloads.unified.sorts.${value}`) })),
);
const visible = computed(() => filterRows(rows.value, filters, sort.value));
/** Un seul client configuré : ni filtre ni colonne « Client ». */
const singleClient = computed(() => clients.value.length <= 1);
/** Date d'ajout (format des préférences), ancienneté et heure en info-bulle. */
const added = (row: DownloadRow) =>
  row.addedAt === null ? '—' : (format.date(row.addedAt * 1000) ?? '—');
const addedTitle = (row: DownloadRow) =>
  row.addedAt === null
    ? undefined
    : `${format.dateTime(row.addedAt * 1000) ?? ''} · ${relativeTime(row.addedAt * 1000, Date.now(), locale.value)}`;
const clientLabel = (client: DownloadClient) => SERVICE_SETTINGS[client].label;
const clientColor = (client: DownloadClient) => serviceColor(client, theme.dark.value);
const clientOptions = computed(() => [
  { value: 'all' as const, label: t('downloads.unified.all'), count: rows.value.length },
  ...clients.value.map((client) => ({
    value: client,
    label: clientLabel(client),
    count: rows.value.filter((row) => row.client === client).length,
  })),
]);
const stateItems = computed(() => [
  { value: 'all', title: t('downloads.unified.state_all') },
  { value: 'active', title: t('downloads.unified.states.active') },
  ...DOWNLOAD_STATES.map((state) => ({
    value: state,
    title: t(`downloads.unified.states.${state}`),
  })),
]);
const categoryItems = computed(() => [
  { value: '', title: t('downloads.unified.category_all') },
  ...[...new Set(rows.value.map((row) => row.category).filter(Boolean))]
    .sort()
    .map((category) => ({ value: category, title: category })),
]);
// Tout mettre en pause / tout reprendre : le client filtré, sinon tous les clients.
const bulkBusy = ref<'pause' | 'resume' | null>(null);
async function bulkAll(verb: 'pause' | 'resume'): Promise<void> {
  const targets = filters.client === 'all' ? clients.value : [filters.client];
  bulkBusy.value = verb;
  const results = await Promise.allSettled(
    targets.map((client) => {
      if (client === 'sabnzbd' || client === 'nzbget') {
        const api = usenetApi(client);
        return verb === 'pause' ? api.pauseAll() : api.resumeAll();
      }
      const api = torrentsApi(client);
      if (TORRENT_CAPABILITIES[client].pauseAllRoute)
        return verb === 'pause' ? api.pauseAll() : api.resumeAll();
      return api.bulk(verb, ['all']);
    }),
  );
  bulkBusy.value = null;
  if (results.some((result) => result.status === 'rejected')) notify.error('error.generic.message');
  else
    notify.success(
      verb === 'pause' ? 'downloads.unified.toast_paused' : 'downloads.unified.toast_resumed',
    );
  for (const client of targets) void refreshClient(client);
}

async function toggle(row: DownloadRow): Promise<void> {
  const verb = row.paused ? 'resume' : 'pause';
  try {
    if (row.kind === 'torrent')
      await torrentsApi(row.client as TorrentClientId).torrent(row.id, verb);
    else await usenetApi(row.client as UsenetClientId).item(row.id, verb);
    notify.success(verb === 'pause' ? 'qbittorrent.toast.paused' : 'qbittorrent.toast.resumed');
    void queryClient.invalidateQueries({ queryKey: ['downloads', 'unified', row.client] });
  } catch {
    notify.error('error.generic.message');
  }
}
// ── Torrents : fiche, suppression, ajout, limites (fenêtres des pages des clients) ──
const torrentData = (client: TorrentClientId) =>
  torrents.value[torrentClients.value.indexOf(client)]?.data ?? null;
const refreshClient = (client: DownloadClient) =>
  queryClient.invalidateQueries({ queryKey: ['downloads', 'unified', client] });

const detail = ref<{ client: TorrentClientId; hash: string } | null>(null);
// Grand écran : la fiche complète ; mobile : l'écran de détail (plan des
// écarts B5), qui ouvre la fiche complète pour les fichiers, trackers et pairs.
const fullSheet = ref(false);
const detailOpen = computed({
  get: () => detail.value !== null && (mdAndUp.value || fullSheet.value),
  set: (value: boolean) => {
    if (value) return;
    if (mdAndUp.value) detail.value = null;
    fullSheet.value = false;
  },
});
const mobileOpen = computed({
  get: () => detail.value !== null && !mdAndUp.value,
  set: (value: boolean) => {
    if (!value) {
      detail.value = null;
      fullSheet.value = false;
    }
  },
});
const detailClient = computed<TorrentClientId>(() => detail.value?.client ?? 'qbittorrent');
const detailTorrent = computed(
  () =>
    torrentData(detailClient.value)?.torrents.find((row) => row.hash === detail.value?.hash) ??
    null,
);
const { t: tt, tk, say } = useTorrentI18n(() => detailClient.value);
function open(row: DownloadRow): void {
  if (row.kind === 'torrent')
    detail.value = { client: row.client as TorrentClientId, hash: row.id };
  else if (isUsenetClientId(row.client)) usenetDetail.value = { client: row.client, id: row.id };
}

// Usenet : fiche d'un élément et sa suppression confirmée (plan des écarts B6).
const usenetDetail = ref<{ client: UsenetClientId; id: string } | null>(null);
const usenetItem = computed(() => {
  const current = usenetDetail.value;
  if (current === null) return null;
  const data = usenet.value[usenetClients.value.indexOf(current.client)]?.data;
  return data?.items.find((item) => item.id === current.id) ?? null;
});
const usenetDeleteOpen = ref(false);
async function deleteUsenet(): Promise<void> {
  const current = usenetDetail.value;
  if (current === null) return;
  try {
    await usenetApi(current.client).item(current.id, 'delete');
    notify.success('usenet.toast.deleted');
    usenetDetail.value = null;
    await refreshClient(current.client);
  } catch (error) {
    notify.error('common.labels.text', { text: apiErrorText(error, t, 'usenet.toast.error') });
  }
}

const deleteOpen = ref(false);
const deleteHash = ref<string | null>(null);
function askDelete(hash: string): void {
  deleteHash.value = hash;
  deleteOpen.value = true;
}
async function confirmDelete(deleteFiles: boolean): Promise<void> {
  const hash = deleteHash.value;
  const client = detailClient.value;
  if (hash === null) return;
  try {
    await torrentsApi(client).torrent(hash, 'delete', { deleteFiles });
    say.success(
      tk('toast.bulk_deleted_tpl', { count: 1 }) +
        (deleteFiles ? tk('toast.bulk_deleted_with_files_suffix') : ''),
    );
    if (detail.value?.hash === hash) detail.value = null;
    await refreshClient(client);
  } catch (error) {
    say.error(apiErrorText(error, tt, 'qbittorrent.toast.error_generic'));
  }
}

// Ajout et limites : le client torrent filtré, sinon choisi dans un menu.
const targets = computed<TorrentClientId[]>(() =>
  (torrentClients.value as string[]).includes(filters.client)
    ? [filters.client as TorrentClientId]
    : torrentClients.value,
);
// Ajout : aussi les clients Usenet (liens et fichiers NZB, plan des écarts B6).
const addTargets = computed<DownloadClient[]>(() =>
  filters.client === 'all'
    ? clients.value
    : clients.value.filter((client) => client === filters.client),
);
const kindTargets = (kind: 'add' | 'limits'): DownloadClient[] =>
  kind === 'add' ? addTargets.value : targets.value;
const kinds = computed(() =>
  (['limits', 'add'] as const).filter((kind) => kindTargets(kind).length > 0),
);
const dialogClient = ref<TorrentClientId>('qbittorrent');
const addOpen = ref(false);
const limitsOpen = ref(false);
const usenetAddClient = ref<UsenetClientId | null>(null);
const usenetAddOpen = computed({
  get: () => usenetAddClient.value !== null,
  set: (value: boolean) => {
    if (!value) usenetAddClient.value = null;
  },
});
// Catégories du client Usenet choisi pour l'ajout.
const usenetCategories = useQuery({
  queryKey: computed(() => ['usenet', usenetAddClient.value ?? 'sabnzbd', 'overview']),
  queryFn: ({ signal }) => usenetApi(usenetAddClient.value ?? 'sabnzbd').overview(signal),
  enabled: usenetAddOpen,
  retry: false,
});
function openFor(kind: 'add' | 'limits', client: DownloadClient): void {
  if (isUsenetClientId(client)) {
    if (kind === 'add') usenetAddClient.value = client;
    return;
  }
  dialogClient.value = client;
  if (kind === 'add') addOpen.value = true;
  else limitsOpen.value = true;
}

const bulkLabel = (verb: 'pause' | 'resume') =>
  t(verb === 'pause' ? 'downloads.unified.pause_all' : 'downloads.unified.resume_all');
const actionLabel = (kind: 'add' | 'limits') =>
  kind === 'add' ? tk('toolbar.add') : t('usenet.toolbar.speed_limit');
const eta = (row: DownloadRow) =>
  row.state === 'downloading' && row.eta !== null ? duration(row.eta) : '—';
const speed = (value: number) => (value > 0 ? format.speed(value) : '—');
// Ligne d'état mobile : avancement d'un téléchargement (valeurs connues), envoi
// d'un torrent en partage, sinon la taille.
function rowMeta(row: DownloadRow): string {
  if (row.state === 'downloading')
    return [`${Math.round(row.progress)} %`, speed(row.down), eta(row)]
      .filter((part) => part !== '—')
      .join(' · ');
  if (row.state === 'seeding' && row.up > 0) return `↑ ${speed(row.up)}`;
  return format.bytes(row.size);
}
// VPN : la ville en valeur (tuile étroite), le pays et l'IP publique en détail.
const vpnPlace = computed(() => vpn.data.value?.city ?? vpn.data.value?.country ?? '—');
const vpnDetail = computed(() => {
  const data = vpn.data.value;
  if (!data) return undefined;
  return [data.city ? data.country : null, data.publicIp].filter(Boolean).join(' · ') || undefined;
});
</script>

<template>
  <v-container fluid class="downloads py-4" data-test="downloads-page">
    <PageHeader
      :title="t('qbittorrent.page_title')"
      :subtitle="
        clients.length > 0
          ? t('downloads.unified.subtitle', { count: rows.length, clients: connected })
          : null
      "
    >
      <!-- Grand écran : pause et reprise générales, limite de débit, ajout. -->
      <template v-if="session.isAdmin && mdAndUp" #default>
        <v-btn
          v-for="verb in ['pause', 'resume'] as const"
          :key="verb"
          :icon="verb === 'pause' ? msPauseFill : msPlayArrowFill"
          variant="outlined"
          :loading="bulkBusy === verb"
          :aria-label="bulkLabel(verb)"
          :title="bulkLabel(verb)"
          :data-test="`downloads-${verb}-all`"
          @click="bulkAll(verb)"
        />
        <template v-for="kind in kinds" :key="kind">
          <v-btn
            v-if="kindTargets(kind).length === 1"
            :prepend-icon="kind === 'add' ? msAdd : msSpeed"
            :color="kind === 'add' ? 'primary' : undefined"
            :variant="kind === 'add' ? 'flat' : 'outlined'"
            :data-test="`downloads-${kind}`"
            @click="openFor(kind, kindTargets(kind)[0] ?? 'qbittorrent')"
            >{{ actionLabel(kind) }}</v-btn
          >
          <v-menu v-else location="bottom end">
            <template #activator="{ props: activator }">
              <v-btn
                v-bind="activator"
                :prepend-icon="kind === 'add' ? msAdd : msSpeed"
                :color="kind === 'add' ? 'primary' : undefined"
                :variant="kind === 'add' ? 'flat' : 'outlined'"
                :data-test="`downloads-${kind}`"
                >{{ actionLabel(kind) }}</v-btn
              >
            </template>
            <v-list density="compact" nav :aria-label="actionLabel(kind)">
              <v-list-item
                v-for="client in kindTargets(kind)"
                :key="client"
                :title="clientLabel(client)"
                :data-test="`downloads-${kind}-${client}`"
                @click="openFor(kind, client)"
              >
                <template #prepend>
                  <ServiceDot :color="clientColor(client)" class="me-3" />
                </template>
              </v-list-item>
            </v-list>
          </v-menu>
        </template>
      </template>
      <!-- Mobile : l'ajout en bouton, le reste dans le menu « ⋮ » (le titre garde sa place). -->
      <template v-else-if="session.isAdmin" #default>
        <v-menu v-if="addTargets.length > 0" location="bottom end">
          <template #activator="{ props: activator }">
            <v-btn
              v-bind="addTargets.length > 1 ? activator : {}"
              :icon="msAdd"
              color="primary"
              variant="flat"
              :aria-label="actionLabel('add')"
              data-test="downloads-add"
              @click="addTargets.length === 1 && openFor('add', addTargets[0] ?? 'qbittorrent')"
            />
          </template>
          <v-list density="compact" nav :aria-label="actionLabel('add')">
            <v-list-item
              v-for="client in addTargets"
              :key="client"
              :title="clientLabel(client)"
              :data-test="`downloads-add-${client}`"
              @click="openFor('add', client)"
            >
              <template #prepend>
                <ServiceDot :color="clientColor(client)" class="me-3" />
              </template>
            </v-list-item>
          </v-list>
        </v-menu>
        <v-menu location="bottom end">
          <template #activator="{ props: activator }">
            <v-btn
              v-bind="activator"
              :icon="msMoreVert"
              variant="text"
              :aria-label="t('common.action.more_actions')"
              data-test="downloads-more"
            />
          </template>
          <v-list density="compact" nav>
            <v-list-item
              v-for="verb in ['pause', 'resume'] as const"
              :key="verb"
              :prepend-icon="verb === 'pause' ? msPauseFill : msPlayArrowFill"
              :title="bulkLabel(verb)"
              :data-test="`downloads-${verb}-all`"
              @click="bulkAll(verb)"
            />
            <v-list-item
              v-for="client in targets"
              :key="client"
              :prepend-icon="msSpeed"
              :title="
                targets.length > 1
                  ? `${actionLabel('limits')} · ${clientLabel(client)}`
                  : actionLabel('limits')
              "
              :data-test="targets.length > 1 ? `downloads-limits-${client}` : 'downloads-limits'"
              @click="openFor('limits', client)"
            />
          </v-list>
        </v-menu>
      </template>
    </PageHeader>
    <EmptyState
      v-if="clients.length === 0"
      :title="t('downloads.none')"
      data-test="downloads-empty"
    />
    <template v-else>
      <!-- Indicateurs -->
      <section class="downloads__stats mb-5" :aria-label="t('dashboard.home.stats_label')">
        <StatTile
          :label="t('downloads.unified.receive')"
          :value="speed(stats.down)"
          data-test="downloads-receive"
        />
        <StatTile
          :label="t('downloads.unified.send')"
          :value="speed(stats.up)"
          :detail="
            stats.ratio === null
              ? undefined
              : t('downloads.unified.ratio', { ratio: stats.ratio.toFixed(2) })
          "
          data-test="downloads-send"
        />
        <StatTile
          v-if="stats.free !== null"
          :label="t('downloads.unified.free')"
          :value="format.bytes(stats.free)"
          :color="gauge && gauge.used >= 90 ? 'warning' : undefined"
          data-test="downloads-free"
        >
          <template v-if="gauge" #detail>
            <span class="disk-gauge" :title="gauge.path">
              <span
                class="disk-gauge__bar"
                role="meter"
                :aria-valuenow="gauge.used"
                aria-valuemin="0"
                aria-valuemax="100"
                :aria-label="t('downloads.unified.disk_used', { percent: gauge.used })"
                ><span :style="{ width: `${gauge.used}%` }"
              /></span>
              <span class="disk-gauge__text">{{
                t('downloads.unified.disk_of', { total: format.bytes(gauge.total) })
              }}</span>
            </span>
          </template>
        </StatTile>
        <StatTile
          v-if="vpn.data.value"
          :label="t('downloads.unified.vpn')"
          :value="vpnPlace"
          :detail="vpnDetail"
          :color="vpn.data.value.ok ? 'success' : 'error'"
          data-test="downloads-vpn"
        />
      </section>

      <!-- Filtres : client (avec compteur), état, catégorie -->
      <div class="downloads__filters mb-3">
        <FilterChips
          v-if="!singleClient"
          v-model="filters.client"
          :options="clientOptions"
          :label="t('downloads.unified.client')"
          test-prefix="downloads-client"
          class="downloads__clients"
        />
        <div class="downloads__selects">
          <v-select
            v-model="filters.state"
            :items="stateItems"
            :label="t('downloads.unified.state')"
            hide-details
            class="downloads__select"
            data-test="downloads-state"
          />
          <v-select
            v-model="filters.category"
            :items="categoryItems"
            :label="t('downloads.unified.category')"
            hide-details
            class="downloads__select"
            data-test="downloads-category"
          />
          <v-select
            v-model="sort"
            :items="sortItems"
            :label="t('downloads.unified.sort')"
            hide-details
            class="downloads__select"
            data-test="downloads-sort"
          />
        </div>
      </div>
      <v-alert
        v-for="client in unreachable"
        :key="client"
        type="warning"
        variant="tonal"
        density="compact"
        class="mb-2"
        data-test="downloads-unreachable"
        >{{ t('sidebar.health.incident', { name: clientLabel(client) }) }}</v-alert
      >
      <v-progress-linear v-if="loading" indeterminate color="primary" class="mb-2" />

      <p v-if="!loading && visible.length === 0" class="text-body-medium text-muted py-4">
        {{ t('downloads.unified.empty') }}
      </p>
      <!-- Grand écran : tableau, défilement horizontal sous 880 px -->
      <div v-else-if="mdAndUp" class="downloads__table-wrap">
        <table class="downloads__table" data-test="downloads-table">
          <thead>
            <tr>
              <th>{{ t('downloads.unified.columns.name') }}</th>
              <th v-if="!singleClient" class="downloads__col-client">
                {{ t('downloads.unified.columns.client') }}
              </th>
              <th class="downloads__progress-col">{{ t('downloads.unified.columns.progress') }}</th>
              <th class="text-end downloads__col-size">
                {{ t('downloads.unified.columns.size') }}
              </th>
              <th
                class="text-end downloads__col-speed"
                :aria-label="t('downloads.unified.receive')"
              >
                ↓
              </th>
              <th class="text-end downloads__col-speed" :aria-label="t('downloads.unified.send')">
                ↑
              </th>
              <th class="text-end downloads__col-eta">{{ t('downloads.unified.columns.eta') }}</th>
              <th class="text-end downloads__col-added">
                {{ t('downloads.unified.columns.added') }}
              </th>
              <th class="downloads__col-actions">
                <span class="d-sr-only">{{ t('qbittorrent.table.actions') }}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in visible" :key="row.key" data-test="download-row">
              <td class="downloads__name">
                <button
                  type="button"
                  class="downloads__open mono text-truncate"
                  :title="row.name"
                  data-test="download-open"
                  @click="open(row)"
                >
                  {{ row.name }}
                </button>
                <span class="downloads__sub">
                  <StatusDot :color="DOWNLOAD_STATE_COLORS[row.state]" :label="t(row.labelKey)" />
                  <span v-if="row.category" class="text-muted">· {{ row.category }}</span>
                </span>
              </td>
              <td v-if="!singleClient">
                <span class="downloads__client">
                  <ServiceDot :color="clientColor(row.client)" />{{ clientLabel(row.client) }}
                </span>
              </td>
              <td>
                <span class="downloads__progress">
                  <span class="downloads__bar" aria-hidden="true">
                    <span
                      :class="`bg-${DOWNLOAD_STATE_COLORS[row.state]}`"
                      :style="{ width: `${row.progress}%` }"
                    />
                  </span>
                  <span class="mono">{{ Math.round(row.progress) }} %</span>
                </span>
              </td>
              <td class="mono text-end">{{ format.bytes(row.size) }}</td>
              <td class="mono text-end">{{ speed(row.down) }}</td>
              <td class="mono text-end">{{ speed(row.up) }}</td>
              <td class="mono text-end">{{ eta(row) }}</td>
              <td class="mono text-end" :title="addedTitle(row)" data-test="download-added">
                {{ added(row) }}
              </td>
              <td class="text-end">
                <v-btn
                  v-if="session.isAdmin"
                  :icon="row.paused ? msPlayArrowFill : msPauseFill"
                  variant="text"
                  size="small"
                  :aria-label="
                    t(row.paused ? 'downloads.unified.resume' : 'downloads.unified.pause')
                  "
                  :title="t(row.paused ? 'downloads.unified.resume' : 'downloads.unified.pause')"
                  data-test="download-toggle"
                  @click="toggle(row)"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <!-- Mobile : liste compacte -->
      <ul v-else class="downloads__list" data-test="downloads-list">
        <li v-for="row in visible" :key="row.key" class="downloads__item" data-test="download-row">
          <button
            type="button"
            class="downloads__open downloads__item-name mono text-truncate"
            :title="row.name"
            data-test="download-open"
            @click="open(row)"
          >
            {{ row.name }}
          </button>
          <span class="downloads__bar downloads__bar--full" aria-hidden="true">
            <span
              :class="`bg-${DOWNLOAD_STATE_COLORS[row.state]}`"
              :style="{ width: `${row.progress}%` }"
            />
          </span>
          <span class="downloads__item-meta">
            <StatusDot :color="DOWNLOAD_STATE_COLORS[row.state]" :label="t(row.labelKey)" />
            <span class="mono text-muted">{{ rowMeta(row) }}</span>
            <v-btn
              v-if="session.isAdmin"
              :icon="row.paused ? msPlayArrowFill : msPauseFill"
              variant="text"
              size="small"
              :aria-label="t(row.paused ? 'downloads.unified.resume' : 'downloads.unified.pause')"
              data-test="download-toggle"
              @click="toggle(row)"
            />
          </span>
        </li>
      </ul>
      <p v-if="truncated" class="text-body-small text-muted mt-2">
        {{ t('downloads.unified.truncated', { count: PER_CLIENT }) }}
      </p>
    </template>
    <UsenetDetailDialog
      :client="usenetDetail?.client ?? 'sabnzbd'"
      :item="usenetItem"
      @close="usenetDetail = null"
      @delete="usenetDeleteOpen = true"
    />
    <ConfirmDialog
      v-model="usenetDeleteOpen"
      :message="t('usenet.actions.delete_confirm')"
      :confirm-label="t('usenet.actions.delete')"
      danger
      @confirm="deleteUsenet"
    />
    <UsenetAddDialog
      v-model="usenetAddOpen"
      :client="usenetAddClient ?? 'sabnzbd'"
      :categories="usenetCategories.data.value?.categories ?? []"
      @added="usenetAddClient && refreshClient(usenetAddClient)"
    />
    <TorrentMobileDetail
      v-model="mobileOpen"
      :client="detailClient"
      :torrent="detailTorrent"
      @delete="askDelete"
      @details="fullSheet = true"
      @changed="refreshClient(detailClient)"
    />
    <TorrentDetailDialog
      v-model="detailOpen"
      :client="detailClient"
      :torrent="detailTorrent"
      :categories="torrentData(detailClient)?.categories ?? []"
      @delete="askDelete"
      @changed="refreshClient(detailClient)"
    />
    <TorrentDeleteDialog
      v-model="deleteOpen"
      :client="detailClient"
      :count="1"
      :name="detailTorrent?.name ?? null"
      @confirm="confirmDelete"
    />
    <TorrentAddDialog
      v-model="addOpen"
      :client="dialogClient"
      :categories="torrentData(dialogClient)?.categories ?? []"
      @added="refreshClient(dialogClient)"
    />
    <TorrentLimitsDialog
      v-model="limitsOpen"
      :client="dialogClient"
      :stats="torrentData(dialogClient)?.stats ?? null"
      @changed="refreshClient(dialogClient)"
    />
  </v-container>
</template>

<style scoped>
.disk-gauge {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.disk-gauge__bar {
  display: block;
  height: 4px;
  overflow: hidden;
  border-radius: 2px;
  background: rgb(var(--v-theme-surface-alt));
}
.disk-gauge__bar span {
  display: block;
  height: 100%;
  border-radius: 2px;
  background: var(--stat-color, rgb(var(--v-theme-primary)));
}
.disk-gauge__text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.downloads__stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 12px;
}
@media (max-width: 599px) {
  .downloads__stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.downloads__filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
}
.downloads__clients {
  flex: 1 1 auto;
}
.downloads__selects {
  display: flex;
  gap: 8px;
  margin-left: auto;
}
.downloads__select {
  width: 180px;
}
@media (max-width: 959px) {
  .downloads__clients {
    flex-basis: 100%;
  }
  .downloads__selects {
    flex: 1 1 100%;
    margin-left: 0;
  }
  .downloads__select {
    flex: 1 1 0;
    width: auto;
  }
}
/* Tableau : en carte, défilement horizontal sous 880 px. */
.downloads__table-wrap {
  overflow-x: auto;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--hb-radius-card);
  background: rgb(var(--v-theme-surface));
}
.downloads__table {
  width: 100%;
  min-width: 880px;
  table-layout: fixed;
  border-collapse: collapse;
  font-size: 0.8125rem;
}
.downloads__table th {
  padding: 12px 16px;
  vertical-align: middle;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
  font-weight: 500;
  text-align: start;
  white-space: nowrap;
}
/* Colonnes numériques : en-tête aligné sur les valeurs (la règle ci-dessus l'emporte sinon). */
.downloads__table th.text-end {
  text-align: end;
}
.downloads__table td {
  padding: 10px 16px;
  vertical-align: middle;
  border-top: 1px solid rgb(var(--v-theme-divider));
  white-space: nowrap;
}
.downloads__table tbody tr:first-child td {
  border-top: 0;
}
.downloads__name {
  overflow: hidden;
}
.downloads__name > .mono {
  display: block;
}
/* Nom d'un torrent : bouton qui ouvre sa fiche. */
.downloads__open {
  display: block;
  max-width: 100%;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  /* Taille héritée, police mono gardée (classe `mono`). */
  font-size: inherit;
  line-height: inherit;
  text-align: start;
  cursor: pointer;
}
.downloads__open:hover,
.downloads__open:focus-visible {
  color: rgb(var(--v-theme-link));
  text-decoration: underline;
}
.downloads__sub {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 2px;
  font-size: 0.75rem;
}
.downloads__client {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
/* Progression : la barre prend toute la place de sa colonne. */
/*
 * Largeurs fixes : colonnes de valeurs à leur taille, progression sur un cinquième
 * de la largeur, le nom (tronqué) prend le reste.
 */
.downloads__progress-col {
  width: 20%;
}
.downloads__col-client {
  width: 130px;
}
.downloads__col-size {
  width: 90px;
}
.downloads__col-speed {
  width: 90px;
}
.downloads__col-eta {
  width: 70px;
}
.downloads__col-added {
  width: 110px;
}
.downloads__col-actions {
  width: 60px;
}
.downloads__progress {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
}
.downloads__progress > .downloads__bar {
  flex: 1 1 auto;
  width: auto;
  min-width: 80px;
}
.downloads__bar {
  display: block;
  width: 140px;
  height: 6px;
  overflow: hidden;
  border-radius: 3px;
  background: rgb(var(--v-theme-control));
}
.downloads__bar > span {
  display: block;
  height: 100%;
  border-radius: 3px;
}
.downloads__bar--full {
  width: 100%;
}
.downloads__list {
  margin: 0;
  padding: 0;
  overflow: hidden;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--hb-radius-card);
  background: rgb(var(--v-theme-surface));
  list-style: none;
}
.downloads__item {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px 6px;
}
.downloads__item + .downloads__item {
  border-top: 1px solid rgb(var(--v-theme-divider));
}
.downloads__item-name {
  font-size: 0.8125rem;
}
.downloads__item-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 36px;
  font-size: 0.75rem;
}
</style>
