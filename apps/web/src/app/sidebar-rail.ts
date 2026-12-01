// SPDX-License-Identifier: AGPL-3.0-or-later
// Barre latérale repliée en rail (icônes seules), grand écran uniquement :
// choix mémorisé par navigateur, comme la variante du thème. Raccourci `[`
// hors des champs de saisie.

import { ref } from 'vue';
import { browserStorage, readStoredChoice, storeChoice } from './view-mode';

export const SIDEBAR_RAIL_STORAGE_KEY = 'hubarr.sidebar-rail';
export const SIDEBAR_RAIL_SHORTCUT = '[';

/** Rail enregistré (`true` : barre repliée) ; dépliée par défaut. */
export function readSidebarRail(store: Storage | null = browserStorage()): boolean {
  return readStoredChoice(SIDEBAR_RAIL_STORAGE_KEY, ['rail', 'full'], 'full', store) === 'rail';
}

/** État partagé par la barre latérale et le raccourci clavier. */
export const sidebarRail = ref(readSidebarRail());

export function setSidebarRail(rail: boolean, store: Storage | null = browserStorage()): void {
  sidebarRail.value = rail;
  storeChoice(SIDEBAR_RAIL_STORAGE_KEY, rail ? 'rail' : 'full', store);
}

export function toggleSidebarRail(store: Storage | null = browserStorage()): void {
  setSidebarRail(!sidebarRail.value, store);
}

/**
 * Le raccourci `[` replie ou déplie la barre : touche seule, ni dans un champ
 * de saisie ni dans une zone éditable, ni dans un dialogue ou un menu ouvert,
 * ni pendant une composition (IME).
 */
export function isSidebarRailShortcut(event: KeyboardEvent): boolean {
  if (event.key !== SIDEBAR_RAIL_SHORTCUT || event.isComposing) return false;
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  const target = event.target;
  if (!(target instanceof HTMLElement)) return true;
  return !(
    target.isContentEditable ||
    target.closest('input, textarea, select, .v-overlay__content') !== null
  );
}
