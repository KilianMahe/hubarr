// SPDX-License-Identifier: AGPL-3.0-or-later
// TrueNAS SCALE (lot 5) : système, processeur et mémoire en temps réel,
// pools ZFS (état, capacité, disques, scrub), alertes ; historique du
// processeur, de la mémoire et de la température échantillonné par le
// monitoring ; seuils de notification.

import { z } from 'zod';

const nullableNumber = z.number().nullable();

export const TRUENAS_TRANSPORTS = ['jsonrpc', 'legacy'] as const;
export type TrueNasTransportId = (typeof TRUENAS_TRANSPORTS)[number];

/** Niveaux des alertes TrueNAS, du moins au plus grave. */
export const TRUENAS_ALERT_LEVELS = [
  'INFO',
  'NOTICE',
  'WARNING',
  'ERROR',
  'CRITICAL',
  'ALERT',
  'EMERGENCY',
] as const;
export type TrueNasAlertLevel = (typeof TRUENAS_ALERT_LEVELS)[number];

/** Niveaux notifiés (`truenas_alert`). */
export const TRUENAS_CRITICAL_LEVELS: readonly TrueNasAlertLevel[] = [
  'CRITICAL',
  'ALERT',
  'EMERGENCY',
];

export const TRUENAS_CLEAR_ERRORS_STATES = ['off', 'unconfigured', 'ready'] as const;
export type TrueNasClearErrorsState = (typeof TRUENAS_CLEAR_ERRORS_STATES)[number];

export const trueNasDiskSchema = z.object({
  name: z.string(),
  status: z.string(),
  /** Erreurs de lecture, d'écriture et de somme de contrôle cumulées. */
  errors: z.number().int(),
});

export const trueNasPoolSchema = z.object({
  name: z.string(),
  /** `ONLINE`, `DEGRADED`, `FAULTED`, `OFFLINE`… */
  status: z.string(),
  healthy: z.boolean(),
  /**
   * Capacité utile, espace utilisé et libre du dataset racine (comme
   * l'interface de TrueNAS) ; à défaut, valeurs brutes du pool (parité comprise).
   */
  size: nullableNumber,
  allocated: nullableNumber,
  free: nullableNumber,
  /** Scrub ou resilver en cours. */
  scan: z
    .object({
      function: z.string(),
      percentage: nullableNumber,
    })
    .nullable(),
  /** Dernier scrub terminé : fin et durée. */
  lastScrub: z
    .object({ at: z.iso.datetime().nullable(), durationSeconds: nullableNumber })
    .nullable(),
  /** Topologie : vdevs de données (nombre, type, largeur), caches, logs, spares. */
  topology: z.object({
    dataVdevs: z.number().int(),
    /** `RAIDZ1`, `MIRROR`, `STRIPE`… ; `MIXED` si les vdevs diffèrent. */
    vdevType: z.string().nullable(),
    /** Disques par vdev de données (`null` si variable). */
    width: nullableNumber,
    caches: z.number().int(),
    logs: z.number().int(),
    spares: z.number().int(),
  }),
  disks: z.array(trueNasDiskSchema),
});
export type TrueNasPool = z.infer<typeof trueNasPoolSchema>;

export const trueNasAlertSchema = z.object({
  id: z.string(),
  level: z.enum(TRUENAS_ALERT_LEVELS),
  message: z.string(),
  at: z.iso.datetime().nullable(),
  /** TrueNAS permet de l'ignorer (`alert.dismiss`) ; `false` sans `uuid`. */
  dismissable: z.boolean(),
});
export type TrueNasAlert = z.infer<typeof trueNasAlertSchema>;

/** Seuils de la notification « processeur ou mémoire au-dessus du seuil ». */
export const trueNasSettingsSchema = z.object({
  cpuPercent: z.number().int().min(50).max(100),
  memoryPercent: z.number().int().min(50).max(100),
  /** Durée continue au-dessus du seuil avant la notification (min). */
  minutes: z.number().int().min(1).max(120),
  /** Interfaces réseau masquées de la page (et de l'historique réseau). */
  hiddenInterfaces: z.array(z.string().min(1).max(64)).max(64),
});
export type TrueNasSettings = z.infer<typeof trueNasSettingsSchema>;
export const DEFAULT_TRUENAS_SETTINGS: TrueNasSettings = {
  cpuPercent: 90,
  memoryPercent: 90,
  minutes: 10,
  hiddenInterfaces: [],
};
export const trueNasSettingsSaveSchema = trueNasSettingsSchema.partial();

