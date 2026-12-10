// SPDX-License-Identifier: AGPL-3.0-or-later
// Page « Glances » (ticket #398, admins) : ressources d'une machine lues par
// l'API REST v5 de Glances (processeur, charge, mémoire et swap, volumes,
// disques, réseau, températures, GPU) et ses conteneurs (Glances garde le
// socket Docker de son côté). Historique 24 h / 7 j / 30 j relevé par Hubarr
// au passage du monitoring (Glances n'en garde que quelques heures).

import { z } from 'zod';
import { HOST_RANGES, hostFilesystemSchema, hostSensorSchema } from './host';
import { networkInterfaceSchema } from './truenas';

const nullableNumber = z.number().nullable();

/** Version de l'API ciblée (`/api/5`, Glances 5.0 et suivants). */
export const GLANCES_API_VERSION = 5;

/**
 * Motif d'échec de la lecture : injoignable, délai dépassé, identifiants
 * refusés, API v5 absente (Glances 4 ou antérieur), réponse illisible.
 */
export const GLANCES_ERRORS = ['network', 'timeout', 'auth', 'version', 'protocol'] as const;
export type GlancesError = (typeof GLANCES_ERRORS)[number];

/** Réglages de la page (admins). */
export const glancesSettingsSchema = z.object({
  /**
   * Nom affiché de la machine : Glances lancé dans un conteneur ne connaît
   * que l'identifiant de ce conteneur. Vide : nom donné par Glances.
   */
  name: z.string().trim().max(64),
  /** Interfaces réseau masquées de la page (et de l'historique réseau). */
  hiddenInterfaces: z.array(z.string().min(1).max(64)).max(64),
});
export type GlancesSettings = z.infer<typeof glancesSettingsSchema>;
export const DEFAULT_GLANCES_SETTINGS: GlancesSettings = { name: '', hiddenInterfaces: [] };
export const glancesSettingsSaveSchema = glancesSettingsSchema.partial();

/** Disque (`diskio`) : débits de lecture et d'écriture (octets/s). */
export const glancesDiskSchema = z.object({
  name: z.string(),
  readRate: nullableNumber,
  writeRate: nullableNumber,
});
export type GlancesDisk = z.infer<typeof glancesDiskSchema>;

/** Carte graphique (`gpu`) : charge et mémoire (%), température (°C). */
export const glancesGpuSchema = z.object({
  id: z.string(),
  name: z.string(),
  processor: nullableNumber,
  memory: nullableNumber,
  temperature: nullableNumber,
});
export type GlancesGpu = z.infer<typeof glancesGpuSchema>;

/** Conteneur (`containers`) ; débits en octets/s. */
export const glancesContainerSchema = z.object({
  /** Identifiant court (12 caractères). */
  id: z.string(),
  name: z.string(),
  image: z.string().nullable(),
  /** `running`, `healthy`, `unhealthy`, `exited`, `paused`… */
  status: z.string(),
  /** Moteur (`docker`, `podman`). */
  engine: z.string().nullable(),
  /** Processeur (%, 100 = un cœur). */
  cpu: nullableNumber,
  /** Mémoire sans le cache de fichiers, et sa limite (octets). */
  memory: nullableNumber,
  memoryLimit: nullableNumber,
  networkIn: nullableNumber,
  networkOut: nullableNumber,
  diskRead: nullableNumber,
  diskWrite: nullableNumber,
  startedAt: z.iso.datetime().nullable(),
});
export type GlancesContainer = z.infer<typeof glancesContainerSchema>;

/** `GET /api/glances`. */
export const glancesOverviewSchema = z.object({
  /** Motif d'échec ; les mesures restent vides. */
  error: z.enum(GLANCES_ERRORS).nullable(),
  /** Version de Glances. */
  version: z.string().nullable(),
  system: z
    .object({
      /** Nom affiché : réglage `name`, sinon le nom d'hôte vu par Glances. */
      name: z.string(),
      /** Système (`Alpine Linux 3.24 64bit`…). */
      os: z.string().nullable(),
      /** Version du noyau. */
      kernel: z.string().nullable(),
      uptimeSeconds: nullableNumber,
      /** Modèle du processeur. */
      model: z.string().nullable(),
      /** Threads (cœurs logiques). */
      cores: nullableNumber,
      physicalCores: nullableNumber,
    })
    .nullable(),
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
  /** Mêmes champs que la page Hôte : programmes, cache rendu à la demande, libre, swap. */
  memory: z.object({
    total: nullableNumber,
    used: nullableNumber,
    cache: nullableNumber,
    free: nullableNumber,
    swapTotal: nullableNumber,
    swapUsed: nullableNumber,
  }),
  sensors: z.array(hostSensorSchema),
  filesystems: z.array(hostFilesystemSchema),
  disks: z.array(glancesDiskSchema),
  interfaces: z.array(networkInterfaceSchema),
  gpus: z.array(glancesGpuSchema),
  containers: z.array(glancesContainerSchema),
  settings: glancesSettingsSchema,
});
export type GlancesOverview = z.infer<typeof glancesOverviewSchema>;

