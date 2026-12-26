// SPDX-License-Identifier: AGPL-3.0-or-later
// File d'attente Sonarr (`renderQueue` de `series.html.twig`) : état affiché,
// messages d'un élément, séries sorties de la file.

import type { SeriesQueueItem } from '@hubarr/shared';

/** Relecture de la file (l'original : 2 s) ; relecture des clients un tour sur trois (6 s). */
export const SERIES_QUEUE_POLL_MS = 2_000;
export const SERIES_QUEUE_REFRESH_EVERY = 3;

export type SeriesQueueTone = 'importing' | 'warning' | 'error' | 'ok';

/** Couleur du statut (`statusClass` d'origine) : import, avertissement, erreur, sinon normal. */
export function seriesQueueTone(
  item: Pick<SeriesQueueItem, 'trackedState' | 'trackedStatus' | 'status'>,
): SeriesQueueTone {
  if (item.trackedState === 'importing') return 'importing';
  if (item.trackedStatus === 'error' || item.status === 'failed') return 'error';
  if (item.trackedStatus === 'warning' || item.status === 'warning') return 'warning';
  return 'ok';
}

export const SERIES_QUEUE_TONE_COLORS: Record<SeriesQueueTone, string> = {
  importing: 'secondary',
  warning: 'warning',
  error: 'error',
  ok: 'success',
};

/** Tous les messages d'un élément, un par ligne (infobulle). */
export function statusMessagesText(item: Pick<SeriesQueueItem, 'statusMessages'>): string {
  return item.statusMessages
    .map((message) =>
      [message.title, message.messages.join(', ')].filter((part) => part !== '').join(': '),
    )
    .join('\n');
}

export function seriesIdsOf(items: readonly SeriesQueueItem[]): Set<number> {
  return new Set(items.flatMap((item) => (item.seriesId === null ? [] : [item.seriesId])));
}

/** Séries présentes au relevé précédent et absentes du nouveau (téléchargement terminé). */
export function seriesLeftQueue(
  previous: ReadonlySet<number>,
  items: readonly SeriesQueueItem[],
): number[] {
  const current = seriesIdsOf(items);
  return [...previous].filter((id) => !current.has(id));
}
