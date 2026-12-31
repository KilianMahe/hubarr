// SPDX-License-Identifier: AGPL-3.0-or-later
// `GET /api/health` : santé de l'application (HEALTHCHECK Docker), public.

import { z } from 'zod';
import type { ServiceId } from '../constants/services';

export const appHealthResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok'), db: z.literal('ok'), timestamp: z.iso.datetime() }),
  z.object({
    status: z.literal('error'),
    db: z.literal('unreachable'),
    timestamp: z.iso.datetime(),
  }),
]);
export type AppHealthResponse = z.infer<typeof appHealthResponseSchema>;

/**
 * Services à configuration unique suivis par la santé (`HealthCatalog::FLAT_SERVICES`),
 * dans l'ordre d'affichage. Radarr/Sonarr sont suivis par instance ; Gluetun n'a pas de sonde.
 */
export const HEALTH_FLAT_SERVICES = [
  'tmdb',
  'chaptarr',
  'prowlarr',
  'seerr',
  'qbittorrent',
  'deluge',
  'transmission',
  'sabnzbd',
  'nzbget',
  'tautulli',
  'tracearr',
  'emby',
  'jellyfin',
  'plex',
  'bookorbit',
  'audiobookshelf',
  'bazarr',
  'truenas',
  'glances',
  'gpu',
] as const satisfies readonly ServiceId[];

/**
 * Services à configuration unique suivis par le monitoring, dans l'ordre
 * d'affichage : ceux de la santé sans TMDB (API publique externe, pas un
 * service de la stack). Seule règle de comptage, partagée par le sondeur de
 * fond, le compteur de la barre latérale et les cartes de l'accueil.
 */
export const MONITORED_FLAT_SERVICES = HEALTH_FLAT_SERVICES.filter(
  (id): id is Exclude<(typeof HEALTH_FLAT_SERVICES)[number], 'tmdb'> => id !== 'tmdb',
);

/** `true` joignable, `false` injoignable, `null` non configuré. */
const healthStateSchema = z.boolean().nullable();

export const instanceHealthSchema = z.object({
  slug: z.string(),
  name: z.string(),
  state: healthStateSchema,
  /** Temps de réponse de la dernière sonde (ms), `null` sans réponse. */
  latencyMs: z.number().nullable().optional(),
});

/** `GET /api/health/services` (menu santé de la barre du haut, tiroir, paramètres). */
export const servicesHealthResponseSchema = z.object({
  services: z.record(z.string(), healthStateSchema),
  /** Temps de réponse de la dernière sonde par service (ms), `null` sans réponse. */
  latency: z.record(z.string(), z.number().nullable()).optional(),
  instances: z.object({
    radarr: z.array(instanceHealthSchema),
    sonarr: z.array(instanceHealthSchema),
    /** Absente des réponses antérieures à Lidarr (cache du navigateur). */
    lidarr: z.array(instanceHealthSchema).optional(),
  }),
  ok: z.number().int(),
  total: z.number().int(),
  timestamp: z.string(),
});
export type ServicesHealthResponse = z.infer<typeof servicesHealthResponseSchema>;

/**
 * Diagnostic passif d'un service pour la bannière « injoignable » de ses pages
 * (`HealthService::diagnose` sans valeurs saisies). `url` n'est renseignée que
 * pour un admin.
 */
export const serviceDiagnosisResponseSchema = z.object({
  ok: z.boolean(),
  category: z.enum([
    'ok',
    'unconfigured',
    'network',
    'auth',
    'forbidden',
    'not_found',
    'server_error',
    'host_whitelist',
    'unknown',
  ]),
  http: z.number().int().nullable(),
  url: z.string().nullable(),
});
export type ServiceDiagnosisResponse = z.infer<typeof serviceDiagnosisResponseSchema>;
