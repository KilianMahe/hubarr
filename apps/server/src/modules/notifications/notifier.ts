// SPDX-License-Identifier: AGPL-3.0-or-later
// Bus des notifications (lots 2 et 14) : les modules émettent un événement
// (`app.notifications.emit('service_down', { key, values, path })`) ; le bus
// l'envoie à chaque canal actif, prêt, et qui a coché ce type d'événement.
//
// - Textes : `notifications.ntfy.<événement>.title|message`, dans la langue de
//   l'interface, avec les valeurs de l'émetteur ; mêmes textes pour tous les
//   canaux, chacun avec sa priorité.
// - Canaux indépendants : envois en parallèle, une panne (Discord hors service)
//   ne retarde ni n'empêche les autres. Un échec passager (réseau, délai, 429,
//   5xx) est retenté deux fois (après 2 s puis 10 s), sauf pour un test.
// - Anti-répétition par canal : un événement dont la clé a déjà été envoyée
//   avec succès sur ce canal pendant son délai de répétition
//   (`NOTIFICATION_EVENT_SPECS`) n'y est pas renvoyé ; la règle lit
//   l'historique en base et survit donc aux redémarrages. Deux émissions
//   simultanées de la même clé n'en envoient qu'une par canal.
// - Historique : chaque envoi (réussi ou non) est journalisé dans
//   `notification_log` avec son canal, purgé au-delà de 30 jours (au démarrage
//   puis chaque jour).
// - Lien : l'adresse publique de Hubarr (réglage) suivie du chemin de la page.
// - Web push (lot 14.2) : en plus des canaux, chaque navigateur abonné depuis le
//   Profil reçoit les types qu'il a cochés et que les droits de son compte
//   permettent (`web-push.ts`) ; une ligne d'historique « Web push » par envoi.
//
// `emit` ne lève jamais : une notification perdue ne doit pas faire échouer
// l'appelant.

import {
  NOTIFICATION_EVENT_SPECS,
  SOURCE_CODE_URL,
  type MessageValues,
  type NotificationEvent,
  type NotificationLogEntry,
  type NotificationTestResponse,
  type WebPushPayload,
} from '@hubarr/shared';
import { and, desc, eq, gt, isNull, lt } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import type { Dispatcher } from 'undici';
import type { Db } from '../../db/client';
import { notificationLog } from '../../db/schema';
import { translator, type Translate } from '../../i18n/translator';
import {
  isTransient,
  sendToChannel,
  type NotifyMessage,
  type NotifyResult,
} from '../../integrations/notify';
import { readResolvedPreferences } from '../settings/preferences';
import { isChannelReady, listChannels, type ChannelRow } from './channels';
import { migrateLegacyNtfy, readGeneral } from './config';
import { sendWebPush } from '../../integrations/notify/webpush';
import {
  deleteDevice,
  markDelivered,
  purgeInvalidDevices,
  recipients,
  vapidKeys,
  type DeviceRow,
} from './web-push';

export const NOTIFICATION_RETENTION_MS = 30 * 24 * 60 * 60_000;
const PURGE_INTERVAL_MS = 24 * 60 * 60_000;
/** Lignes de l'historique renvoyées à la page des paramètres. */
export const NOTIFICATION_LOG_LIMIT = 50;
/** Attentes avant chaque nouvel essai d'un envoi en échec passager. */
export const RETRY_DELAYS_MS: readonly number[] = [2_000, 10_000];
/** Pseudo-canal des envois web push dans l'historique. */
const WEB_PUSH_LOG = { id: null, name: 'Web push', type: 'webpush' } as const;

export interface NotificationPayload {
  /** Clé de déduplication (`service_down:radarr:films`). */
  key: string;
  /** Valeurs des messages `notifications.ntfy.<événement>.*`. */
  values?: MessageValues;
  /** Page de Hubarr ouverte au clic (`/telechargements`), relative à l'adresse publique. */
  path?: string;
  /**
   * Adresse externe publique ouverte au clic à la place de la page de Hubarr
   * (release GitHub, Vikunja #287) ; le web push garde `path`.
   */
  click?: string;
  /** Image publique jointe par les canaux qui le permettent (`NotifyMessage.image`). */
  image?: string;
  /** Lien externe public (« Ouvrir sur Audible ») : URL et clé i18n de son libellé. */
  link?: { url: string; labelKey: string };
  /**
   * Destinataires choisis par l'émetteur (imports, #458 : sources cochées et
   * éléments suivis) ; absent : canaux et appareils qui ont coché l'événement.
   */
  recipients?: { channels: ChannelRow[]; devices: DeviceRow[] };
}

