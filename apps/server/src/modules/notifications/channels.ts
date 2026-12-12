// SPDX-License-Identifier: AGPL-3.0-or-later
// Canaux de notification (lot 14), table `notification_channel` : configuration
// avec ses secrets (jetons, mots de passe, URL du webhook Discord, secret de
// signature), types d'événements cochés et leur priorité.
//
// Les secrets ne sortent jamais vers le navigateur (`toPublicChannel`) ni dans
// l'export de la configuration (table hors de l'export). Le secret de signature
// d'un webhook, généré par Hubarr, n'est renvoyé qu'à sa création ou à sa
// régénération (`ChannelSaveResult.secret`).

import {
  NOTIFICATION_CHANNEL_LIMIT,
  NOTIFICATION_EVENTS,
  NOTIFICATION_EVENT_SPECS,
  NTFY_AUTH_MODES,
  notificationEventConfigSchema,
  type NotificationChannel,
  type NotificationChannelConfig,
  type NotificationChannelConfigSave,
  type NotificationChannelCreate,
  type NotificationChannelType,
  type NotificationChannelUpdate,
  type NotificationEventConfigs,
} from '@hubarr/shared';
import { asc, count, eq } from 'drizzle-orm';
import { z } from 'zod';
import type { DbExecutor } from '../../db/client';
import { notificationChannel } from '../../db/schema';
import type { NotifyTarget } from '../../integrations/notify';
import { generateWebhookSecret } from '../../integrations/notify/webhook';

export interface ChannelRow {
  id: number;
  type: NotificationChannelType;
  name: string;
  enabled: boolean;
  target: NotifyTarget;
  events: NotificationEventConfigs;
  /** Sources dont les imports sont envoyés (`media_imported`, #458). */
  importSources: string[];
}

/** Saisie refusée : `admin.notifications.error_save.<reason>`. */
export class ChannelError extends Error {
  override readonly name = 'ChannelError';
  constructor(readonly reason: 'limit' | 'type_mismatch') {
    super(reason);
  }
}

/** Valeurs par défaut des événements (catalogue partagé). */
export function defaultEvents(): NotificationEventConfigs {
  return Object.fromEntries(
    NOTIFICATION_EVENTS.map((id) => [
      id,
      {
        enabled: NOTIFICATION_EVENT_SPECS[id].enabled,
        priority: NOTIFICATION_EVENT_SPECS[id].priority,
      },
    ]),
  ) as NotificationEventConfigs;
}

/** Lecture tolérante des événements : un type absent ou invalide reprend sa valeur par défaut. */
export function readEvents(stored: unknown): NotificationEventConfigs {
  const events = defaultEvents();
  const record = z
    .record(z.string(), z.unknown())
    .catch({})
    .parse(stored ?? {});
  for (const id of NOTIFICATION_EVENTS) {
    const event = notificationEventConfigSchema.safeParse(record[id]);
    if (event.success) events[id] = event.data;
  }
  return events;
}

export const DEFAULT_NTFY_SERVER = 'https://ntfy.sh';

// Lecture tolérante : un champ absent ou invalide reprend sa valeur par défaut.
const str = z.string().catch('');
const storedTargetSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('ntfy'),
    serverUrl: z.string().catch(DEFAULT_NTFY_SERVER),
    topic: str,
    auth: z.enum(NTFY_AUTH_MODES).catch('none'),
    token: str,
    user: str,
    password: str,
  }),
  z.object({ type: z.literal('discord'), webhookUrl: str }),
  z.object({ type: z.literal('pushover'), appToken: str, userKey: str, device: str }),
  z.object({ type: z.literal('webhook'), url: str, secret: str }),
]);

/** Configuration vide d'un type (champs absents d'une ligne stockée). */
export function emptyTarget(type: NotificationChannelType): NotifyTarget {
  switch (type) {
    case 'ntfy':
      return {
        type,
        serverUrl: DEFAULT_NTFY_SERVER,
        topic: '',
        auth: 'none',
        token: '',
        user: '',
        password: '',
      };
    case 'discord':
      return { type, webhookUrl: '' };
    case 'pushover':
      return { type, appToken: '', userKey: '', device: '' };
    case 'webhook':
      return { type, url: '', secret: '' };
  }
}

