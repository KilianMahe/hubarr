// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Glances (ticket #398, admins) : aperçu (relu toutes les 10 s en cadence
// Normale), historique de la période, réglages (nom affiché, interfaces
// masquées) ; tri, filtre et teintes des conteneurs ; processus (tri et
// recherche faits par le serveur) et alertes, lus seulement onglet ouvert ;
// fonctions pures testées hors composant.

import {
  glancesAlertsSchema,
  glancesHistorySchema,
  glancesProcessesSchema,
  glancesOverviewSchema,
  glancesSettingsSchema,
  type GlancesAlert,
  type GlancesAlertLevel,
  type GlancesContainer,
  type GlancesProcessesQuery,
  type GlancesRange,
  type GlancesSettings,
} from '@hubarr/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { toValue, type MaybeRefOrGetter, type Ref } from 'vue';
import { api } from '../../app/api/client';
import { useRefreshInterval } from '../../app/live';

export const GLANCES_KEY = ['glances'] as const;
/** Relecture de l'aperçu (processeur, mémoire, conteneurs) en cadence Normale. */
export const GLANCES_REFRESH_MS = 10_000;

/** `enabled` : lecture suspendue (Glances non configuré, widget « Charge du serveur »). */
export function useGlancesOverview(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: GLANCES_KEY,
    queryFn: ({ signal }) => api.get('/api/glances', glancesOverviewSchema, signal),
    refetchInterval: useRefreshInterval('system', GLANCES_REFRESH_MS),
    enabled: () => toValue(enabled),
  });
}

export function useGlancesHistory(range: Ref<GlancesRange>) {
  return useQuery({
    queryKey: [...GLANCES_KEY, 'history', range] as const,
    queryFn: ({ signal }) =>
      api.get(`/api/glances/history?range=${range.value}`, glancesHistorySchema, signal),
    refetchInterval: 60_000,
  });
}

/** Processus de l'onglet du même nom, relus tant qu'il est ouvert (`enabled`). */
export function useGlancesProcesses(
  query: MaybeRefOrGetter<GlancesProcessesQuery>,
  enabled: MaybeRefOrGetter<boolean>,
) {
  return useQuery({
    queryKey: [...GLANCES_KEY, 'processes', query] as const,
    queryFn: ({ signal }) => {
      const { sort, dir, q } = toValue(query);
      const params = new URLSearchParams({ sort, dir, q });
      return api.get(`/api/glances/processes?${params.toString()}`, glancesProcessesSchema, signal);
    },
    refetchInterval: useRefreshInterval('system', GLANCES_REFRESH_MS),
    // Liste gardée pendant un changement de tri ou de recherche.
    placeholderData: keepPreviousData,
    enabled: () => toValue(enabled),
  });
}

/** Alertes de l'onglet du même nom, relues tant qu'il est ouvert (`enabled`). */
export function useGlancesAlerts(enabled: MaybeRefOrGetter<boolean>) {
  return useQuery({
    queryKey: [...GLANCES_KEY, 'alerts'] as const,
    queryFn: ({ signal }) => api.get('/api/glances/alerts', glancesAlertsSchema, signal),
    refetchInterval: useRefreshInterval('system', GLANCES_REFRESH_MS),
    enabled: () => toValue(enabled),
  });
}

export function useGlancesSettingsSave() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: Partial<GlancesSettings>) =>
      api.post('/api/glances/settings', body, glancesSettingsSchema),
    onSuccess: () => client.invalidateQueries({ queryKey: GLANCES_KEY }),
  });
}

/** Colonnes triables de la liste des conteneurs. */
export const CONTAINER_SORTS = [
  'name',
  'status',
  'cpu',
  'memory',
  'network',
  'disk',
  'uptime',
] as const;
export type ContainerSort = (typeof CONTAINER_SORTS)[number];
export type SortDir = 'asc' | 'desc';

/** Sens par défaut d'une colonne : les plus gourmands d'abord, les noms de A à Z. */
export function defaultDir(sort: ContainerSort): SortDir {
  return sort === 'name' || sort === 'status' ? 'asc' : 'desc';
}