export type EmitOutcome = 'sent' | 'failed' | 'skipped';

interface NotifierLogger {
  warn(obj: object, msg: string): void;
}

/** Attente interruptible (arrêt de l'application). */
export type Sleep = (ms: number, signal: AbortSignal) => Promise<void>;

const defaultSleep: Sleep = (ms, signal) =>
  new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const timer = setTimeout(resolve, ms);
    timer.unref();
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });

export interface NotifierOptions {
  db: Db;
  dispatcher?: Dispatcher | undefined;
  now?: () => number;
  logger?: NotifierLogger;
  /** Traduction injectable (tests) ; par défaut, la langue de l'interface. */
  translate?: () => Promise<Translate>;
  /** Attente entre deux essais, injectable (tests). */
  sleep?: Sleep;
}

interface Content {
  title: string;
  message: string;
  click: string | undefined;
  image?: string | undefined;
  link?: { label: string; url: string } | undefined;
}

export class Notifier {
  readonly #db: Db;
  readonly #dispatcher: Dispatcher | undefined;
  readonly #now: () => number;
  readonly #logger: NotifierLogger | undefined;
  readonly #translate: () => Promise<Translate>;
  readonly #sleep: Sleep;
  readonly #stopping = new AbortController();
  readonly #inflight = new Set<string>();
  readonly #pending = new Set<Promise<unknown>>();