function readTarget(type: NotificationChannelType, stored: unknown): NotifyTarget {
  const base = emptyTarget(type);
  const record = z
    .record(z.string(), z.unknown())
    .catch({})
    .parse(stored ?? {});
  const parsed = storedTargetSchema.safeParse({ ...base, ...record, type });
  return parsed.success ? parsed.data : base;
}

type Row = typeof notificationChannel.$inferSelect;

/** Lecture tolérante d'une liste de sources d'import : dédoublonnée, sans valeur invalide. */
export function readImportSources(stored: unknown): string[] {
  const list = z.array(z.unknown()).catch([]).parse(stored);
  return [
    ...new Set(list.filter((item): item is string => typeof item === 'string' && item !== '')),
  ];
}

function fromRow(row: Row): ChannelRow | null {
  const type = z.enum(['ntfy', 'discord', 'pushover', 'webhook']).safeParse(row.type);
  if (!type.success) return null;
  return {
    id: row.id,
    type: type.data,
    name: row.name,
    enabled: row.enabled,
    target: readTarget(type.data, row.config),
    events: readEvents(row.events),
    importSources: readImportSources(row.importSources),
  };
}

export function listChannels(db: DbExecutor): ChannelRow[] {
  return db
    .select()
    .from(notificationChannel)
    .orderBy(asc(notificationChannel.id))
    .all()
    .flatMap((row) => fromRow(row) ?? []);
}

export function findChannel(db: DbExecutor, id: number): ChannelRow | null {
  const row = db.select().from(notificationChannel).where(eq(notificationChannel.id, id)).get();
  return row === undefined ? null : fromRow(row);
}

/** Identifiants requis par le type (et par le mode d'authentification de ntfy) renseignés. */
export function isChannelReady(target: NotifyTarget): boolean {
  switch (target.type) {
    case 'ntfy':
      if (target.serverUrl === '' || target.topic === '') return false;
      if (target.auth === 'token') return target.token !== '';
      if (target.auth === 'basic') return target.user !== '' && target.password !== '';
      return true;
    case 'discord':
      return target.webhookUrl !== '';
    case 'pushover':
      return target.appToken !== '' && target.userKey !== '';
    case 'webhook':
      return target.url !== '' && target.secret !== '';
  }
}

function publicConfig(target: NotifyTarget): NotificationChannelConfig {
  switch (target.type) {
    case 'ntfy':
      return {
        type: 'ntfy',
        serverUrl: target.serverUrl,
        topic: target.topic,
        auth: target.auth,
        user: target.user,
        hasToken: target.token !== '',
        hasPassword: target.password !== '',
      };
    case 'discord':
      return { type: 'discord', hasWebhookUrl: target.webhookUrl !== '' };
    case 'pushover':
      return {
        type: 'pushover',
        hasAppToken: target.appToken !== '',
        hasUserKey: target.userKey !== '',
        device: target.device,
      };
    case 'webhook':
      return { type: 'webhook', url: target.url, hasSecret: target.secret !== '' };
  }
}

export function toPublicChannel(channel: ChannelRow): NotificationChannel {
  return {
    id: channel.id,
    type: channel.type,
    name: channel.name,
    enabled: channel.enabled,
    ready: isChannelReady(channel.target),
    config: publicConfig(channel.target),
    events: channel.events,
    importSources: channel.importSources,
  };
}

const trimUrl = (url: string) => url.replace(/\/+$/, '');
/** Secret saisi : vide ou absent, l'ancien est conservé. */
const keep = (value: string | undefined, current: string) =>
  value === undefined || value === '' ? current : value;

