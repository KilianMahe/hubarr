// SPDX-License-Identifier: AGPL-3.0-or-later
// Entrées de la barre latérale (design/cinema/DESIGN.md §3) : services
// configurés, visibles dans le menu (`sidebar_hide_*`) et lisibles par le
// compte, rangés par usage et non plus par famille de services :
// - en tête : Accueil, Découvrir, Calendrier, Demandes ;
// - BIBLIOTHÈQUE : Films (Radarr), Séries (Sonarr), une ligne par instance
//   active, ou un lien direct s'il n'y en a qu'une ; Livres (Chaptarr et
//   BookOrbit, même principe), Audible ; Maintenance pour les
//   admins (onglets Nettoyage et Fichiers orphelins) ;
// - PIPELINE : Téléchargements (page unifiée), Indexeurs, Sous-titres, Activité ;
// - INFRASTRUCTURE : TrueNAS, Glances, Carte graphique et Hôte (admins) ; Services (page Monitoring, compteur des
//   services qui répondent) pour les admins.
// Un groupe qui ne garde qu'une entrée devient un lien direct vers elle.
// Chaque compte peut ensuite réordonner et masquer sections et entrées de son
// menu (`applySidebarLayout`, ticket #408), après le masquage global et les
// droits : barre latérale du PC et page Plus du mobile (#557).

import {
  instanceColor,
  isInstanceType,
  type BootstrapServices,
  type InstanceType,
  type ServiceId,
  type ServicesHealthResponse,
  type SidebarLayout,
  type SidebarSection,
} from '@hubarr/shared';
import type { RouteLocationRaw } from 'vue-router';
import {
  msArticle,
  msBuild,
  msCalendarMonth,
  msDns,
  msDownload,
  msExplore,
  msHomeFill,
  msInbox,
  msLibraryMusic,
  msMemory,
  msMenuBook,
  msMonitorHeart,
  msMovie,
  msPlayCircle,
  msRadar,
  msSpeed,
  msTranslate,
  msTv,
  msViewModule,
} from '../components/symbols';
import { ACTIVITY_ROUTE_NAMES } from '../features/activity/activity-nav';
import { MAINTENANCE_ROUTE_NAMES } from '../features/maintenance/maintenance-nav';
import { calendarTabVisible, discoverTabVisible, weeklyDigestVisible } from './home-tabs';
import {
  instancesOf,
  isConfigured,
  isVisibleInSidebar,
  SERVICE_PAGES,
  serviceIndexLocation,
  serviceLabel,
  REQUEST_ROUTES,
  shownBookServices,
  shownRequestServices,
} from './services';

/** Compteur affiché à droite d'une entrée (relu par la barre latérale). */
export type SidebarBadge = 'seerr' | 'streams' | 'download' | 'library' | 'health';

export interface DrawerServiceItem {
  /** Identifiant stable (`data-drawer-item`) : clé i18n, service ou `service:slug`. */
  key: string;
  /** Texte affiché (nom du service ou de l'instance) ; sinon `labelKey`. */
  label?: string;
  labelKey?: string;
  /** Icône des entrées de premier niveau. */
  icon?: string;
  /** Service de l'entrée (repère de couleur des lignes filles, santé). */
  service?: ServiceId;
  /** Couleur de repère imposée (instances). */
  color?: { dark: string; light: string };
  to?: RouteLocationRaw;
  /** Slug de l'instance (pastille de santé propre). */
  instance?: string;
  /** Entrée active sur ces routes aussi (Découvrir et ses onglets). */
  activeRoutes?: ReadonlySet<string>;
  badge?: SidebarBadge;
  /** Entrées filles (groupe repliable). */
  children?: DrawerServiceItem[];
}

/** Accueil : toujours visible, toujours en tête du menu. */
export const SIDEBAR_HOME_KEY = 'sidebar.nav.home';