  constructor(options: NotifierOptions) {
    this.#db = options.db;
    this.#dispatcher = options.dispatcher;
    this.#now = options.now ?? Date.now;
    this.#logger = options.logger;
    this.#sleep = options.sleep ?? defaultSleep;
    this.#translate =
      options.translate ?? (() => translator(readResolvedPreferences(this.#db).display_language));
  }

  /** Émet un événement ; résout une fois les envois terminés (ou ignorés). */
  emit(event: NotificationEvent, payload: NotificationPayload): Promise<EmitOutcome> {
    const task = this.#emit(event, payload).catch((error: unknown) => {
      this.#logger?.warn({ err: error, event }, 'notification : échec inattendu');
      return 'failed' as const;
    });
    this.#pending.add(task);
    void task.finally(() => this.#pending.delete(task));
    return task;
  }

  /**
   * Vrai si un canal actif et prêt, ou un appareil abonné, reçoit ce type
   * d'événement : évite de préparer un contenu coûteux (résumé de la semaine)
   * que personne ne recevra.
   */
  hasRecipients(event: NotificationEvent): boolean {
    return this.#channelsFor(event).length > 0 || recipients(this.#db, event).length > 0;
  }

  #channelsFor(event: NotificationEvent): ChannelRow[] {
    return listChannels(this.#db).filter(
      (channel) =>
        channel.enabled && channel.events[event].enabled && isChannelReady(channel.target),
    );
  }

  async #emit(event: NotificationEvent, payload: NotificationPayload): Promise<EmitOutcome> {
    const channels = payload.recipients?.channels ?? this.#channelsFor(event);
    const devices = payload.recipients?.devices ?? recipients(this.#db, event);
    if (channels.length === 0 && devices.length === 0) return 'skipped';
    const t = await this.#translate();
    const content: Content = {
      title: t(`notifications.ntfy.${event}.title`, payload.values),
      message: t(`notifications.ntfy.${event}.message`, payload.values),
      click: payload.click ?? clickUrl(readGeneral(this.#db).publicUrl, payload.path),
      image: payload.image,
      link:
        payload.link === undefined
          ? undefined
          : { label: t(payload.link.labelKey), url: payload.link.url },
    };
    const key = `${event}:${payload.key}`;
    const outcomes = await Promise.all([
      ...channels.map((channel) => this.#deliver(channel, event, key, content)),
      ...(devices.length > 0
        ? [this.#deliverPush(devices, event, key, content, payload.path ?? '/')]
        : []),
    ]);
    if (outcomes.includes('sent')) return 'sent';
    return outcomes.includes('failed') ? 'failed' : 'skipped';
  }

  async #deliver(
    channel: ChannelRow,
    event: NotificationEvent,
    key: string,
    content: Content,
  ): Promise<EmitOutcome> {
    const inflight = `${channel.id}:${key}`;
    if (this.#inflight.has(inflight) || this.#recentlySent(channel.id, key, event)) {
      return 'skipped';
    }
    this.#inflight.add(inflight);
    try {
      const message = this.#message(event, content, channel.events[event].priority);
      const result = await this.#sendWithRetry(channel, message);
      this.#record(channel, event, key, message.title, result);
      if (!result.ok) {
        this.#logger?.warn(
          {
            event,
            channel: channel.name,
            type: channel.type,
            error: result.error,
            httpStatus: result.httpStatus,
          },
          'notification non envoyée',
        );
      }
      return result.ok ? 'sent' : 'failed';
    } finally {
      this.#inflight.delete(inflight);
    }
  }

  /**
   * Web push : envoi à chaque appareil abonné, une seule ligne d'historique
   * (réussie si un appareil au moins a reçu le message). Anti-répétition
   * commune à tous les appareils ; un abonnement expiré est supprimé.
   */
  async #deliverPush(
    devices: DeviceRow[],
    event: NotificationEvent,
    key: string,
    content: Content,
    path: string,
  ): Promise<EmitOutcome> {
    const inflight = `${WEB_PUSH_LOG.type}:${key}`;
    if (this.#inflight.has(inflight) || this.#recentlySent(null, key, event)) return 'skipped';
    this.#inflight.add(inflight);
    try {
      const payload: WebPushPayload = {
        title: content.title,
        body: content.message,
        path,
        tag: key,
        event,
      };
      const priority = NOTIFICATION_EVENT_SPECS[event].priority;
      const results = await Promise.all(
        devices.map((device) => this.#retry(() => this.#push(device, payload, priority))),
      );
      const result = results.find((item) => item.ok) ??
        results.find((item) => !item.ok && item.error !== 'expired' && item.error !== 'invalid') ??
        results[0] ?? { ok: true as const };
      this.#record(WEB_PUSH_LOG, event, key, content.title, result);
      return result.ok ? 'sent' : 'failed';
    } finally {
      this.#inflight.delete(inflight);
    }
  }

  /** Envoi à un appareil ; un abonnement expiré ou illisible est supprimé. */
  async #push(
    device: DeviceRow,
    payload: WebPushPayload,
    priority: NotifyMessage['priority'],
  ): Promise<NotifyResult> {
    const publicUrl = readGeneral(this.#db).publicUrl;
    const result = await sendWebPush(
      device,
      payload,
      {
        vapid: vapidKeys(this.#db),
        // Contact du jeton VAPID : l'adresse publique en HTTPS, le dépôt du code sinon.
        subject: publicUrl.startsWith('https://') ? publicUrl : SOURCE_CODE_URL,
        priority,
        now: this.#now,
      },
      { dispatcher: this.#dispatcher },
    );
    if (result.ok) markDelivered(this.#db, device.id, new Date(this.#now()));
    else if (result.error === 'expired' || result.error === 'invalid')
      deleteDevice(this.#db, device.id);
    return result;
  }

  /** Bouton « Envoyer un test » du Profil, pour un appareil : sans historique ni nouvel essai. */
  async testDevice(device: DeviceRow): Promise<NotificationTestResponse> {
    const t = await this.#translate();
    const result = await this.#push(
      device,
      {
        title: t('notifications.ntfy.test.title'),
        body: t('notifications.ntfy.test.message'),
        path: '/profil',
        tag: 'test',
        event: 'test',
      },
      3,
    );
    return result.ok
      ? { ok: true, error: null, httpStatus: null }
      : { ok: false, error: result.error, httpStatus: result.httpStatus };
  }

  /** Bouton « Envoyer un test » : ignore l'activation et les types cochés, sans nouvel essai. */
  async test(channel: ChannelRow): Promise<NotificationTestResponse> {
    if (!isChannelReady(channel.target)) {
      return { ok: false, error: 'not_configured', httpStatus: null };
    }
    const t = await this.#translate();
    const message = this.#message(
      'test',
      {
        title: t('notifications.ntfy.test.title'),
        message: t('notifications.ntfy.test.message'),
        click: clickUrl(readGeneral(this.#db).publicUrl, '/admin/settings/notifications'),
      },
      3,
    );
    const result = await this.#send(channel, message);
    this.#record(channel, 'test', null, message.title, result);
    return result.ok
      ? { ok: true, error: null, httpStatus: null }
      : { ok: false, error: result.error, httpStatus: result.httpStatus };
  }

  /** Derniers envois, du plus récent au plus ancien. */
  log(limit = NOTIFICATION_LOG_LIMIT): NotificationLogEntry[] {
    return this.#db
      .select()
      .from(notificationLog)
      .orderBy(desc(notificationLog.createdAt), desc(notificationLog.id))
      .limit(limit)
      .all()
      .map((row) => ({
        id: row.id,
        at: row.createdAt.toISOString(),
        event: row.event as NotificationLogEntry['event'],
        channel:
          row.channelName === null || row.channelType === null
            ? null
            : {
                name: row.channelName,
                type: row.channelType as NonNullable<NotificationLogEntry['channel']>['type'],
              },
        title: row.title,
        status: row.status,
        error: (row.error ?? null) as NotificationLogEntry['error'],
        httpStatus: row.httpStatus ?? null,
      }));
  }

  /** Supprime l'historique de plus de 30 jours ; renvoie le nombre de lignes supprimées. */
  purge(): number {
    const limit = new Date(this.#now() - NOTIFICATION_RETENTION_MS);
    return this.#db.delete(notificationLog).where(lt(notificationLog.createdAt, limit)).run()
      .changes;
  }

  /**
   * Convertit l'ancienne configuration ntfy (lot 2), purge au démarrage puis
   * chaque jour ; renvoie la fonction d'arrêt (qui interrompt aussi les attentes
   * avant un nouvel essai).
   */
  start(): () => void {
    this.#db.transaction((tx) => {
      migrateLegacyNtfy(tx);
    });
    const invalid = purgeInvalidDevices(this.#db);
    if (invalid > 0)
      this.#logger?.warn({ count: invalid }, 'web push : abonnements invalides supprimés');
    this.purge();
    const timer = setInterval(() => this.purge(), PURGE_INTERVAL_MS);
    timer.unref();
    return () => {
      clearInterval(timer);
      this.#stopping.abort();
    };
  }

  /** Attend la fin des envois en cours (arrêt de l'application, tests). */
  async idle(): Promise<void> {
    await Promise.allSettled([...this.#pending]);
  }

  #message(
    event: NotificationEvent | 'test',
    content: Content,
    priority: NotifyMessage['priority'],
  ): NotifyMessage {
    const spec = event === 'test' ? null : NOTIFICATION_EVENT_SPECS[event];
    return {
      id: randomUUID(),
      event,
      title: content.title,
      message: content.message,
      priority,
      severity: spec?.severity ?? 'info',
      tags: spec?.tags ?? ['bell'],
      click: content.click,
      image: content.image,
      link: content.link,
      at: new Date(this.#now()),
    };
  }

  #sendWithRetry(channel: ChannelRow, message: NotifyMessage): Promise<NotifyResult> {
    return this.#retry(() => this.#send(channel, message));
  }

  async #retry(send: () => Promise<NotifyResult>): Promise<NotifyResult> {
    let result = await send();
    for (const delay of RETRY_DELAYS_MS) {
      if (!isTransient(result) || this.#stopped()) break;
      await this.#sleep(delay, this.#stopping.signal);
      // Arrêt pendant l'attente : pas de nouvel essai.
      if (this.#stopped()) break;
      result = await send();
    }
    return result;
  }

  #stopped(): boolean {
    return this.#stopping.signal.aborted;
  }

  /** Envoi réussi récent de la clé sur ce canal (`null` : web push). */
  #recentlySent(channelId: number | null, key: string, event: NotificationEvent): boolean {
    const since = new Date(this.#now() - NOTIFICATION_EVENT_SPECS[event].repeatMinutes * 60_000);
    return (
      this.#db
        .select({ id: notificationLog.id })
        .from(notificationLog)
        .where(
          and(
            channelId === null
              ? and(
                  isNull(notificationLog.channelId),
                  eq(notificationLog.channelType, WEB_PUSH_LOG.type),
                )
              : eq(notificationLog.channelId, channelId),
            eq(notificationLog.dedupKey, key),
            eq(notificationLog.status, 'sent'),
            gt(notificationLog.createdAt, since),
          ),
        )
        .get() !== undefined
    );
  }

  #send(channel: ChannelRow, message: NotifyMessage): Promise<NotifyResult> {
    return sendToChannel(channel.target, message, { dispatcher: this.#dispatcher });
  }

  #record(
    channel: Pick<ChannelRow, 'name'> & {
      id: number | null;
      type: ChannelRow['type'] | typeof WEB_PUSH_LOG.type;
    },
    event: NotificationEvent | 'test',
    key: string | null,
    title: string,
    result: NotifyResult,
  ): void {
    this.#db
      .insert(notificationLog)
      .values({
        createdAt: new Date(this.#now()),
        event,
        channelId: channel.id,
        channelName: channel.name,
        channelType: channel.type,
        dedupKey: key,
        title,
        status: result.ok ? 'sent' : 'failed',
        error: result.ok ? null : result.error,
        httpStatus: result.ok ? null : result.httpStatus,
      })
      .run();
  }
}

/** Lien de la notification : adresse publique + chemin, absent sans adresse publique. */
export function clickUrl(publicUrl: string, path?: string): string | undefined {
  if (publicUrl === '') return undefined;
  const base = publicUrl.replace(/\/+$/, '');
  if (path === undefined || path === '') return `${base}/`;
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}
