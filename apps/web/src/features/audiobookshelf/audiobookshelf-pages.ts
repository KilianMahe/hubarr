// SPDX-License-Identifier: AGPL-3.0-or-later
// Pages Audiobookshelf de la famille Livres (#618), sur le modèle de
// BookOrbit : onglets (`AudiobookshelfNav` sur grand écran, `meta.tabs` sous
// le titre sur mobile : livres, écoute, auteurs, séries). Lecture seule : pas
// de FAB.

import { msHeadphones, msMenuBook, msPerson, msShelves } from '../../components/symbols';
import type { ArrPage, RouteTab } from '../../app/navigation';

export const AUDIOBOOKSHELF_PAGES: ArrPage[] = [
  { name: 'audiobookshelf', labelKey: 'books.nav.books', icon: msMenuBook },
  { name: 'audiobookshelf-listening', labelKey: 'books.nav.listening', icon: msHeadphones },
  { name: 'audiobookshelf-authors', labelKey: 'books.nav.authors', icon: msPerson },
  { name: 'audiobookshelf-series', labelKey: 'books.nav.series', icon: msShelves },
];

/** Fiches : un livre relève de l'onglet Livres, un auteur de l'onglet Auteurs, une série de l'onglet Séries. */
export const AUDIOBOOKSHELF_PARENT_OF: Record<string, string> = {
  'audiobookshelf-book': 'audiobookshelf',
  'audiobookshelf-author': 'audiobookshelf-authors',
  'audiobookshelf-serie': 'audiobookshelf-series',
};

export const AUDIOBOOKSHELF_ROUTE_TABS: RouteTab[] = AUDIOBOOKSHELF_PAGES.map((page): RouteTab => ({
  labelKey: page.labelKey,
  icon: page.icon,
  to: { name: page.name },
  matches: (route) => AUDIOBOOKSHELF_PARENT_OF[String(route.name)] === page.name,
}));
