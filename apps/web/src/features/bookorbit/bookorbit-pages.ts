// SPDX-License-Identifier: AGPL-3.0-or-later
// Pages BookOrbit de la famille Livres (#508), sur le modèle de Chaptarr :
// onglets (`BookorbitNav` sur grand écran, `meta.tabs` sous le titre sur
// mobile : livres, lecture, auteurs, séries, découvrir). Les demandes ont leur page dans
// la famille Demandes (#509). Pas de FAB.

import { msBookmark, msExplore, msMenuBook, msPerson, msShelves } from '../../components/symbols';
import type { ArrPage, RouteTab } from '../../app/navigation';

export const BOOKORBIT_PAGES: ArrPage[] = [
  { name: 'bookorbit', labelKey: 'books.nav.books', icon: msMenuBook },
  { name: 'bookorbit-reading', labelKey: 'books.nav.reading', icon: msBookmark },
  { name: 'bookorbit-authors', labelKey: 'books.nav.authors', icon: msPerson },
  { name: 'bookorbit-series', labelKey: 'books.nav.series', icon: msShelves },
  { name: 'bookorbit-discover', labelKey: 'books.nav.discover', icon: msExplore },
];

/** Fiches : un livre relève de l'onglet Livres, un auteur de l'onglet Auteurs, une série de l'onglet Séries. */
export const BOOKORBIT_PARENT_OF: Record<string, string> = {
  'bookorbit-book': 'bookorbit',
  'bookorbit-author': 'bookorbit-authors',
  'bookorbit-serie': 'bookorbit-series',
};

export const BOOKORBIT_ROUTE_TABS: RouteTab[] = BOOKORBIT_PAGES.map((page): RouteTab => ({
  labelKey: page.labelKey,
  icon: page.icon,
  to: { name: page.name },
  matches: (route) => BOOKORBIT_PARENT_OF[String(route.name)] === page.name,
}));
