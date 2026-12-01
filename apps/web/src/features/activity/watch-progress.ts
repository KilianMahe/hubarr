// SPDX-License-Identifier: AGPL-3.0-or-later
// Suivi de lecture (lot 8.2) : libellés des titres en cours et à suivre,
// testés hors composants.

import type { ProgressItem } from '@hubarr/shared';

/** Titre affiché : la série d'un épisode, sinon le titre. */
export function progressTitle(item: ProgressItem): string {
  return (item.mediaType === 'episode' ? item.seriesName : null) ?? item.title ?? '';
}

/** Ligne secondaire : `S01E02 · Titre` d'un épisode, année d'un film. */
export function progressSubtitle(item: ProgressItem): string {
  if (item.mediaType === 'episode') {
    return [item.episodeCode, item.seriesName === null ? null : item.title]
      .filter((part): part is string => part !== null && part !== '')
      .join(' · ');
  }
  return item.year ?? '';
}
