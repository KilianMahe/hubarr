// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Monitoring : état des services (relu toutes les 30 s), historique de
// la période choisie, réglages ; libellés et teintes des statuts.

import {
  monitoringHistoryResponseSchema,
  monitoringResponseSchema,
  type MonitoredStatus,
  type MonitoringBucket,
  type MonitoringRange,
  type MonitoringResponse,
  type MonitoringSettingsSave,
} from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import type { Ref } from 'vue';
import { api } from '../../app/api/client';

export const MONITORING_KEY = ['monitoring'] as const;
export const MONITORING_REFRESH_MS = 30_000;

export function useMonitoring() {
  return useQuery({
    queryKey: MONITORING_KEY,
    queryFn: ({ signal }) => api.get('/api/monitoring', monitoringResponseSchema, signal),
    refetchInterval: MONITORING_REFRESH_MS,
  });
}

/** Réglages seuls (section des paramètres) : lus une fois, sans relecture périodique. */
export function useMonitoringSettings() {
  return useQuery({
    queryKey: MONITORING_KEY,
    queryFn: ({ signal }) => api.get('/api/monitoring', monitoringResponseSchema, signal),
    select: (data) => data.settings,
  });
}

export function useMonitoringHistory(range: Ref<MonitoringRange>) {
  return useQuery({
    queryKey: [...MONITORING_KEY, 'history', range] as const,
    queryFn: ({ signal }) =>
      api.get(
        `/api/monitoring/history?range=${range.value}`,
        monitoringHistoryResponseSchema,
        signal,
      ),
    refetchInterval: MONITORING_REFRESH_MS * 2,
  });
}

/** Mutation qui renvoie l'état complet (actualisation, réglages) et rafraîchit l'historique. */
function useMonitoringMutation<V = undefined>(run: (variables: V) => Promise<MonitoringResponse>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: (data) => {
      client.setQueryData(MONITORING_KEY, data);
      void client.invalidateQueries({ queryKey: [...MONITORING_KEY, 'history'] });
    },
  });
}

export function useMonitoringRefresh() {
  return useMonitoringMutation(() =>
    api.post('/api/monitoring/refresh', {}, monitoringResponseSchema),
  );
}

export function useMonitoringSettingsSave() {
  return useMonitoringMutation<MonitoringSettingsSave>((body) =>
    api.post('/api/monitoring/settings', body, monitoringResponseSchema),
  );
}

/** Teinte du thème d'un statut (`null` : pas encore sondé). */
export function statusColor(status: MonitoredStatus | null): string {
  switch (status) {
    case 'up':
      return 'success';
    case 'slow':
    case 'very_slow':
      return 'warning';
    case 'down':
    case 'degraded':
      return 'error';
    case null:
      return 'neutral';
  }
}

/** Clé i18n du libellé d'un statut. */
export function statusKey(status: MonitoredStatus | null): string {
  return `monitoring.status.${status ?? 'pending'}`;
}

/** Disponibilité en pourcentage (« 99,93 % », tronquée : jamais 100 % sans l'être), « — » sans échantillon. */
export function formatUptime(value: number | null, locale: string): string {
  if (value === null) return '—';
  const percent = value * 100;
  const digits = percent >= 99 ? 2 : 1;
  return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: digits }).format(
    Math.floor(value * 10 ** (digits + 2)) / 10 ** (digits + 2),
  );
}

/** Teinte d'une tranche de la frise : verte complète, orange partielle, rouge nulle, neutre sans sonde. */
export function bucketTone(bucket: MonitoringBucket | undefined): string {
  if (bucket === undefined || bucket.uptime === null) return 'neutral';
  if (bucket.uptime >= 1) return 'success';
  if (bucket.uptime <= 0) return 'error';
  return 'warning';
}
