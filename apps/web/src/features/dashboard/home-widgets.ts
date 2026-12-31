// SPDX-License-Identifier: AGPL-3.0-or-later
// Catalogue des widgets de l'accueil (lot 9) : composant, libellé et condition
// d'affichage de chacun. Un widget dont le service n'est pas lisible par le
// compte (`configured`, calculé selon ses droits) n'est ni affiché ni proposé
// à l'ajout ; il garde sa place dans la disposition enregistrée. Chaque
// widget se masque aussi seul quand il n'a rien à montrer. Les widgets des
// lots 9.2 et 9.3 (Reprendre, Statut des services, Débit…) ne sont pas dans la disposition
// par défaut : on les ajoute depuis le catalogue.

import {
  TORRENT_CLIENTS,
  dashboardSectionLabelKey,
  isHomeAdminWidget,
  type AccessLevel,
  type DashboardPage,
  type DashboardSection,
  type HomeWidgetId,
  type ServiceId,
} from '@hubarr/shared';
import { h, type Component, type FunctionalComponent } from 'vue';
import AttentionCard from './AttentionCard.vue';
import HomeStats from './HomeStats.vue';
import ActivityCard from './cards/ActivityCard.vue';
import AudiobookshelfListeningCard from './cards/AudiobookshelfListeningCard.vue';
import AudiobookshelfRecentCard from './cards/AudiobookshelfRecentCard.vue';
import BookorbitReadingCard from './cards/BookorbitReadingCard.vue';
import BookorbitRecentCard from './cards/BookorbitRecentCard.vue';
import GpuCard from './cards/GpuCard.vue';
import DisksCard from './cards/DisksCard.vue';
import DownloadsCard from './cards/DownloadsCard.vue';
import HealthCard from './cards/HealthCard.vue';
import QueueCard from './cards/QueueCard.vue';
import RecentRow from './cards/RecentRow.vue';
import RecommendedRow from './cards/RecommendedRow.vue';
import RequestsCard from './cards/RequestsCard.vue';
import RequestTrackingCard from './cards/RequestTrackingCard.vue';
import TransmissionCard from './cards/TransmissionCard.vue';
import TrendingRow from './cards/TrendingRow.vue';
import UpcomingCard from './cards/UpcomingCard.vue';
import WatchlistRow from './cards/WatchlistRow.vue';
import MyRequestsCard from './cards/MyRequestsCard.vue';
import ResumeCard from './cards/ResumeCard.vue';
import SearchCard from './cards/SearchCard.vue';
import StatusCard from './cards/StatusCard.vue';
import TrueNasCard from './cards/TrueNasCard.vue';
import TrueNasDiskIoCard from './cards/TrueNasDiskIoCard.vue';
import TrueNasNetworkCard from './cards/TrueNasNetworkCard.vue';
import TodayCard from './cards/TodayCard.vue';
import UpdatesCard from './cards/UpdatesCard.vue';
import WatchStatsCard from './cards/WatchStatsCard.vue';
import NotificationsCard from './cards/NotificationsCard.vue';
import ShortcutsCard from './cards/ShortcutsCard.vue';
import PersonalStatsCard from './cards/PersonalStatsCard.vue';
import ReclaimableCard from './cards/ReclaimableCard.vue';
import StorageForecastCard from './cards/StorageForecastCard.vue';
import ThroughputCard from './cards/ThroughputCard.vue';
import WeeklyDigestCard from './cards/WeeklyDigestCard.vue';
import SubtitlesCard from './cards/SubtitlesCard.vue';
import IndexerStatsCard from './cards/IndexerStatsCard.vue';
import ServerLoadCard from './cards/ServerLoadCard.vue';
import { SERVER_LOAD_MIN_SOURCES, serverLoadSources } from './server-load';

type Configured = DashboardPage['configured'];

/** Compte connecté : rôle (widgets réservés aux admins) et droits utiles. */
export interface HomeWidgetViewer {
  admin: boolean;
  /**
   * Le compte peut traiter au moins un type d'élément du widget « À faire »
   * (`canActOnAttention`) ; sinon le widget n'est ni affiché ni proposé (#413).
   */
  act: boolean;
}

/**
 * Services sur lesquels « À faire » propose une action : imports et manquants
 * (Radarr, Sonarr), téléchargements bloqués (clients torrent, Lidarr,
 * Chaptarr), demandes (Seerr), indexeurs (Prowlarr). Les services injoignables
 * ne concernent que les admins.
 */
