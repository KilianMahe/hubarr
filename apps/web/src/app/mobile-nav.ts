// SPDX-License-Identifier: AGPL-3.0-or-later
// Barre du bas mobile (design/refonte/DESIGN.md §3) : Accueil, Films, Séries,
// Calendrier et Plus, quel que soit l'écran. Films et Séries ouvrent la
// dernière instance consultée (mémorisée par le navigateur), sinon l'instance
// par défaut. Une entrée dont le service n'est pas utilisable disparaît ;
// Plus est active sur toutes les autres pages (Téléchargements compris).

import type { BootstrapServices, ServiceId } from '@hubarr/shared';
import { reactive } from 'vue';
import type { RouteLocationNormalizedLoaded, RouteLocationRaw } from 'vue-router';
import { msCalendarMonth, msHomeFill, msMenu, msMovie, msTv } from '../components/symbols';
import { calendarTabVisible } from './home-tabs';
import { defaultInstance, isConfigured, isVisibleInSidebar } from './services';

export type MobileNavKey = 'home' | 'films' | 'series' | 'calendar' | 'more';

export interface MobileNavItem {
  key: MobileNavKey;
  labelKey: string;
  icon: string;
  to: RouteLocationRaw;
}

const LAST_INSTANCE_KEY = 'hubarr.last-instance';
const HOME_ROUTES = new Set(['home', 'dashboard']);

type Library = 'radarr' | 'sonarr';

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
  const enabled = services.instances[service].filter((row) => row.enabled);
  if (last !== null && enabled.some((row) => row.slug === last)) return last;
  return defaultInstance(services, service)?.slug ?? null;
}

/** Oublie les instances mémorisées en mémoire (tests). */
export function resetLastInstances(): void {
  delete lastInstances.radarr;
  delete lastInstances.sonarr;
}

/** Service de bibliothèque d'une page (hors paramètres du service). */
export function libraryOfRoute(route: RouteLocationNormalizedLoaded): Library | null {
  if (route.meta.serviceSettings === true) return null;
  const service = [...route.matched].reverse().find((record) => record.meta.service)?.meta.service;
  return service === 'radarr' || service === 'sonarr' ? service : null;
}

/** Entrée active de la barre du bas pour une page. */
export function mobileNavActive(route: RouteLocationNormalizedLoaded): MobileNavKey {
  const name = typeof route.name === 'string' ? route.name : '';
  if (HOME_ROUTES.has(name)) return 'home';
  const library = libraryOfRoute(route);
  if (library === 'radarr') return 'films';
  if (library === 'sonarr') return 'series';
  if (name === 'calendar') return 'calendar';
  return 'more';
}

/** Entrées de la barre du bas pour les services du compte. */
export function mobileNavItems(
  services: BootstrapServices,
  storage: Storage = localStorage,
): MobileNavItem[] {
  const shown = (id: ServiceId) => isConfigured(services, id) && isVisibleInSidebar(services, id);
  const items: MobileNavItem[] = [
    { key: 'home', labelKey: 'sidebar.nav.home', icon: msHomeFill, to: { name: 'dashboard' } },
  ];
  const library = (service: Library, key: MobileNavKey, labelKey: string, icon: string) => {
    const slug = shown(service) ? instanceToOpen(services, service, storage) : null;
    if (slug !== null) items.push({ key, labelKey, icon, to: { name: service, params: { slug } } });
  };
  library('radarr', 'films', 'sidebar.nav.films', msMovie);
  library('sonarr', 'series', 'sidebar.nav.series', msTv);
  if (calendarTabVisible(services))
    items.push({
      key: 'calendar',
      labelKey: 'sidebar.nav.calendar',
      icon: msCalendarMonth,
      to: { name: 'calendar' },
    });
  items.push({ key: 'more', labelKey: 'sidebar.mobile.more', icon: msMenu, to: { name: 'more' } });
  return items;
}
