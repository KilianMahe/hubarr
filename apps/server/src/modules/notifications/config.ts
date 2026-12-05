// SPDX-License-Identifier: AGPL-3.0-or-later
// Réglages communs des notifications, dans la table `setting` (`notifications`) :
// l'adresse publique de Hubarr, base du lien de chaque notification, et le jour
// et l'heure du résumé de la semaine (lot 39). Les canaux ont leur table
// (`channels.ts`).
//
// Migration du lot 14 : jusque-là, cette clé gardait la configuration ntfy
// entière (serveur, topic, secrets, événements). Au démarrage, une configuration
// ntfy renseignée devient le canal « ntfy » (activation, secrets et événements
// compris), l'historique existant lui est rattaché (l'anti-répétition continue),
// et la clé ne garde que l'adresse publique (`version: 2`).

import {
  DEFAULT_WEEKLY_DIGEST_SCHEDULE,
  weeklyDigestScheduleSchema,
  type WeeklyDigestSchedule,
} from '@hubarr/shared';
import { isNull } from 'drizzle-orm';
import { z } from 'zod';
import type { DbExecutor } from '../../db/client';
import { notificationChannel, notificationLog } from '../../db/schema';
import { getSetting, setSetting, SETTING_KEYS } from '../settings/settings';
import type { NtfyTarget } from '../../integrations/notify';
import { DEFAULT_NTFY_SERVER, readEvents } from './channels';

const SETTINGS_VERSION = 2;

const generalSchema = z.object({
  version: z.literal(SETTINGS_VERSION),
  publicUrl: z.string().catch(''),
  // Absent avant le lot 39 : lundi, 9 h.
  digest: weeklyDigestScheduleSchema.catch(DEFAULT_WEEKLY_DIGEST_SCHEDULE),
});

export interface NotificationGeneral {
  publicUrl: string;
  digest: WeeklyDigestSchedule;
}

export function readGeneral(db: DbExecutor): NotificationGeneral {
  const parsed = generalSchema.safeParse(getSetting(db, SETTING_KEYS.notifications));
  return parsed.success
    ? { publicUrl: parsed.data.publicUrl, digest: parsed.data.digest }
    : { publicUrl: '', digest: DEFAULT_WEEKLY_DIGEST_SCHEDULE };
}

/** Enregistre les réglages communs ; un champ absent garde sa valeur. */
export function saveGeneral(db: DbExecutor, general: Partial<NotificationGeneral>): void {
  const current = readGeneral(db);
  setSetting(db, SETTING_KEYS.notifications, {
    version: SETTINGS_VERSION,
    publicUrl: (general.publicUrl ?? current.publicUrl).replace(/\/+$/, ''),
    digest: general.digest ?? current.digest,
  });
}

// Ancienne configuration (lot 2), lue avec tolérance.
const str = z.string().catch('');
const legacySchema = z
  .object({
    enabled: z.boolean().catch(false),
    serverUrl: z.string().catch(DEFAULT_NTFY_SERVER),
    topic: str,
    auth: z.enum(['none', 'token', 'basic']).catch('none'),
    token: str,
    user: str,
    password: str,
    publicUrl: str,
    events: z.unknown(),
  })
  .partial();

/**
 * Convertit l'ancienne configuration ntfy en canal (une seule fois) ; renvoie
 * l'identifiant du canal créé, ou `null`. À appeler dans une transaction.
 */
export function migrateLegacyNtfy(db: DbExecutor): number | null {
  const stored = getSetting(db, SETTING_KEYS.notifications);
  if (stored === undefined || stored === null || generalSchema.safeParse(stored).success) {
    return null;
  }
  const legacy = legacySchema.safeParse(stored);
  const value = legacy.success ? legacy.data : {};
  saveGeneral(db, { publicUrl: value.publicUrl ?? '' });
  // Rien de saisi (ni topic ni activation) : pas de canal vide.
  if ((value.topic ?? '') === '' && value.enabled !== true) return null;
  const target: NtfyTarget = {
    type: 'ntfy',
    serverUrl: value.serverUrl ?? DEFAULT_NTFY_SERVER,
    topic: value.topic ?? '',
    auth: value.auth ?? 'none',
    token: value.token ?? '',
    user: value.user ?? '',
    password: value.password ?? '',
  };
  const row = db
    .insert(notificationChannel)
    .values({
      type: 'ntfy',
      name: 'ntfy',
      enabled: value.enabled ?? false,
      config: target,
      events: readEvents(value.events),
    })
    .returning({ id: notificationChannel.id })
    .get();
  db.update(notificationLog)
    .set({ channelId: row.id, channelName: 'ntfy', channelType: 'ntfy' })
    .where(isNull(notificationLog.channelId))
    .run();
  return row.id;
}
