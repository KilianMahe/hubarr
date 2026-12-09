// SPDX-License-Identifier: AGPL-3.0-or-later
// Barres de progression (design/cinema/DESIGN.md §5) : rail `track`, 8 px par
// défaut (défauts de `VProgressLinear`), 6 px dans les widgets, 5 px pour les
// sessions de lecture ; remplissage selon l'état de l'élément suivi.

export const PROGRESS_HEIGHTS = { default: 8, widget: 6, session: 5 } as const;

/** État de l'élément dont la barre montre l'avancement. */
export type ProgressTone = 'active' | 'done' | 'warning' | 'error';

const PROGRESS_COLORS: Record<ProgressTone, string> = {
  active: 'primary',
  done: 'success',
  warning: 'warning',
  error: 'error',
};

/** Couleur du thème du remplissage d'une barre de progression. */
export function progressColor(tone: ProgressTone): string {
  return PROGRESS_COLORS[tone];
}