/** Détail d'un disque (`disk.query`, `disk.temperatures`, topologie des pools). */
export const trueNasDiskDetailSchema = z.object({
  name: z.string(),
  model: z.string().nullable(),
  serial: z.string().nullable(),
  size: nullableNumber,
  /** `HDD`, `SSD`… */
  type: z.string().nullable(),
  /** Vitesse de rotation (tr/min), `null` pour un SSD. */
  rotationRate: nullableNumber,
  pool: z.string().nullable(),
  /** Température (°C), `null` si inconnue (disque en veille, sans SMART). */
  temperature: nullableNumber,
  /** État dans son pool, `null` hors pool. */
  status: z.string().nullable(),
  errors: z.number().int().nullable(),
});
export type TrueNasDiskDetail = z.infer<typeof trueNasDiskDetailSchema>;

/**
 * Interface réseau (pages TrueNAS et Hôte) : adresse IPv4, lien, débits
 * (octets/s) et dernière heure (un point toutes les 30 s).
 */
export const networkInterfaceSchema = z.object({
  name: z.string(),
  /** Masquée par un admin (réglage `hiddenInterfaces`). */
  hidden: z.boolean(),
  address: z.string().nullable(),
  linkUp: z.boolean().nullable(),
  inRate: nullableNumber,
  outRate: nullableNumber,
  history: z.array(z.object({ at: z.iso.datetime(), in: nullableNumber, out: nullableNumber })),
});
export type NetworkInterface = z.infer<typeof networkInterfaceSchema>;

/**
 * Débits de lecture et d'écriture cumulés de tous les disques du NAS
 * (octets/s, `disks` de `reporting.realtime`, pool de démarrage compris) et
 * dernière heure (un point toutes les 30 s).
 */
export const trueNasDiskIoSchema = z.object({
  readRate: nullableNumber,
  writeRate: nullableNumber,
  history: z.array(z.object({ at: z.iso.datetime(), read: nullableNumber, write: nullableNumber })),
});
export type TrueNasDiskIo = z.infer<typeof trueNasDiskIoSchema>;

/** `GET /api/truenas`. */
export const trueNasOverviewSchema = z.object({
  /** Transport retenu (`null` : injoignable). */
  transport: z.enum(TRUENAS_TRANSPORTS).nullable(),
  /** URL en clair : la clé d'API passe sans chiffrement (TrueNAS peut la révoquer). */
  insecure: z.boolean(),
  /** Motif d'échec de la connexion. */
  error: z.enum(['network', 'blocked', 'timeout', 'auth', 'method', 'protocol']).nullable(),
  system: z
    .object({
      hostname: z.string(),
      version: z.string(),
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
    /** Température du cœur le plus chaud (°C). */
    temperature: nullableNumber,
    /** Utilisation de chaque thread (%), dans l'ordre. */
    threads: z.array(z.number()),
    /** Température de chaque cœur (°C), dans l'ordre. */
    temperatures: z.array(z.number()),
  }),
  memory: z.object({
    total: nullableNumber,
    used: nullableNumber,
    /** Ventilation : mémoire libre, cache ZFS (ARC), services (le reste). */
    free: nullableNumber,
    zfsCache: nullableNumber,
    services: nullableNumber,
  }),
  /** Interfaces réseau : adresse IPv4, lien, débits (octets/s) et dernière heure. */
  interfaces: z.array(networkInterfaceSchema),
  /** Débits des disques (optionnel : absent des réponses antérieures). */
  diskIo: trueNasDiskIoSchema.optional(),
  pools: z.array(trueNasPoolSchema),
  disks: z.array(trueNasDiskDetailSchema),
  alerts: z.array(trueNasAlertSchema),
  settings: trueNasSettingsSchema,
  /**
   * Effacement des erreurs ZFS d'un disque (#456) : `off` sans la variable
   * d'environnement qui l'active (rien n'apparaît) ; `unconfigured` : un admin
   * peut renseigner l'API ; `ready` : adresse et token renseignés, un admin
   * peut effacer les erreurs.
   */
  clearErrors: z.enum(TRUENAS_CLEAR_ERRORS_STATES),
});
export type TrueNasOverview = z.infer<typeof trueNasOverviewSchema>;