export interface DrawerServiceSection {
  /** Clé i18n de l'intitulé ; `null` : section de tête, sans titre. */
  titleKey: string | null;
  items: DrawerServiceItem[];
}

/** Section de la barre latérale, repérée pour le menu du compte (ticket #408). */
export interface DrawerMenuSection extends DrawerServiceSection {
  /** `head` (tête, sans titre) ou section réordonnable du menu PC. */
  id: 'head' | SidebarSection;
}

/** Routes de Découvrir (l'entrée reste active sur ses onglets). */
export const DISCOVER_ROUTES: ReadonlySet<string> = new Set([
  'tmdb',
  'tmdb-explorer',
  'tmdb-watchlist',
]);

const DOWNLOAD_CLIENTS: ServiceId[] = [
  'qbittorrent',
  'transmission',
  'deluge',
  'sabnzbd',
  'nzbget',
];
/** Page unifiée et pages des clients : l'entrée Téléchargements y reste active. */
const DOWNLOAD_ROUTES: ReadonlySet<string> = new Set([
  'downloads',
  'qbittorrent',
  'transmission',
  'deluge',
  'usenet',
  'usenet-history',
]);
const ACTIVITY_SOURCES: ServiceId[] = ['tautulli', 'tracearr', 'emby', 'jellyfin', 'plex'];

function shown(services: BootstrapServices, id: ServiceId): boolean {
  return isConfigured(services, id) && isVisibleInSidebar(services, id);
}

/** Ligne d'un service (client de téléchargement, source d'activité). */
function serviceRow(
  services: BootstrapServices,
  id: ServiceId,
  badge?: SidebarBadge,
): DrawerServiceItem | null {
  const page = SERVICE_PAGES[id];
  const to = serviceIndexLocation(services, id);
  if (page === undefined || to === null) return null;
  return {
    key: id,
    service: id,
    ...(page.labelKey === undefined ? { label: serviceLabel(id) } : { labelKey: page.labelKey }),
    to,
    ...(badge ? { badge } : {}),
  };
}

/**
 * Livres (#508) : Chaptarr, BookOrbit, Audiobookshelf (#618) et Audible (#532) comme les instances
 * d'un Radarr, un groupe « Livres » avec une ligne par service (nom du
 * service), ou un lien direct « Livres » s'il n'y en a qu'un.
 */
function booksEntry(services: BootstrapServices): DrawerServiceItem | null {
  const rows = shownBookServices(services).flatMap((id) => {
    const row = serviceRow(services, id);
    if (row === null) return [];
    const { labelKey: _labelKey, ...rest } = row;
    return [{ ...rest, label: serviceLabel(id) }];
  });
  return group('books', 'sidebar.nav.books', msMenuBook, rows);
}

/** Page des demandes de BookOrbit : seule page où sa ligne de Demandes est active. */
const BOOKORBIT_REQUEST_ROUTES: ReadonlySet<string> = new Set([REQUEST_ROUTES.bookorbit]);

/**
 * Demandes (#509) : Seerr et BookOrbit comme les instances d'un Radarr, un
 * groupe « Demandes » avec une ligne par service (nom du service), ou un lien
 * direct « Demandes » s'il n'y en a qu'un. Seerr garde son compteur des
 * demandes en attente ; la ligne BookOrbit n'est active que sur sa page des
 * demandes (les autres pages de BookOrbit relèvent de Livres).
 */
function requestsEntry(services: BootstrapServices): DrawerServiceItem | null {
  const rows = shownRequestServices(services).map((id): DrawerServiceItem =>
    id === 'seerr'
      ? {
          key: 'seerr',
          label: serviceLabel('seerr'),
          service: 'seerr',
          to: { name: REQUEST_ROUTES.seerr },
          badge: 'seerr',
        }
      : {
          key: 'bookorbit-requests',
          label: serviceLabel('bookorbit'),
          service: 'bookorbit',
          to: { name: REQUEST_ROUTES.bookorbit },
          activeRoutes: BOOKORBIT_REQUEST_ROUTES,
        },
  );
  const seerr = rows.some((row) => row.service === 'seerr');
  return group('requests', 'sidebar.nav.requests', msInbox, rows, seerr ? 'seerr' : undefined);
}
/**
 * Groupe repliable : ses lignes, ou un lien direct (libellé et icône du
 * groupe) vers sa seule ligne.
 */
