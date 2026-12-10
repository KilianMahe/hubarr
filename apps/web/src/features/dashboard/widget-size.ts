// SPDX-License-Identifier: AGPL-3.0-or-later
// Taille courante d'un widget de l'accueil (lot 6, design/cinema/DESIGN.md §4),
// fournie par la grille (et l'aperçu du catalogue) à la carte qu'elle
// contient : une carte adapte son rendu à sa case (titre petit sur une case
// d'une rangée, rendus compacts du lot 6B). Hors de la grille : `null`.

import type { HomeMobileSize } from '@hubarr/shared';
import { computed, inject, provide, type ComputedRef, type InjectionKey } from 'vue';

export interface WidgetSize {
  /** Colonnes (sur 12) et rangées sur grand écran. */
  w: number;
  h: number;
  /** Taille sur mobile. */
  m: HomeMobileSize;
  /** Grille mobile (2 colonnes) : la taille affichée est `m`. */
  mobile: boolean;
}

const KEY: InjectionKey<ComputedRef<WidgetSize | null>> = Symbol('widget-size');

/** Donne la taille `size()` aux cartes contenues. */
export function provideWidgetSize(size: () => WidgetSize | null): void {
  provide(KEY, computed(size));
}

/** Taille de la case du widget courant, ou `null` hors de la grille. */
export function useWidgetSize(): ComputedRef<WidgetSize | null> {
  return inject(
    KEY,
    computed(() => null),
    false,
  );
}

/** Case d'une seule rangée (PC) ou taille S (mobile) : titre petit, contenu compact. */
export function isCompact(size: WidgetSize | null): boolean {
  if (size === null) return false;
  return size.mobile ? size.m === 's' : size.h === 1;
}

/** Case d'une seule rangée : une rangée sur PC, S ou M sur mobile. */
export function isOneRow(size: WidgetSize | null): boolean {
  if (size === null) return false;
  return size.mobile ? size.m !== 'l' : size.h === 1;
}

/** Taille S sur mobile (case de 140 × 1 colonne) : la plus étroite. */
export function isMobileSmall(size: WidgetSize | null): boolean {
  return size !== null && size.mobile && size.m === 's';
}