/** Durée de fonctionnement (s), `null` si inconnue. */
export function containerUptime(container: Pick<GlancesContainer, 'startedAt'>, now: number) {
  if (container.startedAt === null) return null;
  return Math.max(0, Math.floor((now - Date.parse(container.startedAt)) / 1000));
}

const total = (a: number | null, b: number | null): number | null =>
  a === null && b === null ? null : (a ?? 0) + (b ?? 0);

function sortValue(
  container: GlancesContainer,
  sort: ContainerSort,
  now: number,
): number | string | null {
  switch (sort) {
    case 'name':
      return container.name.toLowerCase();
    case 'status':
      return container.status;
    case 'cpu':
      return container.cpu;
    case 'memory':
      return container.memory;
    case 'network':
      return total(container.networkIn, container.networkOut);
    case 'disk':
      return total(container.diskRead, container.diskWrite);
    case 'uptime':
      return containerUptime(container, now);
  }
}

/**
 * Conteneurs triés ; une valeur inconnue va toujours à la fin, à égalité le
 * nom départage.
 */
export function sortContainers(
  containers: readonly GlancesContainer[],
  sort: ContainerSort,
  dir: SortDir,
  now = Date.now(),
): GlancesContainer[] {
  const sign = dir === 'asc' ? 1 : -1;
  return [...containers].sort((a, b) => {
    const left = sortValue(a, sort, now);
    const right = sortValue(b, sort, now);
    if (left === null && right !== null) return 1;
    if (right === null && left !== null) return -1;
    if (left !== null && right !== null && left !== right) {
      const diff =
        typeof left === 'string' || typeof right === 'string'
          ? String(left).localeCompare(String(right))
          : left - right;
      if (diff !== 0) return diff * sign;
    }
    return a.name.localeCompare(b.name);
  });
}

/** Conteneurs dont le nom ou l'image contient le texte (casse ignorée). */
export function filterContainers(
  containers: readonly GlancesContainer[],
  query: string,
): GlancesContainer[] {
  const needle = query.trim().toLowerCase();
  if (needle === '') return [...containers];
  return containers.filter(
    (item) =>
      item.name.toLowerCase().includes(needle) || (item.image ?? '').toLowerCase().includes(needle),
  );
}

/** Teinte de l'état d'un conteneur : sain, en marche, en pause ou en démarrage, arrêté. */
export function containerTone(status: string): string {
  const value = status.toLowerCase();
  if (value === 'healthy' || value === 'running') return 'success';
  if (value === 'unhealthy' || value === 'dead') return 'error';
  if (value === 'paused' || value === 'restarting' || value === 'starting' || value === 'created')
    return 'warning';
  return 'neutral';
}

/** Mémoire d'un conteneur rapportée à sa limite (%), `null` sans limite. */
export function containerMemoryShare(container: Pick<GlancesContainer, 'memory' | 'memoryLimit'>) {
  return container.memory !== null && container.memoryLimit !== null && container.memoryLimit > 0
    ? (container.memory / container.memoryLimit) * 100
    : null;
}

/** Nombre de conteneurs par famille d'état (en marche, autres). */
export function containerCounts(containers: readonly Pick<GlancesContainer, 'status'>[]) {
  const running = containers.filter((item) =>
    ['running', 'healthy', 'unhealthy', 'starting'].includes(item.status.toLowerCase()),
  ).length;
  return { total: containers.length, running, stopped: containers.length - running };
}

/** Teinte de l'état d'un processus (lettre psutil). */
export function processTone(status: string): string {
  switch (status.toUpperCase()) {
    case 'R':
      return 'success';
    case 'D':
      return 'warning';
    case 'Z':
      return 'error';
    default:
      return 'neutral';
  }
}

/** Teinte d'un niveau d'alerte de Glances. */
export function alertTone(level: GlancesAlertLevel): string {
  switch (level) {
    case 'critical':
      return 'error';
    case 'warning':
      return 'warning';
    case 'careful':
      return 'info';
    default:
      return 'success';
  }
}

/** Unité de la valeur d'une alerte : pourcentage, température ou nombre brut (charge). */
export function alertUnit(alert: Pick<GlancesAlert, 'plugin' | 'field'>): '%' | '°C' | null {
  if (alert.plugin === 'sensors') return '°C';
  if (alert.plugin === 'load') return null;
  return '%';
}
