// SPDX-License-Identifier: AGPL-3.0-or-later
// Téléchargements bloqués (lot 4) : un sondeur de fond repère les torrents qui
// ne progressent plus (qBittorrent `stalledDL`, Transmission et Deluge en
// téléchargement sans source ni débit) et les éléments des files Radarr/Sonarr
// en avertissement pendant le téléchargement. Au-delà du seuil, ils
// apparaissent dans « À traiter » avec leurs actions (relancer, supprimer +
// liste noire + nouvelle recherche, ignorer) et sont notifiés ; une action
// automatique facultative les remplace après un délai supplémentaire.

import { z } from 'zod';
import { torrentClientIdSchema } from './torrents';

/** Réglages (global admin). */
export const stalledSettingsSchema = z.object({
  /** Durée sans progression avant qu'un téléchargement soit « bloqué » (min). */
  thresholdMinutes: z.number().int().min(1).max(1440),
  /** Remplacement automatique (supprimer + liste noire + rechercher). */
  autoAction: z.boolean(),
  /** Délai supplémentaire, après le seuil, avant l'action automatique (min). */
  autoActionMinutes: z.number().int().min(15).max(1440),
});
export type StalledSettings = z.infer<typeof stalledSettingsSchema>;

export const DEFAULT_STALLED_SETTINGS: StalledSettings = {
  thresholdMinutes: 30,
  autoAction: false,
  autoActionMinutes: 60,
};

export const stalledSettingsSaveSchema = stalledSettingsSchema.partial();
export type StalledSettingsSave = z.infer<typeof stalledSettingsSaveSchema>;

/** Motif : torrent sans source ni progression, ou avertissement de la file *arr. */
export const STALLED_REASONS = ['no_peers', 'arr_warning'] as const;
export type StalledReason = (typeof STALLED_REASONS)[number];

export const stalledDownloadSchema = z.object({
  /** Clé stable (`torrent:<client>:<hash>` ou `arr:<service>:<slug>:<id>`). */
  key: z.string(),
  name: z.string(),
  reason: z.enum(STALLED_REASONS),
  /** Pourcentage téléchargé, `null` si inconnu. */
  progress: z.number().nullable(),
  /** Premier message d'avertissement de la file *arr. */
  message: z.string().nullable(),
  /** Client torrent qui porte le téléchargement. */
  client: torrentClientIdSchema.nullable(),
  /** Identifiant du téléchargement (empreinte du torrent), pour rapprocher les files. */
  downloadId: z.string().nullable(),
  /** Élément de la file Radarr/Sonarr/Lidarr/Chaptarr lié (supprimer + liste noire + rechercher). */
  arr: z
    .object({
      service: z.enum(['radarr', 'sonarr', 'lidarr', 'chaptarr']),
      slug: z.string(),
      instance: z.string(),
      queueId: z.number().int(),
    })
    .nullable(),
  /** Premier constat (le seuil part de là). */
  since: z.iso.datetime(),
  /** Action automatique prévue (option active et élément lié à une file *arr). */
  autoActionAt: z.iso.datetime().nullable(),
  /** Actions permises au compte. */
  actions: z.object({ retry: z.boolean(), remove: z.boolean(), ignore: z.boolean() }),
});
export type StalledDownload = z.infer<typeof stalledDownloadSchema>;

export const STALLED_ACTIONS = ['retry', 'remove', 'ignore'] as const;
export type StalledAction = (typeof STALLED_ACTIONS)[number];

export const stalledActionRequestSchema = z.object({ key: z.string().min(1).max(512) });
export const stalledActionResponseSchema = z.object({ ok: z.literal(true) });

/** `GET /api/admin/settings/stalled`. */
export const stalledSettingsResponseSchema = z.object({ settings: stalledSettingsSchema });
export type StalledSettingsResponse = z.infer<typeof stalledSettingsResponseSchema>;