export const ATTENTION_ACTION_SERVICES = [
  'radarr',
  'sonarr',
  'lidarr',
  'chaptarr',
  'seerr',
  'prowlarr',
  ...TORRENT_CLIENTS,
] as const satisfies readonly ServiceId[];

/** Le compte a-t-il un droit d'écriture utile au widget « À faire » ? */
export function canActOnAttention(
  admin: boolean,
  can: (service: ServiceId, slug: null, level: AccessLevel) => boolean,
): boolean {
  return admin || ATTENTION_ACTION_SERVICES.some((service) => can(service, null, 'write'));
}

interface HomeWidgetDef {
  component: Component;
  /** Clé i18n du nom du widget (mode édition, catalogue, annonces). */
  labelKey: string;
  /**
   * Service requis, lisible par le compte. Le rôle ne se règle pas ici :
   * `HOME_ADMIN_WIDGETS` (partagé avec le serveur), voir `widgetAvailable`.
   */
  available: (configured: Configured, viewer: HomeWidgetViewer) => boolean;
}

const always = () => true;

/** Statistiques personnelles d'un service à clé personnelle (#527, #619). */
const personalStats = (service: 'bookorbit' | 'audiobookshelf'): FunctionalComponent => {
  const card: FunctionalComponent = () => h(PersonalStatsCard, { service });
  card.displayName = `${service}StatsCard`;
  return card;
};
const libraries = (c: Configured) => c.radarr || c.sonarr;
const section = (key: DashboardSection) => dashboardSectionLabelKey(key);

