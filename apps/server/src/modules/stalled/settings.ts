// SPDX-License-Identifier: AGPL-3.0-or-later
// Réglages des téléchargements bloqués, dans la table `setting` (`stalled`).
// Lecture tolérante : un champ absent ou invalide reprend sa valeur par défaut.

import {
  DEFAULT_STALLED_SETTINGS,
  stalledSettingsSchema,
  type StalledSettings,
  type StalledSettingsSave,
} from '@hubarr/shared';
import type { DbExecutor } from '../../db/client';
import { getSetting, setSetting, SETTING_KEYS } from '../settings/settings';

export function readStalledSettings(db: DbExecutor): StalledSettings {
  const stored = getSetting(db, SETTING_KEYS.stalled);
  const raw = (typeof stored === 'object' && stored !== null ? stored : {}) as Record<
    string,
    unknown
  >;
  const settings = { ...DEFAULT_STALLED_SETTINGS };
  for (const key of Object.keys(settings) as (keyof StalledSettings)[]) {
    const field = stalledSettingsSchema.shape[key].safeParse(raw[key]);
    if (field.success) Object.assign(settings, { [key]: field.data });
  }
  return settings;
}

export function saveStalledSettings(db: DbExecutor, patch: StalledSettingsSave): StalledSettings {
  const next = { ...readStalledSettings(db) };
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined) Object.assign(next, { [key]: value });
  }
  setSetting(db, SETTING_KEYS.stalled, next);
  return next;
}
