// SPDX-License-Identifier: AGPL-3.0-or-later
// Web push (lot 14.2) : chaque compte abonne ses navigateurs depuis le Profil
// (`/api/profil/notifications`) et choisit, par appareil, les types
// d'événements qu'il y reçoit, parmi ceux que ses droits lui laissent voir
// (`personalNotificationEvents`). Les clés de l'abonnement (`p256dh`, `auth`)
// ne ressortent jamais du serveur.

import { z } from 'zod';
import { SERVICES, type ServiceId } from '../constants/services';
import {
  NOTIFICATION_EVENTS,
  notificationEventSchema,
  type NotificationEvent,
} from './notifications';
import { IMPORT_SERVICES, importSourceListSchema, importSourceSchema } from './media-imports';
import { hasAccess, type AccessLevel, type AccessSubject } from './users';

/** Qui peut recevoir un type d'événement : les admins, ou l'accès à l'un des services. */
export type NotificationAudience = 'admin' | { services: readonly ServiceId[]; level: AccessLevel };

const DOWNLOAD_CLIENTS = (Object.keys(SERVICES) as ServiceId[]).filter(
  (id) => SERVICES[id].family === 'downloads' && id !== 'gluetun',
);

/**
 * Destinataires possibles de chaque type d'événement. Les événements de
 * supervision (services, mises à jour, actions automatiques) restent aux admins.
 */
export const NOTIFICATION_EVENT_AUDIENCE: Record<NotificationEvent, NotificationAudience> = {
  service_down: 'admin',
  service_up: 'admin',
  update_available: 'admin',
  hubarr_update: 'admin',
  auto_action: 'admin',
  download_stalled: { services: DOWNLOAD_CLIENTS, level: 'read' },
  download_completed: { services: DOWNLOAD_CLIENTS, level: 'read' },
  // Imports : chaque source est en plus filtrée par le droit sur son instance.
  media_imported: { services: IMPORT_SERVICES, level: 'read' },
  truenas_alert: { services: ['truenas'], level: 'read' },
  // Machine qui héberge Hubarr : supervision.
  host_alert: 'admin',
  // Cartes graphiques (page réservée aux admins) : supervision.
  gpu_alert: 'admin',
  seerr_request: { services: ['seerr'], level: 'write' },
  // Demandes de livres BookOrbit (#509) : nouvelles pour qui peut décider, disponibles pour les lecteurs.
  bookorbit_request: { services: ['bookorbit'], level: 'write' },
  bookorbit_request_available: { services: ['bookorbit'], level: 'read' },
  // Lectures de tous les utilisateurs du serveur : supervision.
  playback_alert: 'admin',
  storage_full: 'admin',
  // Ajouts et lectures de toutes les instances : supervision.
  weekly_digest: 'admin',
  // Validation des comptes : administration.
  oidc_pending: 'admin',
  // Sorties Audible (#459) : seulement les suivis du compte, avec l'accès au service.
  audible_release: { services: ['audible'], level: 'read' },
  // Imports des livres audio dans BookOrbit (#541) : comptes qui lisent Audible.
  audiobook_imported: { services: ['audible'], level: 'read' },
  audiobook_import_failed: { services: ['audible'], level: 'read' },
  // Recherche automatique des livres audio (#512) : comptes qui lisent Audible.
  audiobook_download_started: { services: ['audible'], level: 'read' },
  audiobook_not_found: { services: ['audible'], level: 'read' },
  // Veille des releases GitHub (Vikunja #287) : réglage des admins.
  github_release: 'admin',
};

/** Types d'événements qu'un compte peut recevoir sur ses appareils. */
export function personalNotificationEvents(
  subject: AccessSubject | null | undefined,
): NotificationEvent[] {
  if (subject === null || subject === undefined) return [];
  return NOTIFICATION_EVENTS.filter((event) => {
    const audience = NOTIFICATION_EVENT_AUDIENCE[event];
    if (audience === 'admin') return subject.role === 'admin';
    return audience.services.some((service) => hasAccess(subject, service, null, audience.level));
  });
}

/** Appareils abonnés au plus, par compte. */
export const WEB_PUSH_DEVICE_LIMIT = 10;

/** Clé publique P-256 non compressée (65 octets) ou secret d'authentification (16 octets), en base64url. */
const base64url = (bytes: number) =>
  z
    .string()
    .regex(/^[A-Za-z0-9_-]+={0,2}$/)
    .refine((value) => Math.floor((value.replace(/=+$/, '').length * 3) / 4) === bytes, {
      error: 'profile.push.error.invalid_subscription',
    });

/** Abonnement renvoyé par `PushManager.subscribe`, avec les événements choisis. */
export const webPushSubscribeSchema = z.object({
  endpoint: z.url({ protocol: /^https?$/ }).max(2048),
  keys: z.object({ p256dh: base64url(65), auth: base64url(16) }),
  /** Nom de l'appareil (navigateur et système), proposé par le navigateur. */
  label: z.string().trim().max(120).default(''),
  events: z.array(notificationEventSchema).max(NOTIFICATION_EVENTS.length),
  /** Sources dont les imports sont reçus (`media_imported`, #458). */
  importSources: importSourceListSchema.default([]),
});
export type WebPushSubscribe = z.input<typeof webPushSubscribeSchema>;

export const webPushUpdateSchema = z.object({
  events: z.array(notificationEventSchema).max(NOTIFICATION_EVENTS.length),
  /** Absent : inchangées. */
  importSources: importSourceListSchema.optional(),
});
export type WebPushUpdate = z.infer<typeof webPushUpdateSchema>;

export const webPushDeviceSchema = z.object({
  id: z.number().int().positive(),
  label: z.string(),
  /** Adresse du service de push : le navigateur y reconnaît son propre abonnement. */
  endpoint: z.string(),
  events: z.array(notificationEventSchema),
  importSources: z.array(z.string()),
  createdAt: z.iso.datetime(),
  /** Dernier envoi accepté par le service de push. */
  lastSuccessAt: z.iso.datetime().nullable(),
});
export type WebPushDevice = z.infer<typeof webPushDeviceSchema>;

export const webPushResponseSchema = z.object({
  /** Clé publique VAPID (`applicationServerKey`), base64url. */
  publicKey: z.string(),
  /** Types d'événements que le compte peut recevoir. */
  events: z.array(notificationEventSchema),
  /** Sources d'import que le compte peut lire (#458). */
  importSources: z.array(importSourceSchema),
  devices: z.array(webPushDeviceSchema),
});
export type WebPushResponse = z.infer<typeof webPushResponseSchema>;

/** Contenu chiffré envoyé au service worker. */
export interface WebPushPayload {
  title: string;
  body: string;
  /** Page de Hubarr ouverte au clic, relative à la portée du service worker (`downloads`). */
  path: string;
  /** Remplace une notification précédente de même clé. */
  tag: string;
  event: NotificationEvent | 'test';
}