/** Applique une saisie partielle à une configuration (secrets vides conservés). */
export function patchTarget(
  target: NotifyTarget,
  patch: NotificationChannelConfigSave,
): NotifyTarget {
  if (patch.type !== target.type) throw new ChannelError('type_mismatch');
  switch (target.type) {
    case 'ntfy': {
      const p = patch as Extract<NotificationChannelConfigSave, { type: 'ntfy' }>;
      const next = { ...target };
      if (p.serverUrl !== undefined) next.serverUrl = trimUrl(p.serverUrl);
      if (p.topic !== undefined) next.topic = p.topic;
      if (p.auth !== undefined) next.auth = p.auth;
      if (p.user !== undefined) next.user = p.user;
      for (const field of p.clear ?? []) next[field] = '';
      next.token = keep(p.token, next.token);
      next.password = keep(p.password, next.password);
      return next;
    }
    case 'discord': {
      const p = patch as Extract<NotificationChannelConfigSave, { type: 'discord' }>;
      return { ...target, webhookUrl: keep(p.webhookUrl, target.webhookUrl) };
    }
    case 'pushover': {
      const p = patch as Extract<NotificationChannelConfigSave, { type: 'pushover' }>;
      return {
        ...target,
        appToken: keep(p.appToken, target.appToken),
        userKey: keep(p.userKey, target.userKey),
        device: p.device ?? target.device,
      };
    }
    case 'webhook': {
      const p = patch as Extract<NotificationChannelConfigSave, { type: 'webhook' }>;
      return { ...target, url: p.url ?? target.url };
    }
  }
}

function patchEvents(
  events: NotificationEventConfigs,
  patch: NotificationChannelUpdate['events'],
): NotificationEventConfigs {
  const next = { ...events };
  for (const id of NOTIFICATION_EVENTS) {
    const change = patch?.[id];
    if (change === undefined) continue;
    next[id] = {
      enabled: change.enabled ?? next[id].enabled,
      priority: change.priority ?? next[id].priority,
    };
  }
  return next;
}

export interface ChannelSaveResult {
  channel: ChannelRow;
  /** Secret de signature généré (webhook), à montrer une seule fois. */
  secret: string | null;
}

export function createChannel(db: DbExecutor, input: NotificationChannelCreate): ChannelSaveResult {
  const total = db.select({ value: count() }).from(notificationChannel).get()?.value ?? 0;
  if (total >= NOTIFICATION_CHANNEL_LIMIT) throw new ChannelError('limit');
  let target = patchTarget(emptyTarget(input.config.type), input.config);
  let secret: string | null = null;
  if (target.type === 'webhook') {
    secret = generateWebhookSecret();
    target = { ...target, secret };
  }
  const row = db
    .insert(notificationChannel)
    .values({
      type: target.type,
      name: input.name,
      enabled: input.enabled ?? true,
      config: target,
      events: patchEvents(defaultEvents(), input.events),
      importSources: readImportSources(input.importSources),
    })
    .returning()
    .get();
  const channel = fromRow(row);
  if (channel === null) throw new Error('canal illisible après création');
  return { channel, secret };
}

export function updateChannel(
  db: DbExecutor,
  channel: ChannelRow,
  patch: NotificationChannelUpdate,
): ChannelRow {
  const next: ChannelRow = {
    ...channel,
    name: patch.name ?? channel.name,
    enabled: patch.enabled ?? channel.enabled,
    target: patch.config === undefined ? channel.target : patchTarget(channel.target, patch.config),
    events: patchEvents(channel.events, patch.events),
    importSources:
      patch.importSources === undefined
        ? channel.importSources
        : readImportSources(patch.importSources),
  };
  db.update(notificationChannel)
    .set({
      name: next.name,
      enabled: next.enabled,
      config: next.target,
      events: next.events,
      importSources: next.importSources,
    })
    .where(eq(notificationChannel.id, channel.id))
    .run();
  return next;
}

/** Nouveau secret de signature d'un webhook ; l'ancien cesse aussitôt de valoir. */
export function regenerateSecret(db: DbExecutor, channel: ChannelRow): string {
  if (channel.target.type !== 'webhook') throw new ChannelError('type_mismatch');
  const secret = generateWebhookSecret();
  db.update(notificationChannel)
    .set({ config: { ...channel.target, secret } })
    .where(eq(notificationChannel.id, channel.id))
    .run();
  return secret;
}

export function deleteChannel(db: DbExecutor, id: number): void {
  db.delete(notificationChannel).where(eq(notificationChannel.id, id)).run();
}
