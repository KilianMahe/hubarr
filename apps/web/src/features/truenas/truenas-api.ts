// SPDX-License-Identifier: AGPL-3.0-or-later
// Page TrueNAS : aperçu (relu toutes les 10 s), historique de la période,
// seuils des notifications, alertes ignorées ou rétablies (#409), erreurs
// ZFS d'un disque effacées et réglages de l'API qui le permet (#456) ;
// teintes des états des pools et des alertes.

import {
  trueNasAlertActionSchema,
  trueNasClearApiSchema,
  trueNasClearApiTestSchema,
  trueNasDiskClearSchema,
  trueNasHistorySchema,
  trueNasOverviewSchema,
  trueNasSettingsSchema,
  type TrueNasAlertLevel,
  type TrueNasClearApiSave,
  type TrueNasDiskDetail,
  type TrueNasPool,
  type TrueNasRange,
  type TrueNasSettings,
} from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { toValue, type MaybeRefOrGetter, type Ref } from 'vue';
import { api } from '../../app/api/client';
import { useRefreshInterval } from '../../app/live';

export const TRUENAS_KEY = ['truenas'] as const;
/** Relecture de l'aperçu (processeur, mémoire, réseau) en cadence Normale. */
export const TRUENAS_REFRESH_MS = 10_000;

/** `enabled` : lecture suspendue (TrueNAS non configuré, widget « Charge du serveur »). */
export function useTrueNasOverview(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: TRUENAS_KEY,
    queryFn: ({ signal }) => api.get('/api/truenas', trueNasOverviewSchema, signal),
    refetchInterval: useRefreshInterval('system', TRUENAS_REFRESH_MS),
    enabled: () => toValue(enabled),
  });
}

export function useTrueNasHistory(range: Ref<TrueNasRange>) {
  return useQuery({
    queryKey: [...TRUENAS_KEY, 'history', range] as const,
    queryFn: ({ signal }) =>
      api.get(`/api/truenas/history?range=${range.value}`, trueNasHistorySchema, signal),
    refetchInterval: 60_000,
  });
}

export function useTrueNasSettingsSave() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: Partial<TrueNasSettings>) =>
      api.post('/api/truenas/settings', body, trueNasSettingsSchema),
    onSuccess: () => client.invalidateQueries({ queryKey: TRUENAS_KEY }),
  });
}

/** Ignore (`dismissed: true`) ou rétablit une alerte (admins), puis relit l'aperçu. */
export function useTrueNasAlertDismiss() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dismissed }: { id: string; dismissed: boolean }) =>
      api.post(
        `/api/truenas/alerts/${encodeURIComponent(id)}/${dismissed ? 'dismiss' : 'restore'}`,
        {},
        trueNasAlertActionSchema,
      ),
    onSuccess: () => client.invalidateQueries({ queryKey: TRUENAS_KEY }),
  });
}

/** Réglages de l'API d'effacement des erreurs ZFS (admins, boîte de réglages ouverte). */
export function useTrueNasClearApi(enabled: MaybeRefOrGetter<boolean>) {
  return useQuery({
    queryKey: [...TRUENAS_KEY, 'clear-api'] as const,
    queryFn: ({ signal }) => api.get('/api/truenas/clear-api', trueNasClearApiSchema, signal),
    enabled: () => toValue(enabled),
  });
}

export function useTrueNasClearApiSave() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: TrueNasClearApiSave) =>
      api.post('/api/truenas/clear-api', body, trueNasClearApiSchema),
    onSuccess: () => client.invalidateQueries({ queryKey: TRUENAS_KEY }),
  });
}

/** « Tester » : valeurs du formulaire, vides → valeurs enregistrées. */
export function useTrueNasClearApiTest() {
  return useMutation({
    mutationFn: (body: { url?: string; token?: string }) =>
      api.post('/api/truenas/clear-api/test', body, trueNasClearApiTestSchema),
  });
}

/** Efface les erreurs ZFS d'un disque (`zpool clear`, admins), puis relit l'aperçu. */
export function useTrueNasDiskClear() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (name: string) =>
      api.post(`/api/truenas/disks/${encodeURIComponent(name)}/clear`, {}, trueNasDiskClearSchema),
    onSuccess: () => client.invalidateQueries({ queryKey: TRUENAS_KEY }),
  });
}

