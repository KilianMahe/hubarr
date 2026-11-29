// SPDX-License-Identifier: AGPL-3.0-or-later
// « Actualiser la liste » d'une file d'attente Radarr ou Sonarr (tableau de
// bord, pages « File d'attente ») : avec le droit d'écriture, l'instance
// relit d'abord ses clients de téléchargement (`RefreshMonitoredDownloads`),
// puis la file est relue (même clé de cache partout).

import type { QueryClient } from '@tanstack/vue-query';
import { moviesApi, moviesKeys } from '../movies/movies-api';
import { seriesApi, seriesKeys } from '../series/series-api';

export interface QueueTarget {
  service: 'radarr' | 'sonarr';
  slug: string;
}

export async function reloadQueues(
  client: QueryClient,
  targets: readonly QueueTarget[],
  canWrite: (target: QueueTarget) => boolean,
): Promise<void> {
  await Promise.allSettled(
    targets
      .filter(canWrite)
      .map((target) =>
        target.service === 'radarr'
          ? moviesApi.refreshDownloads(target.slug)
          : seriesApi.queueRefresh(target.slug),
      ),
  );
  await Promise.allSettled(
    targets.map((target) =>
      client.refetchQueries({
        queryKey:
          target.service === 'radarr'
            ? moviesKeys.queue(target.slug)
            : seriesKeys.queue(target.slug),
      }),
    ),
  );
}
