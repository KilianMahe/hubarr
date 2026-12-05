// SPDX-License-Identifier: AGPL-3.0-or-later
// Pages de Chaptarr (lot 36, instance unique) : onglets (`ChaptarrNav`) et
// barre basse mobile (livres, auteurs, sorties, file d'attente), FAB d'ajout
// d'un livre.

import { msAdd, msDownload, msEventUpcoming, msMenuBook, msPerson } from '../../components/symbols';
import type { ArrPage, BottomNavItem, RouteFab } from '../../app/navigation';

export const CHAPTARR_PAGES: ArrPage[] = [
  { name: 'chaptarr', labelKey: 'books.nav.books', icon: msMenuBook },
  { name: 'chaptarr-authors', labelKey: 'books.nav.authors', icon: msPerson },
  { name: 'chaptarr-releases', labelKey: 'books.releases.tab', icon: msEventUpcoming },
  { name: 'chaptarr-queue', labelKey: 'media.queue_page.title', icon: msDownload },
];

/** Fiches : un livre relève de la bibliothèque, un auteur de l'onglet Auteurs. */
const PARENT_OF: Record<string, string> = {
  'chaptarr-book': 'chaptarr',
  'chaptarr-author': 'chaptarr-authors',
};

export const CHAPTARR_BOTTOM_NAV: BottomNavItem[] = CHAPTARR_PAGES.map((page): BottomNavItem => ({
  labelKey: page.labelKey,
  icon: page.icon,
  to: { name: page.name },
  matches: (route) => PARENT_OF[String(route.name)] === page.name,
}));

/** FAB du service (mobile) : ajout d'un livre, exécuté par la bibliothèque (`?action=add`). */
export const CHAPTARR_FAB: RouteFab = {
  icon: msAdd,
  labelKey: 'books.add.title',
  action: 'add',
  index: 'chaptarr',
  testId: 'books-add',
};
