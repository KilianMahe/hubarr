// SPDX-License-Identifier: AGPL-3.0-or-later
// Réglages des alertes de lecture, dans la table `setting` (`playback_alerts`).
// Lecture tolérante : un champ absent ou invalide reprend sa valeur par défaut.

import {
  DEFAULT_PLAYBACK_ALERT_SETTINGS,
  playbackAlertSettingsSchema,
  type PlaybackAlertSettings,
  type PlaybackAlertSettingsSave,
} from '@hubarr/shared';
import type { DbExecutor } from '../../db/client';
import { getSetting, setSetting, SETTING_KEYS } from '../settings/settings';

export function readPlaybackAlertSettings(db: DbExecutor): PlaybackAlertSettings {
  const stored = getSetting(db, SETTING_KEYS.playbackAlerts);
  const raw = (typeof stored === 'object' && stored !== null ? stored : {}) as Record<
    string,
    unknown
  >;
  const settings = { ...DEFAULT_PLAYBACK_ALERT_SETTINGS };
  for (const key of Object.keys(settings) as (keyof PlaybackAlertSettings)[]) {
    const field = playbackAlertSettingsSchema.shape[key].safeParse(raw[key]);
    if (field.success) Object.assign(settings, { [key]: field.data });
  }
  return settings;
}

export function savePlaybackAlertSettings(
  db: DbExecutor,
  patch: PlaybackAlertSettingsSave,
): PlaybackAlertSettings {
  const next = { ...readPlaybackAlertSettings(db) };
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined) Object.assign(next, { [key]: value });
  }
  setSetting(db, SETTING_KEYS.playbackAlerts, next);
  return next;
}

/** Au moins une règle active : sinon le sondeur ne lit rien. */
export function anyRuleEnabled(settings: PlaybackAlertSettings): boolean {
  return settings.transcodesEnabled || settings.bandwidthEnabled || settings.transcode4kEnabled;
}
