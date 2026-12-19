// SPDX-License-Identifier: AGPL-3.0-or-later
// Dock mobile (design/cinema/DESIGN.md §3) : les entrées épinglées par le
// compte (préférence `dock`, au plus quatre, lot 4B), puis Plus. Les entrées
// proposables sont celles du menu (`buildDrawerSections`) : une entrée épinglée
// dont le service n'est plus utilisable ou qui est masquée du menu par les
// Paramètres disparaît du dock, sans être retirée du réglage. Le menu du compte
// (#408) ne touche pas le dock : une entrée épinglée qu'il masque reste dans le
// dock et quitte seulement la page Plus (#557). Films, Séries et Musique ouvrent la
// dernière instance consultée (mémorisée par le navigateur), sinon l'instance
// par défaut. Plus est active sur toutes les autres pages.

import type { BootstrapServices, DockEntry, ServiceId } from '@hubarr/shared';
import { computed, onUnmounted, reactive, watchEffect } from 'vue';
import { useRoute, type RouteLocationNormalizedLoaded, type RouteLocationRaw } from 'vue-router';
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
  msMenu,
  msMenuBook,
  msMonitorHeart,
  msMovie,
  msPlayCircle,
  msRadar,
  msTranslate,
  msTv,
} from '../components/symbols';
import { buildDrawerSections, type DrawerServiceItem } from './drawer';
import { defaultInstance, instancesOf } from './services';
import { useSessionStore } from './stores/session';

export type MobileNavKey = DockEntry | 'more';

export interface MobileNavItem {
  key: MobileNavKey;
  labelKey: string;
  icon: string;
  to: RouteLocationRaw;
  /** Pages où l'entrée est active (en plus de sa bibliothèque). */
  routes: ReadonlySet<string>;
  /** Services dont les pages rendent l'entrée active. */
  services: ReadonlySet<ServiceId>;
  /** Bibliothèque de l'entrée (Films, Séries, Musique). */
  library?: Library;
}

/** Libellé et icône de chaque entrée épinglable, même indisponible (réglage). */
export const DOCK_CATALOG: Record<DockEntry, { labelKey: string; icon: string }> = {
  home: { labelKey: 'sidebar.nav.home', icon: msHomeFill },
  discover: { labelKey: 'sidebar.nav.discover', icon: msExplore },
  calendar: { labelKey: 'sidebar.nav.calendar', icon: msCalendarMonth },
  'weekly-digest': { labelKey: 'sidebar.nav.weekly_digest', icon: msArticle },
  requests: { labelKey: 'sidebar.nav.requests', icon: msInbox },
  films: { labelKey: 'sidebar.nav.films', icon: msMovie },
  series: { labelKey: 'sidebar.nav.series', icon: msTv },
  music: { labelKey: 'sidebar.nav.music', icon: msLibraryMusic },
  books: { labelKey: 'sidebar.nav.books', icon: msMenuBook },
  maintenance: { labelKey: 'sidebar.nav.maintenance', icon: msBuild },
  downloads: { labelKey: 'sidebar.nav.downloads', icon: msDownload },
  indexers: { labelKey: 'sidebar.nav.indexers', icon: msRadar },
  subtitles: { labelKey: 'sidebar.nav.subtitles', icon: msTranslate },
  activity: { labelKey: 'sidebar.nav.activity', icon: msPlayCircle },
  truenas: { labelKey: 'sidebar.nav.truenas', icon: msDns },
  services: { labelKey: 'sidebar.nav.services', icon: msMonitorHeart },
};

/**
 * Entrée du dock d'une entrée de premier niveau du menu (clé `data-drawer-item`).
 * Un groupe réduit à une ligne prend la clé de cette ligne.
 */
const DRAWER_TO_DOCK: Record<string, DockEntry> = {
  'sidebar.nav.home': 'home',
  tmdb: 'discover',
  calendar: 'calendar',
  'weekly-digest': 'weekly-digest',
  seerr: 'requests',
  'bookorbit-requests': 'requests',
  // Groupe Demandes (Seerr et BookOrbit, #509).
  requests: 'requests',
  radarr: 'films',
  sonarr: 'series',
  lidarr: 'music',
  chaptarr: 'books',
  bookorbit: 'books',
  audible: 'books',
  audiobookshelf: 'books',
  // Groupe Livres (Chaptarr, BookOrbit, Audiobookshelf et Audible, #508, #532, #618).
  books: 'books',
  maintenance: 'maintenance',
  downloads: 'downloads',
  prowlarr: 'indexers',
  bazarr: 'subtitles',
  activity: 'activity',
  truenas: 'truenas',
  monitoring: 'services',
};

