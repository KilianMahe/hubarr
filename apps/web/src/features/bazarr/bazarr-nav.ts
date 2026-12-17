// SPDX-License-Identifier: AGPL-3.0-or-later
// Onglets de Bazarr (`bazarr/_nav.html.twig`) : en haut sur grand écran
// (`BazarrNav`), sous le titre sur mobile (`meta.tabs`, P5b.4, D131). Bazarr n'a pas
// de pages d'administration dans l'original : pas d'onglet « Serveur » (D138).

import { msHistory, msSearch, msTheaters, msTv } from '../../components/symbols';
import type { RouteTab } from '../../app/navigation';

export const BAZARR_TABS: RouteTab[] = [
  { labelKey: 'bazarr.nav.wanted', icon: msSearch, to: { name: 'bazarr' } },
  { labelKey: 'bazarr.nav.movies', icon: msTheaters, to: { name: 'bazarr-movies' } },
  {
    labelKey: 'bazarr.nav.series',
    icon: msTv,
    to: { name: 'bazarr-series' },
    matches: (route) => route.name === 'bazarr-series-detail',
  },
  { labelKey: 'bazarr.nav.history', icon: msHistory, to: { name: 'bazarr-history' } },
];
