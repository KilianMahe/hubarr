// SPDX-License-Identifier: AGPL-3.0-or-later
// Colonnes de la grille d'affiches de Découvrir (design/cinema/DESIGN.md §4,
// `PC-Decouvrir`), mêmes paliers que `.hb-poster-cols` (design-system.css) :
// 8 à 1920 px, 6 à 1440 px ; au-delà de 2240 px (écrans 4K), deux colonnes
// de plus tous les 480 px, jusqu'à 16. Une rangée qui a « Tout voir » s'arrête à une
// ligne sur PC (décision du 06/12/2026) ; sur mobile, elle défile.

import { computed, type ComputedRef } from 'vue';
import { useDisplay } from 'vuetify';

/** Nombre de colonnes pour une largeur de fenêtre (px). */
export function posterColumns(width: number): number {
  if (width >= 3680) return 16;
  if (width >= 3200) return 14;
  if (width >= 2720) return 12;
  if (width >= 2240) return 10;
  if (width >= 1600) return 8;
  if (width >= 1280) return 6;
  if (width >= 960) return 5;
  if (width >= 600) return 4;
  return 3;
}

/** Titres d'une rangée à « Tout voir » : une ligne sur PC, tous sur mobile. */
export function rowLimit(width: number): number | null {
  return width >= 960 ? posterColumns(width) : null;
}

export function useRowLimit(): ComputedRef<number | null> {
  const { width } = useDisplay();
  return computed(() => rowLimit(width.value));
}

/** Garde les `limit` premiers éléments (tous si `limit` est nul). */
export function limitRow<T>(items: readonly T[], limit: number | null): T[] {
  return limit === null ? [...items] : items.slice(0, limit);
}
