// SPDX-License-Identifier: AGPL-3.0-or-later
// Page « Hôte » (ticket #397, admins) : ressources de la machine qui héberge
// Hubarr, lues sans configuration depuis le conteneur (`/proc`, `/sys`,
// cgroup v2, `statfs`) : processeur, charge, mémoire et swap, températures,
// volumes montés, réseau, et Hubarr lui-même. Historique 24 h / 7 j / 30 j
// relevé par le monitoring ; seuils des notifications `host_alert`.

import { z } from 'zod';
import { networkInterfaceSchema } from './truenas';

const nullableNumber = z.number().nullable();

/** Seuils des notifications « Alerte de l'hôte ». */
export const hostSettingsSchema = z.object({
  cpuPercent: z.number().int().min(50).max(100),
  memoryPercent: z.number().int().min(50).max(100),
  /** Durée continue au-dessus du seuil avant la notification (min). */
  minutes: z.number().int().min(1).max(120),
  /** Volume plein à partir de ce pourcentage. */
  diskPercent: z.number().int().min(50).max(99),
  /** Température du processeur (°C). */
  temperature: z.number().int().min(40).max(110),
  /** Interfaces réseau masquées de la page (et de l'historique réseau). */
  hiddenInterfaces: z.array(z.string().min(1).max(64)).max(64),
});
export type HostSettings = z.infer<typeof hostSettingsSchema>;
export const DEFAULT_HOST_SETTINGS: HostSettings = {
  cpuPercent: 90,
  memoryPercent: 90,
  minutes: 10,
  diskPercent: 90,
  temperature: 85,
  hiddenInterfaces: [],
};
export const hostSettingsSaveSchema = hostSettingsSchema.partial();

export const hostSensorSchema = z.object({
  /** Puce et capteur (`coretemp · Package id 0`, `nvme · Composite`…). */
  label: z.string(),
  /** °C. */
  value: z.number(),
  /** Seuils annoncés par le capteur (°C), `null` s'ils manquent ou sont aberrants. */
  high: nullableNumber,
  critical: nullableNumber,
});
export type HostSensor = z.infer<typeof hostSensorSchema>;

export const hostFilesystemSchema = z.object({
  /** Point de montage dans le conteneur (`/data`, `/media`…). */
  mount: z.string(),
  /** Type du système de fichiers (`ext4`, `zfs`, `overlay`…). */
  type: z.string(),
  /** Octets. */
  total: z.number(),
  used: z.number(),
  free: z.number(),
});
export type HostFilesystem = z.infer<typeof hostFilesystemSchema>;

/** `GET /api/hote`. */
export const hostOverviewSchema = z.object({
  system: z.object({
    hostname: z.string().nullable(),
    /** Version du noyau. */
    kernel: z.string().nullable(),
    uptimeSeconds: nullableNumber,
    /** Modèle du processeur. */
    model: z.string().nullable(),
    /** Threads (cœurs logiques). */
    cores: nullableNumber,
    physicalCores: nullableNumber,
  }),
  cpu: z.object({
    /** Utilisation moyenne (%). */
    usage: nullableNumber,
    /** Température du processeur (°C). */
    temperature: nullableNumber,
    /** Utilisation de chaque thread (%), dans l'ordre. */
    threads: z.array(z.number()),
    /** Température de chaque cœur (°C), dans l'ordre, si exposée. */
    temperatures: z.array(z.number()),
    /** Charge moyenne sur 1, 5 et 15 min. */
    load: z.object({ one: z.number(), five: z.number(), fifteen: z.number() }).nullable(),
  }),
  memory: z.object({
    total: nullableNumber,
    /** Mémoire occupée par les programmes (ni cache ni tampons). */
    used: nullableNumber,
    /** Cache et tampons, rendus à la demande. */
    cache: nullableNumber,
    free: nullableNumber,
    swapTotal: nullableNumber,
    swapUsed: nullableNumber,
  }),
  sensors: z.array(hostSensorSchema),
  filesystems: z.array(hostFilesystemSchema),
  /**
   * Réseau vu par Hubarr : celui de l'hôte (`network_mode: host`) ou celui du
   * conteneur seulement (réseau bridge).
   */
  network: z.enum(['host', 'container']),
  interfaces: z.array(networkInterfaceSchema),
  hubarr: z.object({
    /** Processeur du conteneur (%, d'un cœur), d'après le cgroup. */
    cpu: nullableNumber,
    /** Mémoire du conteneur et sa limite (octets), d'après le cgroup. */
    memory: nullableNumber,
    memoryLimit: nullableNumber,
    /** Mémoire résidente et tas JavaScript du processus (octets). */
    rss: z.number(),
    heapUsed: z.number(),
    /** Délai moyen et 99e centile de la boucle d'événements (ms). */
    eventLoopMs: nullableNumber,
    eventLoopP99Ms: nullableNumber,
    /** Taille de la base SQLite (octets). */
    databaseBytes: nullableNumber,
    uptimeSeconds: z.number(),
  }),
  settings: hostSettingsSchema,
});
export type HostOverview = z.infer<typeof hostOverviewSchema>;

export const HOST_RANGES = ['24h', '7d', '30d'] as const;
export type HostRange = (typeof HOST_RANGES)[number];
export const HOST_RANGE_SPECS: Record<HostRange, { buckets: number; bucketMinutes: number }> = {
  '24h': { buckets: 96, bucketMinutes: 15 },
  '7d': { buckets: 84, bucketMinutes: 120 },
  '30d': { buckets: 90, bucketMinutes: 480 },
};

/** `GET /api/hote/history?range=…` : moyennes par tranche. */
export const hostHistorySchema = z.object({
  range: z.enum(HOST_RANGES),
  start: z.iso.datetime(),
  bucketMinutes: z.number().int(),
  /** Processeur (%). */
  cpu: z.array(nullableNumber),
  /** Charge sur 1 min. */
  load: z.array(nullableNumber),
  /** Mémoire occupée par les programmes et swap utilisé (octets). */
  memoryUsed: z.array(nullableNumber),
  swapUsed: z.array(nullableNumber),
  /** Température du processeur (°C). */
  temperature: z.array(nullableNumber),
  /** Débits entrant et sortant cumulés des interfaces affichées (octets/s). */
  netIn: z.array(nullableNumber),
  netOut: z.array(nullableNumber),
  /** Processeur (%) et mémoire (octets) du conteneur de Hubarr. */
  hubarrCpu: z.array(nullableNumber),
  hubarrMemory: z.array(nullableNumber),
});
export type HostHistory = z.infer<typeof hostHistorySchema>;
export const hostHistoryQuerySchema = z.object({
  range: z.enum(HOST_RANGES).catch('24h'),
});
