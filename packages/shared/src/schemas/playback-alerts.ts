// SPDX-License-Identifier: AGPL-3.0-or-later
// Alertes de lecture (lot 34), réglage global admin (Paramètres ›
// Automatisations › Alertes de lecture) : un sondeur lit chaque minute les
// sessions en cours de Plex, Emby, Jellyfin, Tautulli et Tracearr, compte une
// seule fois une lecture vue par plusieurs sources, et notifie
// (`playback_alert`) quand une règle est franchie :
// - trop de transcodages simultanés ;
// - bande passante totale au-delà d'un seuil ;
// - fichier 4K dont la vidéo est transcodée.
//
//   GET  /api/admin/settings/playback-alerts        réglages et dernier relevé
//   POST /api/admin/settings/playback-alerts        enregistrement partiel
//   POST /api/admin/settings/playback-alerts/check  relevé immédiat

import { z } from 'zod';
import { ACTIVITY_SERVICES } from './activity';

export const PLAYBACK_TRANSCODES_MAX = 50;
export const PLAYBACK_BANDWIDTH_MAX_MBPS = 10_000;

export const playbackAlertSettingsSchema = z.object({
  /** Règle « transcodages simultanés ». */
  transcodesEnabled: z.boolean(),
  /** Alerte au-delà de ce nombre de transcodages simultanés. */
  transcodesMax: z.number().int().min(1).max(PLAYBACK_TRANSCODES_MAX),
  /** Règle « bande passante totale ». */
  bandwidthEnabled: z.boolean(),
  /** Alerte au-delà de cette bande passante totale (Mbit/s). */
  bandwidthMaxMbps: z.number().int().min(1).max(PLAYBACK_BANDWIDTH_MAX_MBPS),
  /** Règle « fichier 4K transcodé ». */
  transcode4kEnabled: z.boolean(),
});
export type PlaybackAlertSettings = z.infer<typeof playbackAlertSettingsSchema>;

export const DEFAULT_PLAYBACK_ALERT_SETTINGS: PlaybackAlertSettings = {
  transcodesEnabled: false,
  transcodesMax: 3,
  bandwidthEnabled: false,
  bandwidthMaxMbps: 100,
  transcode4kEnabled: false,
};

export const playbackAlertSettingsSaveSchema = playbackAlertSettingsSchema.partial();
export type PlaybackAlertSettingsSave = z.infer<typeof playbackAlertSettingsSaveSchema>;

/** Règles d'alerte. */
export const PLAYBACK_ALERT_RULES = ['transcodes', 'bandwidth', 'transcode_4k'] as const;
export type PlaybackAlertRule = (typeof PLAYBACK_ALERT_RULES)[number];

/** Dernier relevé du sondeur (lectures dédoublonnées). */
export const playbackSnapshotSchema = z.object({
  at: z.iso.datetime(),
  /** Sources lues avec succès. */
  sources: z.array(z.enum(ACTIVITY_SERVICES)),
  streams: z.number().int(),
  transcodes: z.number().int(),
  /** Bande passante totale, en Mbit/s (une décimale). */
  bandwidthMbps: z.number(),
  /** Lectures d'un fichier 4K dont la vidéo est transcodée. */
  transcodes4k: z.number().int(),
  /** Règles franchies à ce relevé. */
  breached: z.array(z.enum(PLAYBACK_ALERT_RULES)),
});
export type PlaybackSnapshot = z.infer<typeof playbackSnapshotSchema>;

export const playbackAlertsResponseSchema = z.object({
  settings: playbackAlertSettingsSchema,
  /** Dernier relevé, `null` avant le premier (aucune règle active, ou démarrage). */
  snapshot: playbackSnapshotSchema.nullable(),
});
export type PlaybackAlertsResponse = z.infer<typeof playbackAlertsResponseSchema>;
