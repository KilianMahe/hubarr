// SPDX-License-Identifier: AGPL-3.0-or-later
// Onglets de Tracearr (P5c.7, V9) : résumé, lectures en cours,
// statistiques, historique, utilisateurs, comparaison des utilisateurs. En
// haut sur grand écran, dans la barre basse sur mobile (sans FAB), où
// « Utilisateurs » ouvre un menu (liste, comparaison) pour garder cinq
// onglets. URL propres à Hubarr, `/tracearr` restant la page de l'original
// (le résumé).

import {
  msBalance,
  msBarChart,
  msDashboard,
  msGroup,
  msHistory,
  msPlayCircle,
} from '../../components/symbols';
import type { BottomNavItem } from '../../app/navigation';

export const TRACEARR_SECTIONS = [
  'summary',
  'now',
  'stats',
  'history',
  'users',
  'compare',
] as const;
export type TracearrSection = (typeof TRACEARR_SECTIONS)[number];

export const TRACEARR_ROUTES: Record<TracearrSection, { name: string; path: string }> = {
  summary: { name: 'tracearr', path: 'tracearr' },
  now: { name: 'tracearr-now', path: 'tracearr/en-cours' },
  stats: { name: 'tracearr-stats', path: 'tracearr/statistiques' },
  history: { name: 'tracearr-history', path: 'tracearr/historique' },
  users: { name: 'tracearr-users', path: 'tracearr/utilisateurs' },
  compare: { name: 'tracearr-compare', path: 'tracearr/comparaison' },
};

const ICONS: Record<TracearrSection, string> = {
  summary: msDashboard,
  now: msPlayCircle,
  stats: msBarChart,
  history: msHistory,
  users: msGroup,
  compare: msBalance,
};

/** Fiche d'un utilisateur (P5d.2, V23), rattachée à l'onglet Utilisateurs. */
export const TRACEARR_USER_ROUTE = { name: 'tracearr-user', path: 'tracearr/utilisateurs/:key' };

const tab = (section: TracearrSection): BottomNavItem => ({
  labelKey: `tracearr.nav.${section}`,
  icon: ICONS[section],
  to: { name: TRACEARR_ROUTES[section].name },
});

export const TRACEARR_TABS: BottomNavItem[] = TRACEARR_SECTIONS.flatMap(
  (section): BottomNavItem[] => {
    if (section === 'compare') return [];
    if (section !== 'users') return [tab(section)];
    return [
      {
        ...tab('users'),
        matches: (route) => route.name === TRACEARR_USER_ROUTE.name,
        menu: (['users', 'compare'] as const).map((entry) => ({
          id: TRACEARR_ROUTES[entry].name,
          labelKey: `tracearr.nav.${entry}`,
          icon: ICONS[entry],
          to: { name: TRACEARR_ROUTES[entry].name },
          testId: `tracearr-menu-${entry}`,
          ...(entry === 'users'
            ? {
                active: (route) =>
                  route.name === TRACEARR_ROUTES.users.name ||
                  route.name === TRACEARR_USER_ROUTE.name,
              }
            : {}),
        })),
      },
    ];
  },
);

export function tracearrSectionOf(name: unknown): TracearrSection {
  if (name === TRACEARR_USER_ROUTE.name) return 'users';
  return TRACEARR_SECTIONS.find((section) => TRACEARR_ROUTES[section].name === name) ?? 'summary';
}
