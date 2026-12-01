// SPDX-License-Identifier: AGPL-3.0-or-later
// Onglets de Tautulli (lot 8.1) : le résumé (`/tautulli`, adresse de la page
// de l'original : lectures en cours et résumé du visionnage) et les
// statistiques détaillées (filtres, graphiques, historique, bibliothèques,
// utilisateurs). En haut sur grand écran, dans la barre basse sur mobile.

import { msBarChart, msDashboard } from '../../components/symbols';
import type { BottomNavItem } from '../../app/navigation';

export const TAUTULLI_SECTIONS = ['summary', 'stats'] as const;
export type TautulliSection = (typeof TAUTULLI_SECTIONS)[number];

export const TAUTULLI_ROUTES: Record<TautulliSection, { name: string; path: string }> = {
  summary: { name: 'tautulli', path: 'tautulli' },
  stats: { name: 'tautulli-stats', path: 'tautulli/statistiques' },
};

const ICONS: Record<TautulliSection, string> = { summary: msDashboard, stats: msBarChart };

export const TAUTULLI_TABS: BottomNavItem[] = TAUTULLI_SECTIONS.map((section) => ({
  labelKey: `tautulli.nav.${section}`,
  icon: ICONS[section],
  to: { name: TAUTULLI_ROUTES[section].name },
}));

export function tautulliSectionOf(name: unknown): TautulliSection {
  return TAUTULLI_SECTIONS.find((section) => TAUTULLI_ROUTES[section].name === name) ?? 'summary';
}