/** Périodes de l'historique (celles de la page Hôte). */
export const GLANCES_RANGES = HOST_RANGES;
export type GlancesRange = (typeof GLANCES_RANGES)[number];

/** `GET /api/glances/history?range=…` : moyennes par tranche. */
export const glancesHistorySchema = z.object({
  range: z.enum(GLANCES_RANGES),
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
  /** Processeur (%, 100 = un cœur) et mémoire (octets) cumulés des conteneurs. */
  containersCpu: z.array(nullableNumber),
  containersMemory: z.array(nullableNumber),
});
export type GlancesHistory = z.infer<typeof glancesHistorySchema>;
export const glancesHistoryQuerySchema = z.object({
  range: z.enum(GLANCES_RANGES).catch('24h'),
});

/** Colonnes de tri de la liste des processus (tri fait par Hubarr, sur toute la liste). */
export const GLANCES_PROCESS_SORTS = ['cpu', 'memory', 'disk', 'threads', 'name', 'pid'] as const;
export type GlancesProcessSort = (typeof GLANCES_PROCESS_SORTS)[number];
/** Processus renvoyés au plus (les plus gourmands selon le tri). */
export const GLANCES_PROCESS_LIMIT = 100;

export const glancesProcessSchema = z.object({
  pid: z.number().int(),
  name: z.string(),
  /** Ligne de commande (tronquée), `null` pour un thread noyau. */
  command: z.string().nullable(),
  user: z.string().nullable(),
  /** État psutil sur une lettre : `R` actif, `S` en veille, `D` E/S, `Z` zombie, `T` arrêté, `I` inactif. */
  status: z.string(),
  /** Processeur (%, 100 = un cœur). */
  cpu: nullableNumber,
  /** Mémoire résidente (octets) et sa part de la mémoire totale (%). */
  memory: nullableNumber,
  memoryPercent: nullableNumber,
  threads: nullableNumber,
  /** Débits disque (octets/s), `null` si Glances ne peut pas les lire. */
  diskRead: nullableNumber,
  diskWrite: nullableNumber,
});
export type GlancesProcess = z.infer<typeof glancesProcessSchema>;

/** `GET /api/glances/processes?sort=…&dir=…&q=…`. */
export const glancesProcessesQuerySchema = z.object({
  sort: z.enum(GLANCES_PROCESS_SORTS).catch('cpu'),
  dir: z.enum(['asc', 'desc']).catch('desc'),
  q: z.string().trim().max(100).catch(''),
});
export type GlancesProcessesQuery = z.infer<typeof glancesProcessesQuerySchema>;

export const glancesProcessesSchema = z.object({
  error: z.enum(GLANCES_ERRORS).nullable(),
  /** Compteurs de Glances (`processcount`), `null` s'il ne les donne pas. */
  summary: z
    .object({
      total: nullableNumber,
      running: nullableNumber,
      sleeping: nullableNumber,
      threads: nullableNumber,
    })
    .nullable(),
  /** Processus qui répondent à la recherche (avant la limite). */
  matched: z.number().int(),
  processes: z.array(glancesProcessSchema),
});
export type GlancesProcesses = z.infer<typeof glancesProcessesSchema>;

/** Niveaux d'alerte de Glances, du plus faible au plus fort. */
export const GLANCES_ALERT_LEVELS = ['ok', 'careful', 'warning', 'critical'] as const;
export type GlancesAlertLevel = (typeof GLANCES_ALERT_LEVELS)[number];

/** Changement de niveau d'une mesure (`/api/5/alert`). */
export const glancesAlertSchema = z.object({
  at: z.iso.datetime(),
  /** Plugin (`cpu`, `load`, `mem`, `sensors`, `fs`…) et champ (`total`, `min5`…). */
  plugin: z.string(),
  field: z.string(),
  /** Élément concerné (capteur, volume, interface), `null` pour une mesure globale. */
  key: z.string().nullable(),
  level: z.enum(GLANCES_ALERT_LEVELS),
  previousLevel: z.enum(GLANCES_ALERT_LEVELS).nullable(),
  value: nullableNumber,
  /** Processus les plus gourmands au moment de l'alerte. */
  top: z.array(z.string()),
});
export type GlancesAlert = z.infer<typeof glancesAlertSchema>;

/** `GET /api/glances/alerts`. */
export const glancesAlertsSchema = z.object({
  error: z.enum(GLANCES_ERRORS).nullable(),
  /** Mesures encore au-dessus de leur seuil : dernier changement de chacune, s'il n'est pas `ok`. */
  active: z.array(glancesAlertSchema),
  /** Historique gardé par Glances (200 au plus), du plus récent au plus ancien. */
  events: z.array(glancesAlertSchema),
});
export type GlancesAlerts = z.infer<typeof glancesAlertsSchema>;
