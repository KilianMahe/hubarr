// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Maintenance (admins) : onglets Nettoyage (lot 15) et Fichiers
// orphelins (lot 16). Chaque onglet garde sa route et son adresse
// (`/nettoyage`, `/fichiers-orphelins`) ; `/maintenance` mène au premier.
// Onglets sous l'en-tête sur grand écran (`SectionTabs`), rangée d'onglets de
// la route (`meta.bottomNav`) sur mobile.

import type { BottomNavItem } from '../../app/navigation';
import { msDeleteSweep, msFolderOpen } from '../../components/symbols';

export const MAINTENANCE_SECTIONS = ['cleanup', 'orphans'] as const;
export type MaintenanceSection = (typeof MAINTENANCE_SECTIONS)[number];

/** Nom de la route de chaque onglet. */
export const MAINTENANCE_ROUTES: Record<MaintenanceSection, { name: string }> = {
  cleanup: { name: 'cleanup' },
  orphans: { name: 'orphans' },
};

const ICONS: Record<MaintenanceSection, string> = {
  cleanup: msDeleteSweep,
  orphans: msFolderOpen,
};

export const MAINTENANCE_TABS: BottomNavItem[] = MAINTENANCE_SECTIONS.map((section) => ({
  labelKey: `maintenance.tab.${section}`,
  icon: ICONS[section],
  to: MAINTENANCE_ROUTES[section],
  testId: `maintenance-tab-${section}`,
}));

/** Routes de la page (entrée active du menu latéral). */
export const MAINTENANCE_ROUTE_NAMES: ReadonlySet<string> = new Set(
  MAINTENANCE_SECTIONS.map((section) => MAINTENANCE_ROUTES[section].name),
);