function group(
  key: string,
  labelKey: string,
  icon: string,
  rows: DrawerServiceItem[],
  badge?: SidebarBadge,
): DrawerServiceItem | null {
  const [first] = rows;
  if (first === undefined) return null;
  const extra = badge ? { badge } : {};
  if (rows.length === 1) {
    const { label: _label, labelKey: _labelKey, children: _children, ...rest } = first;
    return { ...rest, key: first.key, labelKey, icon, ...extra };
  }
  return { key, labelKey, icon, children: rows, ...extra };
}

/** Libellé et icône de la bibliothèque de chaque service à instances. */
const LIBRARIES: Record<InstanceType, { labelKey: string; icon: string }> = {
  radarr: { labelKey: 'sidebar.nav.films', icon: msMovie },
  sonarr: { labelKey: 'sidebar.nav.series', icon: msTv },
  lidarr: { labelKey: 'sidebar.nav.music', icon: msLibraryMusic },
};

/** Bibliothèque Radarr, Sonarr ou Lidarr : une ligne par instance active, avec sa couleur. */
function library(services: BootstrapServices, id: InstanceType): DrawerServiceItem | null {
  if (!shown(services, id)) return null;
  const route = SERVICE_PAGES[id]?.route ?? id;
  // Couleur : rang parmi les instances actives (comme les autres écrans), puis
  // seules les instances « dans le menu » sont gardées.
  const rows = instancesOf(services, id)
    .filter((row) => row.enabled)
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => row.inMenu !== false)
    .map<DrawerServiceItem>(({ row, index }) => ({
      key: `${id}:${row.slug}`,
      service: id,
      label: row.name,
      color: {
        dark: instanceColor(id, index, true, row.color),
        light: instanceColor(id, index, false, row.color),
      },
      instance: row.slug,
      to: { name: route, params: { slug: row.slug } },
      badge: 'library',
    }));
  const { labelKey, icon } = LIBRARIES[id];
  const item = group(id, labelKey, icon, rows);
  // Lien direct : la clé reste celle du service (`data-drawer-item="radarr"`).
  return item && rows.length === 1 ? { ...item, key: id } : item;
}

