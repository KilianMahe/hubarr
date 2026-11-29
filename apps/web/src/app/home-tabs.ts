// SPDX-License-Identifier: AGPL-3.0-or-later
// Pages de l'accueil (lot 11, refonte §3) : Découverte, Explorateur,
// Collections (plan des écarts D1) et Watchlist sont reliés par des onglets (`DISCOVER_TABS`, `meta.bottomNav`) ;
// le tableau de bord et le calendrier ont leur entrée dans la navigation. Une
// page n'est proposée que si elle est utilisable : Découvrir avec TMDB, le
// calendrier avec Radarr ou Sonarr, chacun visible dans le menu (`sidebar_hide_*`).

import type { BootstrapServices } from '@hubarr/shared';
import { msExplore, msManageSearch, msMovie, msStarFill } from '../components/symbols';
import type { BottomNavItem, BottomNavContext } from './navigation';
import { isConfigured, isVisibleInSidebar } from './services';

export function discoverTabVisible(services: BootstrapServices): boolean {
  return isConfigured(services, 'tmdb') && isVisibleInSidebar(services, 'tmdb');
}

export function calendarTabVisible(services: BootstrapServices): boolean {
  return (
    (isConfigured(services, 'radarr') || isConfigured(services, 'sonarr')) &&
    isVisibleInSidebar(services, 'calendar')
  );
}

export const DISCOVER_TABS: BottomNavItem[] = [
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
];

/**
 * Onglets affichés d'une barre déclarée par la route : ceux dont la page est
 * utilisable. Une barre filtrée qui ne garde qu'un onglet n'a plus d'objet.
 */
export function visibleBottomNav(
  items: readonly BottomNavItem[],
  context: BottomNavContext,
): BottomNavItem[] {
  const shown = items.filter((item) => item.visible?.(context) ?? true);
  const filtered = items.some((item) => item.visible !== undefined);
  return filtered && shown.length < 2 ? [] : shown;
}
