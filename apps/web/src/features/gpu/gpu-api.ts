// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Carte graphique (Vikunja #308, admins) : aperçu (relu toutes les 10 s
// en cadence Normale), historique d'une carte, réglage de l'alerte ; fonctions
// pures testées hors composant.

import {
  gpuHistorySchema,
  gpuOverviewSchema,
  gpuSettingsSchema,
  type GpuCard,
  type GpuHistory,
  type GpuRange,
  type GpuSettings,
} from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import type { Ref } from 'vue';
import { api } from '../../app/api/client';
import { useRefreshInterval } from '../../app/live';
import { temperatureTone } from '../host/host-api';

export const GPU_KEY = ['gpu'] as const;
/** Relecture de l'aperçu en cadence Normale. */
export const GPU_REFRESH_MS = 10_000;

export function useGpuOverview() {
  return useQuery({
    queryKey: GPU_KEY,
    queryFn: ({ signal }) => api.get('/api/gpu', gpuOverviewSchema, signal),
    refetchInterval: useRefreshInterval('system', GPU_REFRESH_MS),
  });
}

/** Historique de la carte `gpu` ; aucune lecture tant qu'elle est inconnue (`null`). */
export function useGpuHistory(gpu: Ref<string | null>, range: Ref<GpuRange>) {
  return useQuery({
    queryKey: [...GPU_KEY, 'history', gpu, range] as const,
    queryFn: ({ signal }) => {
      const params = new URLSearchParams({ gpu: gpu.value ?? '', range: range.value });
      return api.get(`/api/gpu/history?${params.toString()}`, gpuHistorySchema, signal);
    },
    refetchInterval: 60_000,
    enabled: () => gpu.value !== null,
  });
}

export function useGpuSettingsSave() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: GpuSettings) => api.post('/api/gpu/settings', body, gpuSettingsSchema),
    onSuccess: () => client.invalidateQueries({ queryKey: GPU_KEY }),
  });
}

/** Mémoire vidéo utilisée (%), `null` si l'une des deux mesures manque. */
export function gpuMemoryPercent(gpu: Pick<GpuCard, 'memoryUsed' | 'memoryTotal'>): number | null {
  const { memoryUsed, memoryTotal } = gpu;
  if (memoryUsed === null || memoryTotal === null || memoryTotal <= 0) return null;
  return (memoryUsed / memoryTotal) * 100;
}

/** Teinte de la température face au seuil de l'alerte, `neutral` si inconnue. */
export function gpuTemperatureTone(temperature: number | null, threshold: number): string {
  if (temperature === null) return 'neutral';
  return temperatureTone(temperature, { high: null, critical: null }, threshold);
}

/** Mesures vidéo de la carte : encodage et décodage, ou le moteur unique d'Intel. */
export function gpuVideoMeasures(
  gpu: Pick<GpuCard, 'encoder' | 'decoder' | 'video'>,
): { key: 'encoder' | 'decoder' | 'video'; value: number }[] {
  return (['encoder', 'decoder', 'video'] as const).flatMap((key) => {
    const value = gpu[key];
    return value === null ? [] : [{ key, value }];
  });
}

export const GPU_METRICS = ['utilization', 'video', 'memory', 'temperature', 'power'] as const;
export type GpuMetric = (typeof GPU_METRICS)[number];

/**
 * Courbes proposées pour une carte : celles qu'elle mesure en ce moment ou
 * qu'elle a mesurées sur la période ; l'utilisation reste toujours proposée.
 */
export function gpuMetrics(gpu: GpuCard, history: GpuHistory | undefined): GpuMetric[] {
  const known = (key: 'encoder' | 'decoder' | 'video' | 'memoryUsed' | 'temperature' | 'power') =>
    gpu[key] !== null || (history?.[key].some((value) => value !== null) ?? false);
  const shown: Record<GpuMetric, boolean> = {
    utilization: true,
    video: known('encoder') || known('decoder') || known('video'),
    memory: known('memoryUsed'),
    temperature: known('temperature'),
    power: known('power'),
  };
  return GPU_METRICS.filter((metric) => shown[metric]);
}
