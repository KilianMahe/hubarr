// SPDX-License-Identifier: AGPL-3.0-or-later
// Types publics du design system (hors des .vue, résolus par ESLint).

export interface FilterChipOption<V> {
  value: V;
  label: string;
  count?: number | null;
  icon?: string;
  /** Point de couleur (CSS) à la place de l'icône : repère d'un service. */
  dot?: string;
}

/** Puce de `ToggleChips` (choix multiple). */
export interface ToggleChipOption<V> {
  value: V;
  label: string;
  dataTest?: string;
}

/** Entrée de `ViewModeMenu` (P5c.2). */
export interface ViewModeOption<V extends string> {
  value: V;
  icon: string;
  label: string;
}

/** Segment de `SegmentedControl` : libellé, icône, ou les deux (icône seule : `ariaLabel` requis). */
export interface SegmentedOption<V extends string | number> {
  value: V;
  label?: string;
  icon?: string;
  /** Nom accessible d'un segment sans libellé visible. */
  ariaLabel?: string;
  /** Point de couleur (CSS) devant le libellé : repère de type, décoratif. */
  dot?: string;
  /** Segment non proposé (taille non permise…) : visible, inactif. */
  disabled?: boolean;
  dataTest?: string;
}
