// SPDX-License-Identifier: AGPL-3.0-or-later
// Notifications (Paramètres › Notifications), réglage global réservé aux
// admins : adresse publique de Hubarr (lien des notifications) et **canaux**
// (lot 14) — ntfy, Discord, Pushover, webhook signé —, chacun avec ses types
// d'événements et leur priorité. Les secrets (jetons, mots de passe, URL de
// webhook Discord, secret de signature) ne sont jamais renvoyés au navigateur,
// sauf le secret de signature d'un webhook, montré une fois à sa création.

import { z } from 'zod';
import { importSourceListSchema, importSourceSchema } from './media-imports';
import { weeklyDigestScheduleSchema } from './weekly-digest';

/** Types d'événements notifiables. */
export const NOTIFICATION_EVENTS = [
  'service_down',
  'service_up',
  'update_available',
  'hubarr_update',
  'download_stalled',
  'auto_action',
  'truenas_alert',
  'host_alert',
  'gpu_alert',
  'seerr_request',
  'bookorbit_request',
  'bookorbit_request_available',
  'download_completed',
  'media_imported',
  'playback_alert',
  'storage_full',
  'weekly_digest',
  'oidc_pending',
  'audible_release',
  'audiobook_imported',
  'audiobook_import_failed',
  'audiobook_download_started',
  'audiobook_not_found',
  'github_release',
] as const;
export type NotificationEvent = (typeof NOTIFICATION_EVENTS)[number];
export const notificationEventSchema = z.enum(NOTIFICATION_EVENTS);

/**
 * Priorités : 1 (min) à 5 (urgente), 3 par défaut. Échelle de ntfy, convertie
 * pour Pushover (-2 à 1) et transmise telle quelle aux webhooks.
 */
export const NOTIFICATION_PRIORITIES = [1, 2, 3, 4, 5] as const;
export type NotificationPriority = (typeof NOTIFICATION_PRIORITIES)[number];
export const notificationPrioritySchema = z.literal(NOTIFICATION_PRIORITIES);

/** Gravité d'un événement : couleur de l'embed Discord, champ des webhooks. */
export const NOTIFICATION_SEVERITIES = ['error', 'warning', 'success', 'info'] as const;
export type NotificationSeverity = (typeof NOTIFICATION_SEVERITIES)[number];

export interface NotificationEventSpec {
  /** Priorité proposée par défaut. */
  priority: NotificationPriority;
  /** Actif par défaut (les événements fréquents sont à activer). */
  enabled: boolean;
  severity: NotificationSeverity;
  /** Tags ntfy (émojis affichés par les applications ntfy). */
  tags: readonly string[];
  /**
   * Délai de répétition : un même événement (même clé de déduplication) n'est
   * renvoyé sur un canal qu'après ce délai.
   */
  repeatMinutes: number;
}

const DAY = 24 * 60;