/** Sections de la barre latérale pour les services du compte. */
export function buildDrawerSections(
  services: BootstrapServices,
  options: { admin?: boolean } = {},
): DrawerMenuSection[] {
  const head: DrawerServiceItem[] = [
    {
      key: SIDEBAR_HOME_KEY,
      labelKey: 'sidebar.nav.home',
      icon: msHomeFill,
      to: { name: 'dashboard' },
    },
  ];
  if (discoverTabVisible(services))
    head.push({
      key: 'tmdb',
      labelKey: 'sidebar.nav.discover',
      icon: msExplore,
      to: { name: 'tmdb' },
      activeRoutes: DISCOVER_ROUTES,
    });
  if (calendarTabVisible(services))
    head.push({
      key: 'calendar',
      labelKey: 'sidebar.nav.calendar',
      icon: msCalendarMonth,
      to: { name: 'calendar' },
    });
  if (weeklyDigestVisible(services))
    head.push({
      key: 'weekly-digest',
      labelKey: 'sidebar.nav.weekly_digest',
      icon: msArticle,
      to: { name: 'weekly-digest' },
    });
  const requests = requestsEntry(services);
  if (requests !== null) head.push(requests);

  const libraryItems = [
    library(services, 'radarr'),
    library(services, 'sonarr'),
    library(services, 'lidarr'),
    booksEntry(services),
  ];
  // Maintenance (onglets Nettoyage et Fichiers orphelins) : admins, avec une
  // bibliothèque affichée ; active sur ses deux onglets.
  if (options.admin === true && libraryItems.some((item) => item !== null))
    libraryItems.push({
      key: 'maintenance',
      labelKey: 'sidebar.nav.maintenance',
      icon: msBuild,
      to: { name: 'cleanup' },
      activeRoutes: MAINTENANCE_ROUTE_NAMES,
    });

  // Téléchargements : la page unifiée (refonte §4), active aussi sur la page de
  // chaque client ; compteur des téléchargements actifs de tous les clients.
  const downloads: DrawerServiceItem | null = DOWNLOAD_CLIENTS.some((id) => shown(services, id))
    ? {
        key: 'downloads',
        labelKey: 'sidebar.nav.downloads',
        icon: msDownload,
        to: { name: 'downloads' },
        activeRoutes: DOWNLOAD_ROUTES,
        badge: 'download',
      }
    : null;
  const single = (id: ServiceId, labelKey: string, icon: string) =>
    shown(services, id)
      ? group(
          id,
          labelKey,
          icon,
          [serviceRow(services, id)].filter((i) => i !== null),
        )
      : null;
  // Activité : la page unique (lot 9), active aussi sur ses onglets et fiches
  // utilisateur ; compteur des lectures en cours. « Mon BookOrbit » (#527)
  // suffit à l'afficher.
  const activity: DrawerServiceItem | null =
    ACTIVITY_SOURCES.some((id) => shown(services, id)) || services.myBookorbit === true
      ? {
          key: 'activity',
          labelKey: 'sidebar.nav.activity',
          icon: msPlayCircle,
          to: { name: 'activity' },
          activeRoutes: ACTIVITY_ROUTE_NAMES,
          badge: 'streams',
        }
      : null;
  const pipelineItems = [
    downloads,
    single('prowlarr', 'sidebar.nav.indexers', msRadar),
    single('bazarr', 'sidebar.nav.subtitles', msTranslate),
    activity,
  ];

  const sections: DrawerMenuSection[] = [{ id: 'head', titleKey: null, items: head }];
  const present = (items: (DrawerServiceItem | null)[]) =>
    items.filter((item): item is DrawerServiceItem => item !== null);
  const libraryShown = present(libraryItems);
  if (libraryShown.length > 0)
    sections.push({ id: 'library', titleKey: 'sidebar.section.library', items: libraryShown });
  const pipelineShown = present(pipelineItems);
  if (pipelineShown.length > 0)
    sections.push({ id: 'pipeline', titleKey: 'sidebar.section.pipeline', items: pipelineShown });
  // Services : page Monitoring (admins), avec le nombre de services qui répondent.
  const monitoring: DrawerServiceItem | null =
    options.admin === true
      ? {
          key: 'monitoring',
          labelKey: 'sidebar.nav.services',
          icon: msMonitorHeart,
          to: { name: 'monitoring' },
          badge: 'health',
        }
      : null;
  // Machine qui héberge Hubarr (admins, ticket #397) : sans configuration.
  const host: DrawerServiceItem | null =
    options.admin === true
      ? { key: 'host', labelKey: 'sidebar.nav.host', icon: msSpeed, to: { name: 'host' } }
      : null;
  // Machine lue par Glances (admins, service configuré, ticket #398).
  const glances =
    options.admin === true ? single('glances', 'sidebar.nav.glances', msViewModule) : null;
  // Cartes graphiques lues par gpu-dashboard (admins, service configuré, Vikunja #308).
  const gpu = options.admin === true ? single('gpu', 'sidebar.nav.gpu', msMemory) : null;
  const infrastructureShown = present([
    single('truenas', 'sidebar.nav.truenas', msDns),
    glances,
    gpu,
    host,
    monitoring,
  ]);
  if (infrastructureShown.length > 0)
    sections.push({
      id: 'infrastructure',
      titleKey: 'sidebar.section.infrastructure',
      items: infrastructureShown,
    });
  return sections;
}

