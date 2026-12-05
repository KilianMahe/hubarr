// SPDX-License-Identifier: AGPL-3.0-or-later
// Files d'attente Radarr et Sonarr de l'accueil (P5d.1, V21) : toutes les
// instances activées, relues toutes les 10 s, mêmes clés que l'onglet « File
// d'attente » (cache partagé). Partagé par la carte des files d'attente, les
// indicateurs et le bloc « À traiter » de l'accueil : une seule lecture.

import { useQueries } from '@tanstack/vue-query';
import { computed } from 'vue';
import { currentRefreshInterval } from '../../app/live';
import { useSessionStore } from '../../app/stores/session';
import { moviesApi, moviesKeys } from '../movies/movies-api';
import { seriesApi, seriesKeys } from '../series/series-api';
import { LIVE_POLL_MS } from './dashboard-api';
import { MANAGEABLE_STATES, dashboardQueueRows, type QueueSource } from './dashboard-queue';

export function useDashboardQueue() {
  const session = useSessionStore();
  const instances = computed(() => [
    ...session.services.instances.radarr
      .filter((row) => row.enabled)
      .map((row) => ({ service: 'radarr' as const, slug: row.slug, instance: row.name })),
    ...session.services.instances.sonarr
      .filter((row) => row.enabled)
      .map((row) => ({ service: 'sonarr' as const, slug: row.slug, instance: row.name })),
  ]);
  const queries = useQueries({
    queries: computed(() =>
      instances.value.map((source) => ({
        queryKey:
          source.service === 'radarr'
            ? moviesKeys.queue(source.slug)
            : seriesKeys.queue(source.slug),
        queryFn: ({ signal }: { signal: AbortSignal }) =>
          source.service === 'radarr'
            ? moviesApi.queue(source.slug, signal)
            : seriesApi.queue(source.slug, signal),
        refetchInterval: currentRefreshInterval('downloads', LIVE_POLL_MS),
        retry: false,
      })),
    ),
  });
  const loading = computed(() => queries.value.some((query) => query.isPending));
  const rows = computed(() =>
    dashboardQueueRows(
      instances.value.map((source, index): QueueSource => ({
        ...source,
        items: queries.value[index]?.data ?? [],
      })),
    ),
  );
  /** Éléments à problème (import bloqué, avertissement, erreur), à traiter. */
  const problems = computed(() => rows.value.filter((row) => MANAGEABLE_STATES.has(row.state)));
  return { instances, loading, rows, problems };
}
