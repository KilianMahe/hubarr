// SPDX-License-Identifier: AGPL-3.0-or-later
// Page « Carte graphique » (Vikunja #308, admins) : cartes graphiques d'un
// serveur Linux lues par l'API REST v1 de gpu-dashboard
// (https://github.com/KilianMahe/gpu-dashboard). Une mesure que la carte ou
// son pilote ne donne pas vaut `null`, jamais zéro. Historique 24 h / 7 j /
// 30 j relevé par Hubarr au passage du monitoring (gpu-dashboard n'en garde
// qu'une heure par défaut, en mémoire) ; seuil des notifications `gpu_alert`.

import { z } from 'zod';
import { HOST_RANGES } from './host';

const nullableNumber = z.number().nullable();

/**
 * Motif d'échec de la lecture : injoignable, délai dépassé, clé refusée,
 * réponse illisible, ou relevé figé (gpu-dashboard répond mais ne lit plus
 * les cartes).
 */
export const GPU_ERRORS = ['network', 'timeout', 'auth', 'protocol', 'stale'] as const;
export type GpuError = (typeof GPU_ERRORS)[number];

/** Seuil des notifications « Alerte de la carte graphique ». */
export const gpuSettingsSchema = z.object({
  /** Température (°C). */
  temperature: z.number().int().min(40).max(110),
  /** Durée continue au-dessus du seuil avant la notification (min). */
  minutes: z.number().int().min(1).max(120),
});
export type GpuSettings = z.infer<typeof gpuSettingsSchema>;
export const DEFAULT_GPU_SETTINGS: GpuSettings = { temperature: 85, minutes: 10 };
export const gpuSettingsSaveSchema = gpuSettingsSchema.partial();

export const gpuCardSchema = z.object({
  /** Adresse PCI, stable d'un redémarrage à l'autre. */
  id: z.string(),
  /** `nvidia`, `amd`, `intel`… */
  vendor: z.string(),
  name: z.string(),
  /** Version (NVIDIA) ou nom (`amdgpu`, `i915`, `xe`) du pilote. */
  driver: z.string().nullable(),
  /** Utilisation, encodage et décodage vidéo (%). */
  utilization: nullableNumber,
  encoder: nullableNumber,
  decoder: nullableNumber,
  /** Moteur vidéo d'une carte Intel (%), encodage et décodage ensemble. */
  video: nullableNumber,
  /** Mémoire vidéo (octets). */
  memoryUsed: nullableNumber,
  memoryTotal: nullableNumber,
  /** °C. */
  temperature: nullableNumber,
  /** Consommation et sa limite (W). */
  power: nullableNumber,
  powerLimit: nullableNumber,
  /** Ventilateur (% et tr/min). */
  fanPercent: nullableNumber,
  fanRpm: nullableNumber,
  /** Fréquences du processeur graphique et de la mémoire (MHz). */
  clockCore: nullableNumber,
  clockMemory: nullableNumber,
});
export type GpuCard = z.infer<typeof gpuCardSchema>;

/** `GET /api/gpu`. */
export const gpuOverviewSchema = z.object({
  /** Motif d'échec ; aucune carte dans ce cas. */
  error: z.enum(GPU_ERRORS).nullable(),
  gpus: z.array(gpuCardSchema),
  settings: gpuSettingsSchema,
});
export type GpuOverview = z.infer<typeof gpuOverviewSchema>;

/** Périodes de l'historique (celles de la page Hôte). */
export const GPU_RANGES = HOST_RANGES;
export type GpuRange = (typeof GPU_RANGES)[number];

/** `GET /api/gpu/history?gpu=…&range=…` : moyennes par tranche d'une carte. */
export const gpuHistorySchema = z.object({
  range: z.enum(GPU_RANGES),
  start: z.iso.datetime(),
  bucketMinutes: z.number().int(),
  utilization: z.array(nullableNumber),
  encoder: z.array(nullableNumber),
  decoder: z.array(nullableNumber),
  video: z.array(nullableNumber),
  /** Octets. */
  memoryUsed: z.array(nullableNumber),
  /** °C. */
  temperature: z.array(nullableNumber),
  /** W. */
  power: z.array(nullableNumber),
});
export type GpuHistory = z.infer<typeof gpuHistorySchema>;
export const gpuHistoryQuerySchema = z.object({
  gpu: z.string().min(1).max(64),
  range: z.enum(GPU_RANGES).catch('24h'),
});