export const HOME_WIDGET_DEFS: Record<HomeWidgetId, HomeWidgetDef> = {
  stats: { component: HomeStats, labelKey: 'dashboard.home.stats_label', available: always },
  // Ticket #413 : seulement pour un compte qui peut traiter quelque chose.
  attention: {
    component: AttentionCard,
    labelKey: 'dashboard.attention.title',
    available: (_c, viewer) => viewer.act,
  },
  // File des livres audio (#539) : le widget s'affiche aussi avec cette seule chaîne.
  queue: {
    component: QueueCard,
    labelKey: section('queue'),
    available: (c) => libraries(c) || c.audiobooks === true,
  },
  upcoming: { component: UpcomingCard, labelKey: section('upcoming'), available: libraries },
  recent: { component: RecentRow, labelKey: section('recent'), available: libraries },
  disks: { component: DisksCard, labelKey: section('disks'), available: libraries },
  downloads: {
    component: DownloadsCard,
    labelKey: section('downloads'),
    available: (c) => c.downloads,
  },
  requests: { component: RequestsCard, labelKey: section('requests'), available: (c) => c.seerr },
  health: { component: HealthCard, labelKey: section('health'), available: always },
  // Toutes les sources de lectures en cours (#603), comme la page Activité.
  plex: {
    component: ActivityCard,
    labelKey: section('plex'),
    available: (c) => c.tracearr || c.tautulli || c.plex || c.emby || c.jellyfin,
  },
  transmission: {
    component: TransmissionCard,
    labelKey: section('transmission'),
    available: (c) => c.transmission,
  },
  trending: { component: TrendingRow, labelKey: section('trending'), available: (c) => c.tmdb },
  watchlist: { component: WatchlistRow, labelKey: section('watchlist'), available: (c) => c.tmdb },
  // Lot 31 : il faut une source de lectures (Tracearr, ou Plex, Emby, Jellyfin lisibles).
  recommended: {
    component: RecommendedRow,
    labelKey: 'dashboard.recommended.title',
    available: (c) => c.tmdb && (c.tracearr || c.resume),
  },
  today: { component: TodayCard, labelKey: 'dashboard.today.title', available: libraries },
  resume: {
    component: ResumeCard,
    labelKey: 'dashboard.resume.title',
    available: (c) => c.resume,
  },
  status: { component: StatusCard, labelKey: 'dashboard.status.title', available: always },
  updates: {
    component: UpdatesCard,
    labelKey: 'dashboard.updates.title',
    available: always,
  },
  truenas: {
    component: TrueNasCard,
    labelKey: 'dashboard.truenas.title',
    available: (c) => c.truenas,
  },
  truenas_network: {
    component: TrueNasNetworkCard,
    labelKey: 'dashboard.truenas_network.title',
    available: (c) => c.truenas,
  },
  truenas_disk_io: {
    component: TrueNasDiskIoCard,
    labelKey: 'dashboard.truenas_disk_io.title',
    available: (c) => c.truenas,
  },
  watch_stats: {
    component: WatchStatsCard,
    labelKey: 'dashboard.watch_stats.title',
    available: (c) => c.tracearr || c.tautulli,
  },
  my_requests: {
    component: MyRequestsCard,
    labelKey: 'dashboard.my_requests.title',
    available: (c) => c.seerr,
  },
  search: { component: SearchCard, labelKey: 'dashboard.search.title', available: libraries },
  throughput: {
    component: ThroughputCard,
    labelKey: 'dashboard.throughput.title',
    available: (c) => c.downloads || c.gluetun,
  },
  notifications: {
    component: NotificationsCard,
    labelKey: 'dashboard.notifications.title',
    available: always,
  },
  shortcuts: { component: ShortcutsCard, labelKey: 'dashboard.shortcuts.title', available: always },
  // Lot 38 : mesures du monitoring, réservé aux admins comme la page Monitoring.
  storage_forecast: {
    component: StorageForecastCard,
    labelKey: 'dashboard.storage_forecast.title',
    available: always,
  },
  // Ticket #377 : derniers résultats du Nettoyage et des Fichiers orphelins,
  // réservé aux admins comme ces pages ; il faut Radarr ou Sonarr.
  reclaimable: {
    component: ReclaimableCard,
    labelKey: 'dashboard.reclaimable.title',
    available: libraries,
  },
  // Ticket #378 : la lecture de la page Résumé de la semaine, proposée dès
  // qu'un de ses services est lisible (`WEEKLY_DIGEST_SERVICES`).
  weekly_digest: {
    component: WeeklyDigestCard,
    labelKey: 'dashboard.weekly_digest.title',
    available: (c) =>
      c.radarr || c.sonarr || c.lidarr || c.chaptarr || c.tracearr || c.tautulli || c.plex,
  },
  // Ticket #379 : la lecture de l'accueil de Bazarr, proposée si Bazarr est lisible.
  subtitles: {
    component: SubtitlesCard,
    labelKey: 'dashboard.subtitles.title',
    available: (c) => c.bazarr,
  },
  // Ticket #383 : activité des indexeurs de Prowlarr sur 24 h, réservée aux admins.
  indexer_stats: {
    component: IndexerStatsCard,
    labelKey: 'dashboard.indexer_stats.title',
    available: (c) => c.prowlarr,
  },
  // Ticket #382 : TrueNAS, lectures et téléchargements mis en regard, réservé
  // aux admins ; proposé dès que deux de ces sources sont lisibles.
  server_load: {
    component: ServerLoadCard,
    labelKey: 'dashboard.server_load.title',
    available: (c) => serverLoadSources(c).length >= SERVER_LOAD_MIN_SOURCES,
  },
  // Ticket #380 : étape réelle des demandes Seerr, d'après Radarr ou Sonarr.
  request_tracking: {
    component: RequestTrackingCard,
    labelKey: 'dashboard.request_tracking.title',
    available: (c) => c.seerr && (c.radarr || c.sonarr),
  },
  // #507 : livres de BookOrbit (compte propriétaire de la clé), service lisible.
  bookorbit_recent: {
    component: BookorbitRecentCard,
    labelKey: 'dashboard.bookorbit.recent_title',
    available: (c) => c.bookorbit === true,
  },
  bookorbit_reading: {
    component: BookorbitReadingCard,
    labelKey: 'dashboard.bookorbit.reading_title',
    available: (c) => c.bookorbit === true,
  },
  // #527 : statistiques de lecture (onglet « Mon BookOrbit » de la page Activité) : clé personnelle du compte.
  bookorbit_stats: {
    component: personalStats('bookorbit'),
    labelKey: 'dashboard.bookorbit_stats.title',
    available: (c) => c.myBookorbit === true,
  },
  // #617 : livres audio d'Audiobookshelf (utilisateur de la clé), service lisible.
  audiobookshelf_recent: {
    component: AudiobookshelfRecentCard,
    labelKey: 'dashboard.audiobookshelf.recent_title',
    available: (c) => c.audiobookshelf === true,
  },
  audiobookshelf_listening: {
    component: AudiobookshelfListeningCard,
    labelKey: 'dashboard.audiobookshelf.listening_title',
    available: (c) => c.audiobookshelf === true,
  },
  // Vikunja #308 : cartes graphiques lues par gpu-dashboard, réservé aux admins comme leur page.
  gpu: {
    component: GpuCard,
    labelKey: 'dashboard.gpu.title',
    available: (c) => c.gpu === true,
  },
  // #619 : statistiques d'écoute (onglet « Mon Audiobookshelf ») : clé personnelle du compte.
  audiobookshelf_stats: {
    component: personalStats('audiobookshelf'),
    labelKey: 'dashboard.audiobookshelf_stats.title',
    available: (c) => c.myAudiobookshelf === true,
  },
};

