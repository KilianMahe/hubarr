// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Hôte (ticket #397, admins) : aperçu (relu toutes les 10 s en cadence
// Normale), historique de la période, réglages (seuils, interfaces masquées) ;
// fonctions pures de mise en forme, testées hors composant.

import {
  hostHistorySchema,
  hostOverviewSchema,
  hostSettingsSchema,
  type HostFilesystem,
  type HostOverview,
  type HostRange,
  type HostSettings,
} from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { toValue, type MaybeRefOrGetter, type Ref } from 'vue';
import { api } from '../../app/api/client';
import { useRefreshInterval } from '../../app/live';

export const HOST_KEY = ['host'] as const;
/** Relecture de l'aperçu (processeur, mémoire, réseau) en cadence Normale. */
export const HOST_REFRESH_MS = 10_000;

/** `enabled` : lecture suspendue (widget « Charge du serveur » avec TrueNAS). */
export function useHostOverview(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: HOST_KEY,
    queryFn: ({ signal }) => api.get('/api/hote', hostOverviewSchema, signal),
    refetchInterval: useRefreshInterval('system', HOST_REFRESH_MS),
    enabled: () => toValue(enabled),
  });
}

export function useHostHistory(range: Ref<HostRange>) {
  return useQuery({
    queryKey: [...HOST_KEY, 'history', range] as const,
    queryFn: ({ signal }) =>
      api.get(`/api/hote/history?range=${range.value}`, hostHistorySchema, signal),
    refetchInterval: 60_000,
  });
}

export function useHostSettingsSave() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: Partial<HostSettings>) =>
      api.post('/api/hote/settings', body, hostSettingsSchema),
    onSuccess: () => client.invalidateQueries({ queryKey: HOST_KEY }),
  });
}

/** Part utilisée d'un volume (%). */
export function filesystemPercent(fs: Pick<HostFilesystem, 'used' | 'total'>): number {
  return fs.total > 0 ? (fs.used / fs.total) * 100 : 0;
}

/** Teinte d'un volume : orange 10 points sous le seuil, rouge au seuil. */
export function filesystemTone(percent: number, threshold: number): string {
  if (percent >= threshold) return 'error';
  if (percent >= threshold - 10) return 'warning';
  return 'primary';
}

/** Teinte d'une température : orange 10 °C sous le seuil (ou le seuil haut du capteur), rouge au-delà. */
export function temperatureTone(
  value: number,
  limits: { high: number | null; critical: number | null },
  fallback: number,
): string {
  const critical = limits.critical ?? fallback;
  const high = limits.high ?? critical - 10;
  if (value >= critical) return 'error';
  if (value >= high) return 'warning';
  return 'success';
}

/** Mémoire du conteneur rapportée à sa limite (%), `null` sans limite. */
export function containerMemoryPercent(hubarr: HostOverview['hubarr']): number | null {
  return hubarr.memory !== null && hubarr.memoryLimit !== null && hubarr.memoryLimit > 0
    ? (hubarr.memory / hubarr.memoryLimit) * 100
    : null;
}