const LIBRARY_OF: Partial<Record<DockEntry, Library>> = {
  films: 'radarr',
  series: 'sonarr',
  music: 'lidarr',
};

const LAST_INSTANCE_KEY = 'hubarr.last-instance';
/** Pages de l'accueil (la page d'accueil choisie et le tableau de bord). */
const HOME_ROUTES = ['home', 'dashboard'];

type Library = 'radarr' | 'sonarr' | 'lidarr';

function readLast(service: Library, storage: Storage): string | null {
  try {
    return storage.getItem(`${LAST_INSTANCE_KEY}.${service}`);
  } catch {
    // Stockage indisponible (navigation privée) : on retombe sur l'instance par défaut.
    return null;
  }
}

/** Dernière instance consultée par service, lue du navigateur puis tenue à jour (réactif). */
const lastInstances = reactive<Partial<Record<Library, string | null>>>({});

/** Mémorise l'instance consultée (page d'une instance Radarr ou Sonarr). */
export function rememberInstance(
  service: Library,
  slug: string,
  storage: Storage = localStorage,
): void {
  lastInstances[service] = slug;
  try {
    storage.setItem(`${LAST_INSTANCE_KEY}.${service}`, slug);
  } catch {
    // Stockage indisponible : mémorisé pour la session seulement.
  }
}

/** Instance à ouvrir : la dernière consultée si elle est toujours active, sinon celle par défaut. */
export function instanceToOpen(
  services: BootstrapServices,
  service: Library,
  storage: Storage = localStorage,
): string | null {
  if (!(service in lastInstances)) lastInstances[service] = readLast(service, storage);
  const last = lastInstances[service] ?? null;
  const enabled = instancesOf(services, service).filter((row) => row.enabled);
  if (last !== null && enabled.some((row) => row.slug === last)) return last;
  return defaultInstance(services, service)?.slug ?? null;
}

/** Oublie les instances mémorisées en mémoire (tests). */
export function resetLastInstances(): void {
  delete lastInstances.radarr;
  delete lastInstances.sonarr;
  delete lastInstances.lidarr;
}

/** Service de bibliothèque d'une page (hors paramètres du service). */
export function libraryOfRoute(route: RouteLocationNormalizedLoaded): Library | null {
  if (route.meta.serviceSettings === true) return null;
  const service = [...route.matched].reverse().find((record) => record.meta.service)?.meta.service;
  return service === 'radarr' || service === 'sonarr' || service === 'lidarr' ? service : null;
}

/** Nom de route d'un lien (`{ name }`), sinon `null`. */
function routeName(to: RouteLocationRaw | undefined): string | null {
  if (typeof to !== 'object' || !('name' in to)) return null;
  return typeof to.name === 'string' ? to.name : null;
}

/**
 * Pages et services d'une entrée du menu, filles comprises. Une ligne à pages
 * déclarées (`activeRoutes`) ne couvre que celles-ci, pas tout son service :
 * la page des demandes de BookOrbit relève de Demandes, ses autres pages de
 * Livres (#509).
 */
function scopeOf(item: DrawerServiceItem): { routes: Set<string>; services: Set<ServiceId> } {
  const routes = new Set<string>();
  const services = new Set<ServiceId>();
  for (const row of [item, ...(item.children ?? [])]) {
    row.activeRoutes?.forEach((name) => routes.add(name));
    const name = routeName(row.to);
    if (name !== null) routes.add(name);
    if (row.service !== undefined && row.activeRoutes === undefined) services.add(row.service);
  }
  return { routes, services };
}