export const TRUENAS_RANGES = ['24h', '7d'] as const;
export type TrueNasRange = (typeof TRUENAS_RANGES)[number];
export const TRUENAS_RANGE_SPECS: Record<TrueNasRange, { buckets: number; bucketMinutes: number }> =
  {
    '24h': { buckets: 96, bucketMinutes: 15 },
    '7d': { buckets: 84, bucketMinutes: 120 },
  };

/**
 * `GET /api/truenas/history?range=…` : moyennes par tranche (processeur en %,
 * °C). Mémoire en octets, ventilée entre cache ZFS (ARC) et services, avec
 * leur total ; pour les mesures antérieures à la ventilation, « services » et
 * le total reprennent la mémoire utilisée et le cache ZFS reste vide.
 */
export const trueNasHistorySchema = z.object({
  range: z.enum(TRUENAS_RANGES),
  start: z.iso.datetime(),
  bucketMinutes: z.number().int(),
  cpu: z.array(nullableNumber),
  memoryZfsCache: z.array(nullableNumber),
  memoryServices: z.array(nullableNumber),
  /** Mémoire utilisée au total : cache ZFS et services. */
  memoryUsed: z.array(nullableNumber),
  temperature: z.array(nullableNumber),
  /** Débits entrant et sortant cumulés des interfaces (octets/s). */
  netIn: z.array(nullableNumber),
  netOut: z.array(nullableNumber),
  /**
   * Lecture et écriture cumulées de tous les disques (octets/s) ; optionnel :
   * absent des réponses antérieures.
   */
  diskRead: z.array(nullableNumber).optional(),
  diskWrite: z.array(nullableNumber).optional(),
});
export type TrueNasHistory = z.infer<typeof trueNasHistorySchema>;
/** `POST /api/truenas/alerts/:id/dismiss` et `…/restore` (admins). */
export const trueNasAlertParamsSchema = z.object({ id: z.string().min(1).max(128) });
export const trueNasAlertActionSchema = z.object({ ok: z.literal(true) });

export const trueNasHistoryQuerySchema = z.object({
  range: z.enum(TRUENAS_RANGES).catch('24h'),
});

/**
 * API d'effacement des erreurs ZFS (`zpool clear`, #456) : petite API posée sur
 * le NAS par l'utilisateur, l'API de TrueNAS n'ayant pas d'équivalent. Vue par
 * un admin : adresse, token présent (jamais renvoyé).
 */
export const trueNasClearApiSchema = z.object({
  url: z.string(),
  hasToken: z.boolean(),
});
export type TrueNasClearApi = z.infer<typeof trueNasClearApiSchema>;

const clearApiUrl = z.union([
  z.literal(''),
  z.url({ protocol: /^https?$/, error: 'truenas.clear_api.url_invalid' }).max(2048),
]);

/**
 * `POST /api/truenas/clear-api` (admins). Champ absent : inchangé ; token vide :
 * inchangé (les navigateurs vident les champs secrets) ; `clearToken` l'efface.
 */
export const trueNasClearApiSaveSchema = z.object({
  url: z.string().trim().pipe(clearApiUrl).optional(),
  token: z.string().trim().max(1024).optional(),
  clearToken: z.boolean().optional(),
});
export type TrueNasClearApiSave = z.infer<typeof trueNasClearApiSaveSchema>;

/** `POST /api/truenas/clear-api/test` : valeurs du formulaire, vides → valeurs enregistrées. */
export const trueNasClearApiTestRequestSchema = z.object({
  url: z.string().trim().pipe(clearApiUrl).optional(),
  token: z.string().trim().max(1024).optional(),
});
export const TRUENAS_CLEAR_API_RESULTS = [
  'ok',
  'unconfigured',
  'network',
  'auth',
  'unknown',
] as const;
export const trueNasClearApiTestSchema = z.object({
  ok: z.boolean(),
  category: z.enum(TRUENAS_CLEAR_API_RESULTS),
});
export type TrueNasClearApiTest = z.infer<typeof trueNasClearApiTestSchema>;

/** `POST /api/truenas/disks/:name/clear` (admins) : nom du disque (`sda`, `nvme0n1`). */
export const trueNasDiskParamsSchema = z.object({
  name: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[A-Za-z0-9][A-Za-z0-9_.:-]*$/),
});
export const trueNasDiskClearSchema = z.object({ ok: z.literal(true) });