/** Teinte de l'état d'un pool : en ligne, dégradé, hors service. */
export function poolTone(pool: Pick<TrueNasPool, 'healthy' | 'status'>): string {
  if (pool.healthy && pool.status === 'ONLINE') return 'success';
  if (pool.status === 'DEGRADED' || pool.healthy) return 'warning';
  return 'error';
}

/** Teinte de l'état d'un disque. */
export function diskTone(status: string, errors: number): string {
  if (status !== 'ONLINE') return 'error';
  return errors > 0 ? 'warning' : 'success';
}

export function alertTone(level: TrueNasAlertLevel): string {
  switch (level) {
    case 'INFO':
    case 'NOTICE':
      return 'info';
    case 'WARNING':
      return 'warning';
    default:
      return 'error';
  }
}

/** Teinte d'une jauge : orange à partir de `warning`, rouge à partir de `error`. */
export function meterTone(value: number | null, warning = 80, error = 90): string {
  if (value === null) return 'neutral';
  if (value >= error) return 'error';
  if (value >= warning) return 'warning';
  return 'success';
}

/**
 * Teinte de la température d'un disque : un SSD chauffe davantage qu'un
 * disque dur (seuils 60 / 70 °C contre 45 / 55 °C).
 */
export function diskTemperatureTone(disk: Pick<TrueNasDiskDetail, 'temperature' | 'type'>): string {
  const ssd = disk.type !== null && /SSD|NVME/i.test(disk.type);
  return meterTone(disk.temperature, ssd ? 60 : 45, ssd ? 70 : 55);
}

/** Durée de fonctionnement : jours, heures, minutes. */
export function uptimeParts(
  seconds: number | null,
): { days: number; hours: number; minutes: number } | null {
  if (seconds === null) return null;
  const total = Math.floor(seconds / 60);
  return {
    days: Math.floor(total / 1440),
    hours: Math.floor((total % 1440) / 60),
    minutes: total % 60,
  };
}

/** Valeur la plus haute (arrondie) et nombre d'éléments qui l'atteignent (threads, cœurs). */
export function peak(values: readonly number[]): { value: number; count: number } | null {
  if (values.length === 0) return null;
  const rounded = values.map((value) => Math.round(value));
  const value = Math.max(...rounded);
  return { value, count: rounded.filter((item) => item === value).length };
}

/** Part utilisée d'un pool (%), `null` si sa taille est inconnue. */
export function poolUsedPercent(pool: Pick<TrueNasPool, 'size' | 'allocated'>): number | null {
  return pool.size !== null && pool.allocated !== null && pool.size > 0
    ? (pool.allocated / pool.size) * 100
    : null;
}

/**
 * Pool le plus rempli (part utilisée la plus haute), `null` si aucun pool n'a
 * de taille connue : c'est lui qui donne l'alerte d'espace disque.
 */
export function fullestPool<T extends Pick<TrueNasPool, 'size' | 'allocated'>>(
  pools: readonly T[],
): { pool: T; percent: number } | null {
  let fullest: { pool: T; percent: number } | null = null;
  for (const pool of pools) {
    const percent = poolUsedPercent(pool);
    if (percent !== null && (fullest === null || percent > fullest.percent)) {
      fullest = { pool, percent };
    }
  }
  return fullest;
}

/** Disques d'un pool en erreur ou hors ligne. */
export function poolDisksWithErrors(pool: Pick<TrueNasPool, 'disks'>): number {
  return pool.disks.filter((disk) => disk.errors > 0 || disk.status !== 'ONLINE').length;
}

/** Topologie d'un pool (« 2 × RAIDZ1 · 3 disques par vdev »), `—` si inconnue. */
export function poolTopologyLabel(
  pool: Pick<TrueNasPool, 'topology'>,
  t: (key: string, values: Record<string, unknown>) => string,
): string {
  const { dataVdevs, vdevType, width } = pool.topology;
  if (dataVdevs === 0 || vdevType === null) return '—';
  const base = t('truenas.pool.topology_vdevs', { count: dataVdevs, type: vdevType });
  return width === null || width <= 1
    ? base
    : `${base} · ${t('truenas.pool.topology_width', { width })}`;
}