/** Catalogue des événements : valeurs par défaut et anti-répétition. */
export const NOTIFICATION_EVENT_SPECS: Record<NotificationEvent, NotificationEventSpec> = {
  service_down: {
    priority: 4,
    enabled: true,
    severity: 'error',
    tags: ['rotating_light'],
    repeatMinutes: 6 * 60,
  },
  service_up: {
    priority: 3,
    enabled: true,
    severity: 'success',
    tags: ['white_check_mark'],
    repeatMinutes: 5,
  },
  update_available: {
    priority: 2,
    enabled: true,
    severity: 'info',
    tags: ['arrow_up'],
    repeatMinutes: 30 * DAY,
  },
  hubarr_update: {
    priority: 3,
    enabled: true,
    severity: 'info',
    tags: ['sparkles'],
    repeatMinutes: 30 * DAY,
  },
  download_stalled: {
    priority: 3,
    enabled: true,
    severity: 'warning',
    tags: ['hourglass'],
    repeatMinutes: 12 * 60,
  },
  auto_action: {
    priority: 3,
    enabled: true,
    severity: 'info',
    tags: ['robot'],
    repeatMinutes: 5,
  },
  truenas_alert: {
    priority: 4,
    enabled: true,
    severity: 'error',
    tags: ['warning'],
    repeatMinutes: 6 * 60,
  },
  // Page Hôte (ticket #397) : processeur, mémoire ou température au-dessus du
  // seuil pendant N minutes, volume presque plein.
  host_alert: {
    priority: 4,
    enabled: true,
    severity: 'warning',
    tags: ['warning'],
    repeatMinutes: 6 * 60,
  },
  // Page Carte graphique (Vikunja #308) : température au-dessus du seuil pendant N minutes.
  gpu_alert: {
    priority: 4,
    enabled: true,
    severity: 'warning',
    tags: ['warning'],
    repeatMinutes: 6 * 60,
  },
  seerr_request: {
    priority: 3,
    enabled: false,
    severity: 'info',
    tags: ['inbox_tray'],
    repeatMinutes: 30 * DAY,
  },
  bookorbit_request: {
    priority: 3,
    enabled: false,
    severity: 'info',
    tags: ['inbox_tray'],
    repeatMinutes: 30 * DAY,
  },
  bookorbit_request_available: {
    priority: 2,
    enabled: false,
    severity: 'success',
    tags: ['books'],
    repeatMinutes: 30 * DAY,
  },
  download_completed: {
    priority: 2,
    enabled: false,
    severity: 'success',
    tags: ['tada'],
    repeatMinutes: 30 * DAY,
  },
  // Imports des *arr (#458) : par instance cochée, et par élément suivi.
  media_imported: {
    priority: 2,
    enabled: false,
    severity: 'success',
    tags: ['clapper'],
    repeatMinutes: 30 * DAY,
  },
  playback_alert: {
    priority: 3,
    enabled: true,
    severity: 'warning',
    tags: ['tv'],
    repeatMinutes: 60,
  },
  // Prévision du stockage (lot 38) : une fois par semaine et par volume au plus.
  storage_full: {
    priority: 4,
    enabled: true,
    severity: 'warning',
    tags: ['floppy_disk'],
    repeatMinutes: 7 * DAY,
  },
  // Résumé de la semaine (lot 39) : à cocher, une fois par semaine au plus.
  weekly_digest: {
    priority: 2,
    enabled: false,
    severity: 'info',
    tags: ['newspaper'],
    repeatMinutes: 6 * DAY,
  },
  // Authentification unique (lot 40) : compte en attente de validation, une fois par compte.
  oidc_pending: {
    priority: 3,
    enabled: true,
    severity: 'info',
    tags: ['bust_in_silhouette'],
    repeatMinutes: 30 * DAY,
  },
  // Audible (#459) : tome annoncé, sorti ou date modifiée d'une série ou d'un
  // livre suivi ; web push au compte qui suit, canaux pour les suivis des admins.
  audible_release: {
    priority: 3,
    enabled: true,
    severity: 'info',
    tags: ['headphones'],
    repeatMinutes: 30 * DAY,
  },
  // Livres audio (#541) : import dans BookOrbit fini ou en échec, une fois par
  // téléchargement (et par motif d'échec).
  audiobook_imported: {
    priority: 2,
    enabled: true,
    severity: 'success',
    tags: ['books'],
    repeatMinutes: 30 * DAY,
  },
  audiobook_import_failed: {
    priority: 3,
    enabled: true,
    severity: 'warning',
    tags: ['warning'],
    repeatMinutes: 30 * DAY,
  },
  // Recherche automatique (#512) : version envoyée au client, ou aucune version
  // acceptable au premier essai d'un tome (une fois par tome).
  audiobook_download_started: {
    priority: 2,
    enabled: true,
    severity: 'info',
    tags: ['arrow_down'],
    repeatMinutes: 30 * DAY,
  },
  audiobook_not_found: {
    priority: 3,
    enabled: true,
    severity: 'warning',
    tags: ['mag'],
    repeatMinutes: 30 * DAY,
  },
  // Veille des releases GitHub (Vikunja #287) : une fois par release d'un dépôt suivi.
  github_release: {
    priority: 3,
    enabled: true,
    severity: 'info',
    tags: ['package'],
    repeatMinutes: 30 * DAY,
  },
};

/** Types de canaux. */
export const NOTIFICATION_CHANNEL_TYPES = ['ntfy', 'discord', 'pushover', 'webhook'] as const;
export type NotificationChannelType = (typeof NOTIFICATION_CHANNEL_TYPES)[number];
export const notificationChannelTypeSchema = z.enum(NOTIFICATION_CHANNEL_TYPES);

/** Canaux au plus. */
export const NOTIFICATION_CHANNEL_LIMIT = 20;

/** Types de canaux qui transmettent une priorité (Discord n'en a pas). */
export const PRIORITIZED_CHANNEL_TYPES: readonly NotificationChannelType[] = [
  'ntfy',
  'pushover',
  'webhook',
];

export const NTFY_AUTH_MODES = ['none', 'token', 'basic'] as const;
export type NtfyAuthMode = (typeof NTFY_AUTH_MODES)[number];

/** Topic ntfy : lettres, chiffres, `-` et `_`, 64 caractères au plus. */
export const NTFY_TOPIC_PATTERN = /^[-_A-Za-z0-9]{1,64}$/;

