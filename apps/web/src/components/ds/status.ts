// SPDX-License-Identifier: AGPL-3.0-or-later
// États affichés par `StatusDot` (design/refonte/DESIGN.md §5) et couleur du
// thème associée : vert téléchargé, accent en cours, orange manquant, bleu à
// venir, rouge en erreur, gris pour ce qui est en pause, en file ou non suivi.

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
