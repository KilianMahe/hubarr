// SPDX-License-Identifier: AGPL-3.0-or-later
// Prévision du stockage (lot 38, page Monitoring et widget d'accueil, admins) :
// l'occupation des volumes est relevée chaque heure (disques Radarr/Sonarr
// portant un dossier racine, pools TrueNAS), gardée 90 jours ; la tendance
// des 30 derniers jours (régression linéaire) donne la date estimée de
// saturation.
//
// Volume suivi : `arr:<point de montage>` ou `truenas:<pool>`.

import { z } from 'zod';

/** Origine d'un volume. */
export const STORAGE_SOURCES = ['arr', 'truenas'] as const;
export type StorageSource = (typeof STORAGE_SOURCES)[number];

/** Fenêtre de la tendance et de la courbe (jours). */
export const STORAGE_FORECAST_DAYS = 30;
/** Recul minimal des mesures pour estimer une tendance (heures). */
export const STORAGE_FORECAST_MIN_HOURS = 24;
/** Au-delà, la saturation n'est pas prévisible : volume « stable » (jours). */
export const STORAGE_FORECAST_MAX_DAYS = 5 * 365;

/**
 * État de la prévision : mesures insuffisantes (moins de 24 h de recul),
 * volume stable (tendance nulle ou en baisse, ou saturation à plus de 5 ans),
 * volume qui se remplit (date estimée de saturation).
 */
export const STORAGE_FORECAST_STATUSES = ['insufficient', 'stable', 'filling'] as const;
export type StorageForecastStatus = (typeof STORAGE_FORECAST_STATUSES)[number];

export const storageForecastSchema = z.object({
  status: z.enum(STORAGE_FORECAST_STATUSES),
  /** Croissance moyenne (octets par jour), `null` sans tendance. */
  growthPerDay: z.number().nullable(),
  /** Date estimée de saturation (`filling` seulement). */
  fullAt: z.iso.datetime().nullable(),
  /** Jours restants avant la saturation estimée (`filling` seulement). */
  daysLeft: z.number().int().min(0).nullable(),
});
export type StorageForecast = z.infer<typeof storageForecastSchema>;

export const storageVolumeSchema = z.object({
  key: z.string(),
  /** Point de montage (Radarr/Sonarr) ou nom du pool (TrueNAS). */
  name: z.string(),
  source: z.enum(STORAGE_SOURCES),
  /** Dernière mesure. */
  used: z.number().min(0),
  total: z.number().min(0),
  usedPercent: z.number().min(0).max(100),
  measuredAt: z.iso.datetime(),
  forecast: storageForecastSchema,
  /**
   * Occupation moyenne (%) par jour des 30 derniers jours, du plus ancien au
   * plus récent ; `null` pour un jour sans mesure.
   */
  history: z.array(z.number().nullable()),
  /** Tendance (%) aux mêmes jours, `null` sans tendance ou hors des mesures. */
  trend: z.array(z.number().nullable()),
});
export type StorageVolume = z.infer<typeof storageVolumeSchema>;

/** `GET /api/monitoring/storage`. */
export const storageForecastResponseSchema = z.object({
  /** Début du premier jour de la courbe. */
  start: z.iso.datetime(),
  days: z.number().int(),
  /** Seuil de la notification (jours avant la saturation estimée). */
  alertDays: z.number().int(),
  /** Volumes mesurés, les plus proches de la saturation d'abord. */
  volumes: z.array(storageVolumeSchema),
});
export type StorageForecastResponse = z.infer<typeof storageForecastResponseSchema>;
