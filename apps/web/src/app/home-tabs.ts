// SPDX-License-Identifier: AGPL-3.0-or-later
// Pages de l'accueil (lot 11, refonte §3) : Découverte, Explorateur,
// Collections (plan des écarts D1), Watchlist et Saison d'animés (#610) sont reliés par des
// onglets (`DISCOVER_TABS`, `meta.tabs`) ;
// le tableau de bord et le calendrier ont leur entrée dans la navigation. Une
// page n'est proposée que si elle est utilisable : Découvrir avec TMDB, le
// calendrier avec Radarr ou Sonarr, chacun visible dans le menu (`sidebar_hide_*`).

import type { AccessLevel, BootstrapServices, ServiceId } from '@hubarr/shared';
import { msExplore, msLiveTv, msManageSearch, msMovie, msStarFill } from '../components/symbols';
import type { RouteTab, RouteTabsContext } from './navigation';
import { instancesOf, isConfigured, isVisibleInSidebar } from './services';

/** Services du résumé de la semaine (lot 39) : ajouts et titres les plus regardés. */
export const WEEKLY_DIGEST_SERVICES: ServiceId[] = [
  'radarr',
  'sonarr',
  'lidarr',
  'chaptarr',
  'tracearr',
  'tautulli',
  'plex',
];

/** Résumé de la semaine : proposé dès qu'un de ses services est utilisable. */
export function weeklyDigestVisible(services: BootstrapServices): boolean {
  return WEEKLY_DIGEST_SERVICES.some((id) => isConfigured(services, id));
}

export function discoverTabVisible(services: BootstrapServices): boolean {
  return isConfigured(services, 'tmdb') && isVisibleInSidebar(services, 'tmdb');
}

/**
 * Instances Sonarr de l'import d'une saison d'animés (#610) : actives et
 * lisibles par le compte (l'import demande en plus le droit d'écriture).
 */
export function animeSeasonInstances(
  services: BootstrapServices,
  can: (service: ServiceId, slug: string | null, level: AccessLevel) => boolean,
) {
  if (!isConfigured(services, 'sonarr')) return [];
  return instancesOf(services, 'sonarr').filter(
    (row) => row.enabled && can('sonarr', row.slug, 'read'),
  );
}

export function calendarTabVisible(services: BootstrapServices): boolean {
  return (
    (isConfigured(services, 'radarr') || isConfigured(services, 'sonarr')) &&
    isVisibleInSidebar(services, 'calendar')
  );
}

export const DISCOVER_TABS: RouteTab[] = [
  {
    labelKey: 'home.tabs.discover',
    icon: msExplore,
    to: { name: 'tmdb' },
    testId: 'home-tab-discover',
    // « Tout voir » d'une rangée reste dans Découvrir.
    matches: (route) => route.name === 'tmdb-section',
    visible: ({ services }) => discoverTabVisible(services),
  },
  {
    labelKey: 'decouverte.explorer.title',
    icon: msManageSearch,
    to: { name: 'tmdb-explorer' },
    testId: 'home-tab-explorer',
    visible: ({ services }) => discoverTabVisible(services),
  },
  {
    labelKey: 'decouverte.collections.title',
    icon: msMovie,
    to: { name: 'tmdb-collections' },
    testId: 'home-tab-collections',
    visible: ({ services }) => discoverTabVisible(services),
  },
  {
    labelKey: 'decouverte.watchlist.title',
    icon: msStarFill,
    to: { name: 'tmdb-watchlist' },
    testId: 'home-tab-watchlist',
    visible: ({ services }) => discoverTabVisible(services),
  },
  {
    labelKey: 'decouverte.anime_season.title',
    icon: msLiveTv,
    to: { name: 'tmdb-anime-season' },
    testId: 'home-tab-anime-season',
    visible: ({ services, can }) => animeSeasonInstances(services, can).length > 0,
  },
];

/**
 * Onglets affichés d'une barre déclarée par la route : ceux dont la page est
 * utilisable. Une barre filtrée qui ne garde qu'un onglet n'a plus d'objet.
 */
export function visibleRouteTabs(
  items: readonly RouteTab[],
  context: RouteTabsContext,
): RouteTab[] {
  const shown = items.filter((item) => item.visible?.(context) ?? true);
  const filtered = items.some((item) => item.visible !== undefined);
  return filtered && shown.length < 2 ? [] : shown;
}