/**
 * `defaults` dans l'ordre préféré : les clés de `preferred` d'abord, dans cet
 * ordre ; une clé absente de `preferred` (service ajouté depuis) reprend sa
 * position par défaut (son rang dans `defaults`, borné à la fin de la liste).
 */
export function orderKeys<T extends string>(
  defaults: readonly T[],
  preferred: readonly string[],
): T[] {
  const known = new Set<string>(defaults);
  const result = [...new Set(preferred)].filter((key): key is T => known.has(key));
  defaults.forEach((key, index) => {
    if (!result.includes(key)) result.splice(Math.min(index, result.length), 0, key);
  });
  return result;
}

/**
 * Menu du compte (ticket #408) appliqué aux sections du menu : la tête reste
 * en tête, Accueil en premier et toujours visible ; sections et entrées dans
 * l'ordre choisi (chaque entrée dans sa section). Avec `hide`, les sections et
 * entrées masquées sont retirées, et une section vidée disparaît avec son titre.
 */
export function applySidebarLayout(
  sections: readonly DrawerMenuSection[],
  layout: SidebarLayout,
  options: { hide?: boolean } = {},
): DrawerMenuSection[] {
  const hide = options.hide !== false;
  const hiddenItems = new Set(layout.hiddenItems);
  const hiddenSections = new Set<string>(layout.hiddenSections);
  const arrange = (section: DrawerMenuSection): DrawerMenuSection => {
    const byKey = new Map(section.items.map((item) => [item.key, item]));
    const fixed =
      section.id === 'head' ? section.items.filter((i) => i.key === SIDEBAR_HOME_KEY) : [];
    const movable = section.items.filter((item) => !fixed.includes(item)).map((item) => item.key);
    const ordered = orderKeys(movable, layout.itemOrder)
      .map((key) => byKey.get(key))
      .filter((item): item is DrawerServiceItem => item !== undefined)
      .filter((item) => !hide || !hiddenItems.has(item.key));
    return { ...section, items: [...fixed, ...ordered] };
  };
  const head = sections.filter((section) => section.id === 'head');
  const others = sections.filter((section) => section.id !== 'head');
  const byId = new Map(others.map((section) => [section.id, section]));
  const ordered = orderKeys(
    others.map((section) => section.id),
    layout.sectionOrder,
  )
    .map((id) => byId.get(id))
    .filter((section): section is DrawerMenuSection => section !== undefined)
    .filter((section) => !hide || !hiddenSections.has(section.id));
  return [...head, ...ordered].map(arrange).filter((section) => section.items.length > 0);
}

/**
 * Menu du compte : sections du menu (masquage global et droits), puis ordre et
 * masquages choisis dans le profil. Barre latérale du PC et page Plus du
 * mobile (#557).
 */
export function accountDrawerSections(
  services: BootstrapServices,
  layout: SidebarLayout,
  options: { admin?: boolean } = {},
): DrawerMenuSection[] {
  return applySidebarLayout(buildDrawerSections(services, options), layout);
}

/** Couleur de la pastille de santé d'une entrée (`null` : pas de pastille). */
export function healthColor(
  health: ServicesHealthResponse | undefined,
  item: Pick<DrawerServiceItem, 'service' | 'instance'>,
): string | null {
  if (health === undefined || item.service === undefined) return null;
  let state: boolean | null | undefined;
  if (isInstanceType(item.service) && item.instance !== undefined) {
    state = (health.instances[item.service] ?? []).find((row) => row.slug === item.instance)?.state;
  } else {
    state = health.services[item.service];
  }
  if (state === true) return 'success';
  if (state === false) return 'error';
  return null;
}
