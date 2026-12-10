// SPDX-License-Identifier: AGPL-3.0-or-later
// Lecture du Débit en direct partagée entre widgets (Débit en direct, Charge
// du serveur, ticket #382) : même clé de requête, même cadence, donc une
// seule lecture quand les deux sont sur l'accueil.

import { useQuery } from '@tanstack/vue-query';
import { toValue, type MaybeRefOrGetter } from 'vue';
import { useRefreshInterval } from '../../app/live';
import { LIVE_POLL_MS, dashboardApi } from './dashboard-api';

export const THROUGHPUT_KEY = ['dashboard', 'throughput'] as const;

/** Débits des clients de téléchargement et état du VPN, relus toutes les 10 s. */
export function useThroughputQuery(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: THROUGHPUT_KEY,
    queryFn: ({ signal }) => dashboardApi.throughput(signal),
    refetchInterval: useRefreshInterval('downloads', LIVE_POLL_MS),
    enabled: () => toValue(enabled),
    retry: false,
  });
}
