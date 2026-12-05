// SPDX-License-Identifier: AGPL-3.0-or-later
// Monitoring des services (page Monitoring, réservée aux admins) : un sondeur
// de fond interroge chaque service et chaque instance configurés à intervalle
// régulier (statut, latence), retient la version installée et vérifie les
// mises à jour (API du service, sinon dernière release GitHub).
//
// Cible suivie : `radarr:<slug>` / `sonarr:<slug>` pour une instance, l'identifiant
// du service sinon (`prowlarr`, `qbittorrent`…).

import { z } from 'zod';
import { serviceIdSchema } from './settings';

/** Réglages du monitoring (réglage global admin). */
export const monitoringSettingsSchema = z.object({
  /** Intervalle entre deux sondes de chaque service (s). */
  intervalSeconds: z.number().int().min(30).max(3600),
  /** Durée d'indisponibilité continue avant la notification « service injoignable » (min). */
  downAfterMinutes: z.number().int().min(1).max(240),
  /** Vérifier sur GitHub les mises à jour des services dont l'API ne les donne pas. */
  githubUpdates: z.boolean(),
  /** Notification « stockage bientôt plein » sous ce nombre de jours avant la saturation estimée (lot 38). */
  storageAlertDays: z.number().int().min(1).max(365),
});
export type MonitoringSettings = z.infer<typeof monitoringSettingsSchema>;

export const DEFAULT_MONITORING_SETTINGS: MonitoringSettings = {
  intervalSeconds: 60,
  downAfterMinutes: 5,
  githubUpdates: true,
  storageAlertDays: 30,
};

export const monitoringSettingsSaveSchema = monitoringSettingsSchema.partial();
export type MonitoringSettingsSave = z.infer<typeof monitoringSettingsSaveSchema>;

/** Statut d'une cible (classement de la latence de `service-health`). */
export const MONITORED_STATUSES = ['up', 'slow', 'very_slow', 'down', 'degraded'] as const;
export type MonitoredStatus = (typeof MONITORED_STATUSES)[number];

export const UPDATE_SOURCES = ['service', 'github'] as const;
export type UpdateSource = (typeof UPDATE_SOURCES)[number];

export const serviceUpdateSchema = z.object({
  version: z.string(),
  source: z.enum(UPDATE_SOURCES),
  /** Notes de version (release GitHub), `null` pour une mise à jour signalée par le service. */
  url: z.string().nullable(),
});
export type ServiceUpdate = z.infer<typeof serviceUpdateSchema>;

/** Disponibilité (0 à 1) sur 24 h, 7 j et 30 j ; `null` sans échantillon. */
export const uptimeSchema = z.object({
  day: z.number().min(0).max(1).nullable(),
  week: z.number().min(0).max(1).nullable(),
  month: z.number().min(0).max(1).nullable(),
});
export type Uptime = z.infer<typeof uptimeSchema>;

export const monitoredServiceSchema = z.object({
  key: z.string(),
  service: serviceIdSchema,
  /** Slug de l'instance Radarr/Sonarr, `null` pour un service à configuration unique. */
  instance: z.string().nullable(),
  name: z.string(),
  /** `null` tant qu'aucune sonde n'a eu lieu. */
  status: z.enum(MONITORED_STATUSES).nullable(),
  latencyMs: z.number().int().nullable(),
  checkedAt: z.iso.datetime().nullable(),
  /** Début de l'indisponibilité en cours. */
  downSince: z.iso.datetime().nullable(),
  version: z.string().nullable(),
  update: serviceUpdateSchema.nullable(),
  uptime: uptimeSchema,
});
export type MonitoredService = z.infer<typeof monitoredServiceSchema>;

/** `GET /api/monitoring`. */
export const monitoringResponseSchema = z.object({
  settings: monitoringSettingsSchema,
  services: z.array(monitoredServiceSchema),
  /** Dernière vérification des mises à jour. */
  updatesCheckedAt: z.iso.datetime().nullable(),
});
export type MonitoringResponse = z.infer<typeof monitoringResponseSchema>;

/** Périodes de l'historique : découpage en tranches de durée égale. */
export const MONITORING_RANGES = ['24h', '7d', '30d'] as const;
export type MonitoringRange = (typeof MONITORING_RANGES)[number];
export const monitoringRangeSchema = z.enum(MONITORING_RANGES);

export const MONITORING_RANGE_SPECS: Record<
  MonitoringRange,
  { buckets: number; bucketMinutes: number }
> = {
  '24h': { buckets: 48, bucketMinutes: 30 },
  '7d': { buckets: 56, bucketMinutes: 180 },
  '30d': { buckets: 30, bucketMinutes: 24 * 60 },
};

export const monitoringBucketSchema = z.object({
  /** Part des sondes réussies (0 à 1), `null` sans sonde dans la tranche. */
  uptime: z.number().min(0).max(1).nullable(),
  /** Latence moyenne des sondes réussies (ms). */
  latencyMs: z.number().int().nullable(),
});
export type MonitoringBucket = z.infer<typeof monitoringBucketSchema>;

/** `GET /api/monitoring/history?range=…` : tranches de chaque cible, de la plus ancienne à la plus récente. */
export const monitoringHistoryResponseSchema = z.object({
  range: monitoringRangeSchema,
  /** Début de la première tranche. */
  start: z.iso.datetime(),
  bucketMinutes: z.number().int(),
  series: z.record(z.string(), z.array(monitoringBucketSchema)),
});
export type MonitoringHistoryResponse = z.infer<typeof monitoringHistoryResponseSchema>;

export const monitoringHistoryQuerySchema = z.object({
  range: monitoringRangeSchema.catch('24h'),
});