/** Clé utilisateur ou jeton d'application Pushover : 30 lettres et chiffres. */
export const PUSHOVER_KEY_PATTERN = /^[A-Za-z0-9]{30}$/;

const httpUrl = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => value === '' || /^https?:\/\/[^\s/]+/i.test(value), {
    error: 'admin.notifications.url_invalid',
  });

export const notificationEventConfigSchema = z.object({
  enabled: z.boolean(),
  priority: notificationPrioritySchema,
});
export type NotificationEventConfig = z.infer<typeof notificationEventConfigSchema>;

export const notificationEventConfigsSchema = z.object(
  Object.fromEntries(
    NOTIFICATION_EVENTS.map((id) => [id, notificationEventConfigSchema]),
  ) as Record<NotificationEvent, typeof notificationEventConfigSchema>,
);
export type NotificationEventConfigs = z.infer<typeof notificationEventConfigsSchema>;

// Configuration d'un canal vue par le navigateur (sans secret).

export const ntfyChannelConfigSchema = z.object({
  type: z.literal('ntfy'),
  serverUrl: z.string(),
  topic: z.string(),
  auth: z.enum(NTFY_AUTH_MODES),
  user: z.string(),
  hasToken: z.boolean(),
  hasPassword: z.boolean(),
});
export const discordChannelConfigSchema = z.object({
  type: z.literal('discord'),
  /** L'URL du webhook Discord contient son jeton : elle reste côté serveur. */
  hasWebhookUrl: z.boolean(),
});
export const pushoverChannelConfigSchema = z.object({
  type: z.literal('pushover'),
  hasAppToken: z.boolean(),
  hasUserKey: z.boolean(),
  /** Appareils visés (noms séparés par des virgules), vide : tous. */
  device: z.string(),
});
export const webhookChannelConfigSchema = z.object({
  type: z.literal('webhook'),
  url: z.string(),
  hasSecret: z.boolean(),
});
export const notificationChannelConfigSchema = z.discriminatedUnion('type', [
  ntfyChannelConfigSchema,
  discordChannelConfigSchema,
  pushoverChannelConfigSchema,
  webhookChannelConfigSchema,
]);
export type NotificationChannelConfig = z.infer<typeof notificationChannelConfigSchema>;

export const notificationChannelSchema = z.object({
  id: z.number().int().positive(),
  type: notificationChannelTypeSchema,
  name: z.string(),
  enabled: z.boolean(),
  /** Configuration complète (identifiants requis compris). */
  ready: z.boolean(),
  config: notificationChannelConfigSchema,
  events: notificationEventConfigsSchema,
  /** Sources (instances) dont les imports sont envoyés (`media_imported`, #458). */
  importSources: z.array(z.string()),
});
export type NotificationChannel = z.infer<typeof notificationChannelSchema>;

// Enregistrement d'un canal : secrets vides ou absents conservés, `clear` les efface.

const secret = (max: number) => z.string().trim().max(max).optional();

export const ntfyChannelSaveSchema = z.object({
  type: z.literal('ntfy'),
  serverUrl: httpUrl.optional(),
  topic: z
    .string()
    .trim()
    .refine((value) => value === '' || NTFY_TOPIC_PATTERN.test(value), {
      error: 'admin.notifications.topic_invalid',
    })
    .optional(),
  auth: z.enum(NTFY_AUTH_MODES).optional(),
  token: secret(512),
  user: z.string().trim().max(256).optional(),
  password: z.string().max(512).optional(),
  clear: z.array(z.enum(['token', 'password'])).optional(),
});
export const discordChannelSaveSchema = z.object({
  type: z.literal('discord'),
  webhookUrl: httpUrl.optional(),
});
const pushoverKey = z
  .string()
  .trim()
  .refine((value) => value === '' || PUSHOVER_KEY_PATTERN.test(value), {
    error: 'admin.notifications.pushover.key_invalid',
  })
  .optional();
export const pushoverChannelSaveSchema = z.object({
  type: z.literal('pushover'),
  appToken: pushoverKey,
  userKey: pushoverKey,
  device: z.string().trim().max(256).optional(),
});
export const webhookChannelSaveSchema = z.object({
  type: z.literal('webhook'),
  url: httpUrl.optional(),
});
export const notificationChannelConfigSaveSchema = z.discriminatedUnion('type', [
  ntfyChannelSaveSchema,
  discordChannelSaveSchema,
  pushoverChannelSaveSchema,
  webhookChannelSaveSchema,
]);
export type NotificationChannelConfigSave = z.infer<typeof notificationChannelConfigSaveSchema>;

const channelName = z.string().trim().min(1).max(64);
const eventsPatch = z
  .partialRecord(notificationEventSchema, notificationEventConfigSchema.partial())
  .optional();