/** Entrées épinglables pour les services du compte, dans l'ordre du menu. */
export function dockCandidates(
  services: BootstrapServices,
  options: { admin?: boolean } = {},
  storage: Storage = localStorage,
): Map<DockEntry, MobileNavItem> {
  const out = new Map<DockEntry, MobileNavItem>();
  for (const section of buildDrawerSections(services, options)) {
    for (const item of section.items) {
      const key = DRAWER_TO_DOCK[item.key];
      if (key === undefined || out.has(key)) continue;
      const { labelKey, icon } = DOCK_CATALOG[key];
      const library = LIBRARY_OF[key];
      const { routes, services: scope } = scopeOf(item);
      let to: RouteLocationRaw | undefined = item.to ?? item.children?.[0]?.to;
      if (library !== undefined) {
        const slug = instanceToOpen(services, library, storage);
        to = slug === null ? undefined : { name: library, params: { slug } };
      }
      if (key === 'home') HOME_ROUTES.forEach((name) => routes.add(name));
      if (to === undefined) continue;
      out.set(key, {
        key,
        labelKey,
        icon,
        to,
        routes,
        services: library === undefined ? scope : new Set(),
        ...(library === undefined ? {} : { library }),
      });
    }
  }
  return out;
}

/** Entrées du dock : les entrées épinglées utilisables, dans l'ordre choisi, puis Plus. */
export function mobileNavItems(
  services: BootstrapServices,
  dock: readonly DockEntry[],
  options: { admin?: boolean } = {},
  storage: Storage = localStorage,
): MobileNavItem[] {
  const candidates = dockCandidates(services, options, storage);
  const items = dock
    .map((key) => candidates.get(key))
    .filter((item): item is MobileNavItem => item !== undefined);
  items.push({
    key: 'more',
    labelKey: 'sidebar.mobile.more',
    icon: msMenu,
    to: { name: 'more' },
    routes: new Set(['more']),
    services: new Set(),
  });
  return items;
}

/** Vrai quand la page est l'une de celles de l'entrée (bibliothèque comprise). */
function routeMatches(item: MobileNavItem, route: RouteLocationNormalizedLoaded): boolean {
  if (item.library !== undefined) return libraryOfRoute(route) === item.library;
  return item.routes.has(typeof route.name === 'string' ? route.name : '');
}

/** Vrai quand la page relève d'un service de l'entrée (hors réglages). */
function serviceMatches(item: MobileNavItem, route: RouteLocationNormalizedLoaded): boolean {
  if (route.meta.serviceSettings === true || item.services.size === 0) return false;
  const service = [...route.matched].reverse().find((record) => record.meta.service)?.meta.service;
  return service !== undefined && item.services.has(service);
}

/**
 * Entrée active du dock pour une page : d'abord celle qui la nomme, puis
 * celle de son service, sinon Plus (la page des demandes de BookOrbit allume
 * Demandes même si Livres, qui couvre BookOrbit, est épinglé avant).
 */
export function mobileNavActive(
  route: RouteLocationNormalizedLoaded,
  items: readonly MobileNavItem[],
): MobileNavKey {
  const pinned = items.filter((item) => item.key !== 'more');
  return (
    pinned.find((item) => routeMatches(item, route))?.key ??
    pinned.find((item) => serviceMatches(item, route))?.key ??
    'more'
  );
}

/**
 * Entrées du dock du compte et entrée active de la page courante (dock,
 * retour des pages de second niveau). Films, Séries et Musique suivent la
 * dernière instance consultée (`lastInstances`, réactif).
 */
export function useMobileNav() {
  const session = useSessionStore();
  const route = useRoute();
  const items = computed(() =>
    mobileNavItems(session.services, session.userPreferences.dock, { admin: session.isAdmin }),
  );
  const active = computed(() => mobileNavActive(route, items.value));
  return { items, active };
}

// Masquage du dock demandé par une vue (mode édition de l'accueil…) : tant
// qu'une vue montée le demande, le dock et l'espace qu'il réserve disparaissent.
const dockHiders = reactive(new Set<number>());
let nextDockHider = 1;

/** Vrai quand une vue montée masque le dock. */
export const dockHidden = computed(() => dockHiders.size > 0);

/** Masque le dock tant que `hidden()` est vrai et que le composant appelant est monté. */
export function useHideDock(hidden: () => boolean = () => true): void {
  const id = nextDockHider++;
  const stop = watchEffect(() => {
    if (hidden()) dockHiders.add(id);
    else dockHiders.delete(id);
  });
  onUnmounted(() => {
    stop();
    dockHiders.delete(id);
  });
}