/**
 * Widget utilisable par le compte : rôle (`HOME_ADMIN_WIDGETS`, même règle
 * que le serveur, ticket #396) puis services lisibles (et droits utiles).
 */
export function widgetAvailable(
  id: HomeWidgetId,
  configured: Configured,
  viewer: HomeWidgetViewer,
): boolean {
  return (
    (viewer.admin || !isHomeAdminWidget(id)) && HOME_WIDGET_DEFS[id].available(configured, viewer)
  );
}

/**
 * Groupes de la fenêtre « Ajouter des widgets », dans l'ordre d'affichage :
 * chaque widget est rangé sous le service (ou la famille de services) dont il
 * montre les données.
 */
export const HOME_WIDGET_GROUPS = [
  'general',
  'libraries',
  'downloads',
  'playback',
  'books',
  'requests',
  'discover',
  'monitoring',
] as const;
export type HomeWidgetGroup = (typeof HOME_WIDGET_GROUPS)[number];

export const HOME_WIDGET_GROUP: Record<HomeWidgetId, HomeWidgetGroup> = {
  stats: 'general',
  attention: 'general',
  search: 'general',
  shortcuts: 'general',
  queue: 'libraries',
  upcoming: 'libraries',
  recent: 'libraries',
  today: 'libraries',
  disks: 'libraries',
  reclaimable: 'libraries',
  weekly_digest: 'libraries',
  subtitles: 'libraries',
  downloads: 'downloads',
  transmission: 'downloads',
  throughput: 'downloads',
  indexer_stats: 'downloads',
  plex: 'playback',
  resume: 'playback',
  watch_stats: 'playback',
  requests: 'requests',
  my_requests: 'requests',
  request_tracking: 'requests',
  trending: 'discover',
  recommended: 'discover',
  watchlist: 'discover',
  health: 'monitoring',
  status: 'monitoring',
  updates: 'monitoring',
  truenas: 'monitoring',
  truenas_network: 'monitoring',
  truenas_disk_io: 'monitoring',
  notifications: 'monitoring',
  storage_forecast: 'monitoring',
  server_load: 'monitoring',
  gpu: 'monitoring',
  bookorbit_recent: 'books',
  bookorbit_reading: 'books',
  bookorbit_stats: 'books',
  audiobookshelf_recent: 'books',
  audiobookshelf_listening: 'books',
  audiobookshelf_stats: 'books',
};

/** Widgets proposés, rangés par groupe (ordre du catalogue) ; groupes vides omis. */
export function groupedCatalog(
  ids: readonly HomeWidgetId[],
): { group: HomeWidgetGroup; ids: HomeWidgetId[] }[] {
  return HOME_WIDGET_GROUPS.map((group) => ({
    group,
    ids: ids.filter((id) => HOME_WIDGET_GROUP[id] === group),
  })).filter((entry) => entry.ids.length > 0);
}

/** Services dont chaque groupe du catalogue montre les données (intertitre). */
export const HOME_WIDGET_GROUP_SERVICES: Record<HomeWidgetGroup, readonly ServiceId[]> = {
  general: [],
  libraries: ['radarr', 'sonarr'],
  downloads: ['qbittorrent', 'transmission', 'deluge', 'sabnzbd', 'nzbget', 'gluetun'],
  playback: ['plex', 'emby', 'jellyfin', 'tautulli', 'tracearr'],
  books: ['bookorbit', 'audiobookshelf'],
  requests: ['seerr'],
  discover: ['tmdb'],
  monitoring: ['truenas', 'gpu'],
};

/**
 * Services configurés d'un groupe, dans l'ordre du groupe : l'intertitre du
 * catalogue les cite après le nom du groupe (« Téléchargements · qBittorrent »).
 */
export function groupServices(
  group: HomeWidgetGroup,
  configured: (id: ServiceId) => boolean,
): ServiceId[] {
  return HOME_WIDGET_GROUP_SERVICES[group].filter(configured);
}
