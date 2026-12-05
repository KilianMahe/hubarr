// SPDX-License-Identifier: AGPL-3.0-or-later
// Pages d'une instance Lidarr (lot 35) : onglets (`LidarrNav`) et barre basse
// mobile (bibliothèque, sorties, file d'attente), FAB d'ajout d'un artiste.

import { msAdd, msDownload, msEventUpcoming, msLibraryMusic } from '../../components/symbols';
import type { ArrPage, BottomNavItem, RouteFab } from '../../app/navigation';

export const LIDARR_PAGES: ArrPage[] = [
  { name: 'lidarr', labelKey: 'music.nav.artists', icon: msLibraryMusic },
  { name: 'lidarr-releases', labelKey: 'music.releases.tab', icon: msEventUpcoming },
  { name: 'lidarr-queue', labelKey: 'media.queue_page.title', icon: msDownload },
];

/** Fiches (artiste, album) : elles relèvent de la bibliothèque. */
const DETAIL_ROUTES = new Set(['lidarr-artist', 'lidarr-album']);

export const LIDARR_BOTTOM_NAV: BottomNavItem[] = LIDARR_PAGES.map((page): BottomNavItem => ({
  labelKey: page.labelKey,
  icon: page.icon,
  to: { name: page.name },
  ...(page.name === 'lidarr' ? { matches: (route) => DETAIL_ROUTES.has(String(route.name)) } : {}),
}));

/** FAB du service (mobile) : ajout d'un artiste, exécuté par la bibliothèque (`?action=add`). */
export const LIDARR_FAB: RouteFab = {
  icon: msAdd,
  labelKey: 'music.add.title',
  action: 'add',
  index: 'lidarr',
  testId: 'music-add',
};
