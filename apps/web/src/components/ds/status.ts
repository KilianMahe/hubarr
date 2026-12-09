// SPDX-License-Identifier: AGPL-3.0-or-later
// États affichés par `StatusDot` et `StatusChip` (design/cinema/DESIGN.md §5)
// et couleur du thème associée : vert téléchargé, accent en cours, orange
// manquant, bleu à venir, rouge en erreur, gris pour ce qui est en pause, en
// file ou non suivi.

import { LIGHT_PALETTE } from '@hubarr/shared';

export const STATUS_KINDS = [
  'downloaded',
  'downloading',
  'missing',
  'upcoming',
  'unmonitored',
  'error',
  'paused',
  'queued',
] as const;

export type StatusKind = (typeof STATUS_KINDS)[number];

export const STATUS_COLORS: Record<StatusKind, string> = {
  downloaded: 'success',
  downloading: 'primary',
  missing: 'warning',
  upcoming: 'info',
  unmonitored: 'neutral',
  error: 'error',
  paused: 'neutral',
  queued: 'faint',
};

/** Tons des badges d'état : fond teinté et texte du thème. */
export const BADGE_TONES = ['success', 'warning', 'error', 'info', 'neutral'] as const;
export type BadgeTone = (typeof BADGE_TONES)[number];

/**
 * Ton du badge d'une couleur du thème : `primary` (en cours) se lit comme
 * une information, toute couleur hors des tons (`faint`, `muted`…) comme un
 * état neutre.
 */
export function badgeTone(color: string | undefined): BadgeTone {
  if (color === 'primary' || color === 'service') return 'info';
  return (BADGE_TONES as readonly string[]).includes(color ?? '')
    ? (color as BadgeTone)
    : 'neutral';
}

/**
 * Point du badge posé sur une affiche : le badge est toujours clair (lisible
 * sur n'importe quelle image), son point prend donc les couleurs de la
 * variante claire, quel que soit le thème.
 */
export const OVERLAY_BADGE = {
  background: LIGHT_PALETTE.surface,
  text: LIGHT_PALETTE.text,
  dots: {
    success: LIGHT_PALETTE.success,
    warning: LIGHT_PALETTE.warning,
    error: LIGHT_PALETTE.error,
    info: LIGHT_PALETTE.primary,
    neutral: LIGHT_PALETTE.textFaint,
  } satisfies Record<BadgeTone, string>,
  /**
   * Variante teintée (`StatusChip overlay tinted`, affiches TMDB) : fond et
   * texte des badges de la variante claire, pour que « En bibliothèque » (vert)
   * se distingue d'un coup d'œil d'« Absent » (blanc, point gris).
   */
  tints: {
    success: { background: LIGHT_PALETTE.successSoft, text: LIGHT_PALETTE.success },
    warning: { background: LIGHT_PALETTE.warningSoft, text: LIGHT_PALETTE.warning },
    error: { background: LIGHT_PALETTE.errorSoft, text: LIGHT_PALETTE.error },
    info: { background: LIGHT_PALETTE.infoSoft, text: LIGHT_PALETTE.info },
    neutral: { background: LIGHT_PALETTE.surface, text: LIGHT_PALETTE.text },
  } satisfies Record<BadgeTone, { background: string; text: string }>,
} as const;
