// SPDX-License-Identifier: AGPL-3.0-or-later
// Pages d'une instance Sonarr : onglets (`SonarrNav`) et onglets
// sous le titre sur mobile (`meta.tabs`).

import {
  msAdd,
  msDownload,
  msEventUpcoming,
  msHistory,
  msLan,
  msReport,
  msSearch,
  msTrendingDown,
  msTv,
} from '../../components/symbols';
import type { ArrPage, RouteTab, RouteFab } from '../../app/navigation';

export const SONARR_PAGES: ArrPage[] = [
  { name: 'sonarr', labelKey: 'media.nav.series', icon: msTv },
  // Onglets dédiés (P5c.6, V17, V18, D143).
  { name: 'sonarr-upcoming', labelKey: 'media.upcoming.tab', icon: msEventUpcoming },
  { name: 'sonarr-queue', labelKey: 'media.queue_page.title', icon: msDownload },
  { name: 'sonarr-history', labelKey: 'media.item.history', icon: msHistory },
  { name: 'sonarr-blocklist', labelKey: 'media.item.blocklist', icon: msReport },
  { name: 'sonarr-missing', labelKey: 'media.item.missing', icon: msSearch },
  { name: 'sonarr-cutoff', labelKey: 'media.item.cutoff', icon: msTrendingDown },
];

/**
 * Onglets sous le titre (mobile, P5b.4, D131 ; P5c.6, D143) : bibliothèque,
 * prochains épisodes, file d'attente et « Serveur » (les autres pages et les
 * commandes).
 */
const SONARR_TAB_NAMES = ['sonarr', 'sonarr-upcoming', 'sonarr-queue'] as const;
export const SONARR_ROUTE_TABS: RouteTab[] = [
  ...SONARR_TAB_NAMES.map((name): RouteTab => {
    const page = SONARR_PAGES.find((candidate) => candidate.name === name);
    if (page === undefined) throw new Error(name);
    return {
      labelKey: page.labelKey,
      ...(page.labelKey === 'media.queue_page.title'
        ? { shortLabelKey: 'media.queue_page.short' }
        : {}),
      icon: page.icon,
      to: { name },
      // La fiche relève de la bibliothèque.
      ...(name === 'sonarr' ? { matches: (route) => route.name === 'sonarr-series' } : {}),
    };
  }),
  {
    labelKey: 'server.tab',
    icon: msLan,
    to: { name: 'sonarr-server' },
    // Toutes les autres pages de l'instance (manquants, historique, liste de blocage…).
    matches: (route) =>
      !(SONARR_TAB_NAMES as readonly unknown[]).includes(route.name) &&
      route.name !== 'sonarr-series',
  },
];

/** FAB du service (mobile) : ajout, exécuté par la bibliothèque (`?action=add`). */
export const SONARR_FAB: RouteFab = {
  icon: msAdd,
  labelKey: 'media.series.actions.add',
  action: 'add',
  index: 'sonarr',
  testId: 'series-add',
};