/** Modification partielle ; le type d'un canal ne change pas. */
export const notificationChannelUpdateSchema = z.object({
  name: channelName.optional(),
  enabled: z.boolean().optional(),
  config: notificationChannelConfigSaveSchema.optional(),
  events: eventsPatch,
  importSources: importSourceListSchema.optional(),
});
export type NotificationChannelUpdate = z.infer<typeof notificationChannelUpdateSchema>;

export const notificationChannelCreateSchema = z.object({
  name: channelName,
  enabled: z.boolean().optional(),
  config: notificationChannelConfigSaveSchema,
  events: eventsPatch,
  importSources: importSourceListSchema.optional(),
});
export type NotificationChannelCreate = z.infer<typeof notificationChannelCreateSchema>;

/** Réglages communs à tous les canaux. */
export const notificationGeneralSaveSchema = z.object({
  /** Adresse publique de Hubarr (préfixe compris), pour le lien des notifications. */
  publicUrl: httpUrl,
  /** Jour et heure du résumé de la semaine (lot 39) ; absent : inchangés. */
  digest: weeklyDigestScheduleSchema.optional(),
});
export type NotificationGeneralSave = z.infer<typeof notificationGeneralSaveSchema>;

/** Motifs d'échec d'un envoi (traduits côté client : `admin.notifications.error.<code>`). */
export const NOTIFICATION_ERROR_CODES = [
  'not_configured',
  'blocked',
  'network',
  'timeout',
  'unauthorized',
  'rate_limited',
  'http',
  // Abonnement web push expiré ou révoqué (404, 410) : supprimé.
  'expired',
  // Abonnement web push illisible (clé hors courbe, adresse invalide) : supprimé (#247).
  'invalid',
] as const;
export type NotificationErrorCode = (typeof NOTIFICATION_ERROR_CODES)[number];

export const notificationLogEntrySchema = z.object({
  id: z.number().int(),
  at: z.iso.datetime(),
  /** Type d'événement, ou `test` (bouton « Envoyer un test »). */
  event: z.union([notificationEventSchema, z.literal('test')]),
  /** Canal de l'envoi (nom au moment de l'envoi, gardé si le canal est supprimé). */
  channel: z
    .object({
      name: z.string(),
      type: z.union([notificationChannelTypeSchema, z.literal('webpush')]),
    })
    .nullable(),
  title: z.string(),
  status: z.enum(['sent', 'failed']),
  error: z.enum(NOTIFICATION_ERROR_CODES).nullable(),
  /** Statut HTTP renvoyé par le canal en cas de refus. */
  httpStatus: z.number().int().nullable(),
});
export type NotificationLogEntry = z.infer<typeof notificationLogEntrySchema>;

export const notificationsResponseSchema = z.object({
  publicUrl: z.string(),
  /** Résumé de la semaine : jour, heure et prochain envoi (fuseau du serveur). */
  digest: weeklyDigestScheduleSchema.extend({ nextAt: z.iso.datetime() }),
  channels: z.array(notificationChannelSchema),
  /** Sources d'import proposées aux canaux (instances actives des *arr, #458). */
  importSources: z.array(importSourceSchema),
  /** Derniers envois, du plus récent au plus ancien (30 jours de rétention). */
  log: z.array(notificationLogEntrySchema),
});
export type NotificationsResponse = z.infer<typeof notificationsResponseSchema>;

/** Création ou modification d'un canal. */
export const notificationChannelResponseSchema = notificationsResponseSchema.extend({
  channelId: z.number().int().positive(),
  /**
   * Secret de signature d'un webhook, renvoyé **une seule fois** : à la création
   * du canal et quand il est régénéré ; `null` sinon.
   */
  secret: z.string().nullable(),
});
export type NotificationChannelResponse = z.infer<typeof notificationChannelResponseSchema>;

export const notificationTestResponseSchema = z.object({
  ok: z.boolean(),
  error: z.enum(NOTIFICATION_ERROR_CODES).nullable(),
  httpStatus: z.number().int().nullable(),
});
export type NotificationTestResponse = z.infer<typeof notificationTestResponseSchema>;

/** Version du corps JSON des webhooks (`version`), changée à chaque rupture. */
export const WEBHOOK_PAYLOAD_VERSION = 1;
/** En-têtes des webhooks signés. */
export const WEBHOOK_SIGNATURE_HEADER = 'x-hubarr-signature';
export const WEBHOOK_TIMESTAMP_HEADER = 'x-hubarr-timestamp';
export const WEBHOOK_EVENT_HEADER = 'x-hubarr-event';
