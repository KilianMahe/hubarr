// SPDX-License-Identifier: AGPL-3.0-or-later
// Web push (lot 14.2) : clés VAPID de Hubarr et abonnements des navigateurs
// (table `push_subscription`).
//
// - Clés VAPID : tirées au premier besoin, gardées dans la table `setting`
//   (`web_push_vapid`, hors de l'export de la configuration). Les changer
//   invaliderait tous les abonnements : elles ne changent jamais.
// - Abonnement : un par navigateur (adresse de push unique). Un navigateur déjà
//   abonné par un autre compte passe au compte qui s'abonne (session changée).
//   Au-delà de `WEB_PUSH_DEVICE_LIMIT` appareils, le plus ancien est remplacé.
// - Types d'événements : ceux que le compte a cochés pour l'appareil, filtrés
//   à chaque envoi par ses droits du moment (`personalNotificationEvents`) : un
//   droit retiré coupe aussitôt les notifications correspondantes.

import {
  NOTIFICATION_EVENTS,
  WEB_PUSH_DEVICE_LIMIT,
  personalNotificationEvents,
  type NotificationEvent,
  type WebPushDevice,
  type WebPushSubscribe,
} from '@hubarr/shared';
import { and, asc, count, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import type { DbExecutor } from '../../db/client';
import { pushSubscription, users } from '../../db/schema';
import {
  generateVapidKeys,
  isP256PublicKey,
  type VapidKeys,
} from '../../integrations/notify/webpush';
import { getSetting, setSetting, SETTING_KEYS } from '../settings/settings';
import { readUserPermissions } from '../users/users';
import { readImportSources } from './channels';

const vapidSchema = z.object({
  publicKey: z.string().regex(/^[A-Za-z0-9_-]{87}$/),
  privateKey: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
});

/** Clés VAPID, tirées et enregistrées au premier appel. */
export function vapidKeys(db: DbExecutor): VapidKeys {
  const stored = vapidSchema.safeParse(getSetting(db, SETTING_KEYS.webPushVapid));
  if (stored.success) return stored.data;
  const keys = generateVapidKeys();
  setSetting(db, SETTING_KEYS.webPushVapid, keys);
  return keys;
}

export interface DeviceRow {
  id: number;
  userId: number;
  endpoint: string;
  p256dh: string;
  auth: string;
  label: string;
  events: NotificationEvent[];
  /** Sources dont les imports sont reçus (`media_imported`, #458). */
  importSources: string[];
  lastSuccessAt: Date | null;
  createdAt: Date;
}

/** Lecture tolérante : les types inconnus sont ignorés. */
function readEventList(stored: unknown): NotificationEvent[] {
  const list = z.array(z.string()).catch([]).parse(stored);
  return NOTIFICATION_EVENTS.filter((event) => list.includes(event));
}

function toRow(row: typeof pushSubscription.$inferSelect): DeviceRow {
  return {
    id: row.id,
    userId: row.userId,
    endpoint: row.endpoint,
    p256dh: row.p256dh,
    auth: row.auth,
    label: row.label,
    events: readEventList(row.events),
    importSources: readImportSources(row.importSources),
    lastSuccessAt: row.lastSuccessAt,
    createdAt: row.createdAt,
  };
}

export function toPublicDevice(row: DeviceRow): WebPushDevice {
  return {
    id: row.id,
    label: row.label,
    endpoint: row.endpoint,
    events: row.events,
    importSources: row.importSources,
    createdAt: row.createdAt.toISOString(),
    lastSuccessAt: row.lastSuccessAt?.toISOString() ?? null,
  };
}

/** Types d'événements qu'un compte peut recevoir (rôle et droits du moment). */
export function allowedEvents(db: DbExecutor, userId: number): NotificationEvent[] {
  const user = db.select({ role: users.role }).from(users).where(eq(users.id, userId)).get();
  if (user === undefined) return [];
  return personalNotificationEvents({
    role: user.role,
    permissions: user.role === 'admin' ? {} : readUserPermissions(db, userId),
  });
}

const only = (events: readonly NotificationEvent[], allowed: readonly NotificationEvent[]) =>
  NOTIFICATION_EVENTS.filter((event) => events.includes(event) && allowed.includes(event));

export function listDevices(db: DbExecutor, userId: number): DeviceRow[] {
  return db
    .select()
    .from(pushSubscription)
    .where(eq(pushSubscription.userId, userId))
    .orderBy(asc(pushSubscription.createdAt), asc(pushSubscription.id))
    .all()
    .map(toRow);
}

export function findDevice(db: DbExecutor, userId: number, id: number): DeviceRow | null {
  const row = db
    .select()
    .from(pushSubscription)
    .where(and(eq(pushSubscription.id, id), eq(pushSubscription.userId, userId)))
    .get();
  return row === undefined ? null : toRow(row);
}

/** Abonne (ou réabonne) un navigateur ; à appeler dans une transaction. */
export function subscribeDevice(
  db: DbExecutor,
  userId: number,
  input: Required<Pick<WebPushSubscribe, 'endpoint' | 'keys' | 'events'>> & {
    label: string;
    importSources?: readonly string[] | undefined;
  },
): DeviceRow {
  const events = only(input.events, allowedEvents(db, userId));
  const values = {
    userId,
    p256dh: input.keys.p256dh,
    auth: input.keys.auth,
    label: input.label,
    events,
    importSources: readImportSources(input.importSources ?? []),
  };
  const [updated] = db
    .update(pushSubscription)
    .set(values)
    .where(eq(pushSubscription.endpoint, input.endpoint))
    .returning()
    .all();
  if (updated !== undefined) return toRow(updated);
  const total =
    db
      .select({ n: count() })
      .from(pushSubscription)
      .where(eq(pushSubscription.userId, userId))
      .get()?.n ?? 0;
  if (total >= WEB_PUSH_DEVICE_LIMIT) {
    const stale = listDevices(db, userId).slice(0, total - WEB_PUSH_DEVICE_LIMIT + 1);
    db.delete(pushSubscription)
      .where(
        inArray(
          pushSubscription.id,
          stale.map((device) => device.id),
        ),
      )
      .run();
  }
  return toRow(
    db
      .insert(pushSubscription)
      .values({ ...values, endpoint: input.endpoint })
      .returning()
      .get(),
  );
}

export function updateDeviceEvents(
  db: DbExecutor,
  device: DeviceRow,
  events: readonly NotificationEvent[],
  importSources?: readonly string[],
): void {
  db.update(pushSubscription)
    .set({
      events: only(events, allowedEvents(db, device.userId)),
      ...(importSources === undefined ? {} : { importSources: readImportSources(importSources) }),
    })
    .where(eq(pushSubscription.id, device.id))
    .run();
}

/** Tous les appareils abonnés (destinataires des imports, #458). */
export function listAllDevices(db: DbExecutor): DeviceRow[] {
  return db.select().from(pushSubscription).all().map(toRow);
}

export function deleteDevice(db: DbExecutor, id: number): void {
  db.delete(pushSubscription).where(eq(pushSubscription.id, id)).run();
}

/**
 * Supprime les abonnements dont la clé n'est pas un point P-256 : enregistrés
 * avant le contrôle des abonnements (#236), ils échouaient à chaque envoi
 * (#247). Renvoie le nombre d'appareils supprimés.
 */
export function purgeInvalidDevices(db: DbExecutor): number {
  const invalid = db
    .select({ id: pushSubscription.id, p256dh: pushSubscription.p256dh })
    .from(pushSubscription)
    .all()
    .filter((row) => !isP256PublicKey(row.p256dh))
    .map((row) => row.id);
  if (invalid.length > 0)
    db.delete(pushSubscription).where(inArray(pushSubscription.id, invalid)).run();
  return invalid.length;
}

/** Retire l'appareil d'un compte d'après l'adresse de son abonnement (déconnexion, #248). */
export function deleteDeviceByEndpoint(db: DbExecutor, userId: number, endpoint: string): void {
  db.delete(pushSubscription)
    .where(and(eq(pushSubscription.userId, userId), eq(pushSubscription.endpoint, endpoint)))
    .run();
}

export function markDelivered(db: DbExecutor, id: number, at: Date): void {
  db.update(pushSubscription).set({ lastSuccessAt: at }).where(eq(pushSubscription.id, id)).run();
}

/** Appareils qui reçoivent un événement : coché, et permis par les droits actuels du compte. */
export function recipients(db: DbExecutor, event: NotificationEvent): DeviceRow[] {
  const devices = db
    .select()
    .from(pushSubscription)
    .all()
    .map(toRow)
    .filter((device) => device.events.includes(event));
  const allowed = new Map<number, boolean>();
  return devices.filter((device) => {
    let ok = allowed.get(device.userId);
    if (ok === undefined) {
      ok = allowedEvents(db, device.userId).includes(event);
      allowed.set(device.userId, ok);
    }
    return ok;
  });
}
