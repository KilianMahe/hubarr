// SPDX-License-Identifier: AGPL-3.0-or-later
// État de santé des services (`GET /api/health/services`), partagé par le menu
// santé, la carte Services et les pastilles de la barre latérale, et les paramètres.
// Poussé par le flux temps réel (sujet `health`), sinon relu toutes les 60 s
// comme l'original (le serveur garde 10 s en cache).

import {
  HEALTH_FLAT_SERVICES,
  INSTANCE_TYPES,
  SERVICE_SETTINGS,
  servicesHealthResponseSchema,
  type ServicesHealthResponse,
} from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { api } from './api/client';
import { useLiveQuery } from './live';

export const SERVICES_HEALTH_KEY = ['health', 'services'] as const;
export const SERVICES_HEALTH_INTERVAL_MS = 60_000;

export function useServicesHealth() {
  const refetchInterval = useLiveQuery({
    topic: 'health',
    queryKey: SERVICES_HEALTH_KEY,
    mode: 'set',
    map: (data) => servicesHealthResponseSchema.parse(data),
    fallbackMs: SERVICES_HEALTH_INTERVAL_MS,
    family: 'monitoring',
  });
  return useQuery({
    queryKey: SERVICES_HEALTH_KEY,
    queryFn: ({ signal }) => api.get('/api/health/services', servicesHealthResponseSchema, signal),
    refetchInterval,
    staleTime: 10_000,
  });
}

/** Ligne de santé d'un service configuré ou d'une instance (menu et carte Services). */
export interface HealthRow {
  key: string;
  name: string;
  state: boolean;
}

/**
 * Lignes de santé : TMDB, une ligne par instance Radarr/Sonarr/Lidarr (ou le service
 * sans instance), puis les autres services ; les non configurés sont omis.
 */
export function healthRows(data: ServicesHealthResponse): HealthRow[] {
  const rows: { key: string; name: string; state: boolean | null | undefined }[] = [
    { key: 'tmdb', name: SERVICE_SETTINGS.tmdb.label, state: data.services.tmdb },
  ];
  for (const type of INSTANCE_TYPES) {
    const instances = data.instances[type] ?? [];
    if (instances.length === 0)
      rows.push({ key: type, name: SERVICE_SETTINGS[type].label, state: data.services[type] });
    else
      rows.push(
        ...instances.map((row) => ({
          key: `${type}:${row.slug}`,
          name: row.name,
          state: row.state,
        })),
      );
  }
  for (const id of HEALTH_FLAT_SERVICES) {
    if (id !== 'tmdb')
      rows.push({ key: id, name: SERVICE_SETTINGS[id].label, state: data.services[id] });
  }
  return rows.filter((row): row is HealthRow => typeof row.state === 'boolean');
}
