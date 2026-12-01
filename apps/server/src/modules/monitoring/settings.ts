// SPDX-License-Identifier: AGPL-3.0-or-later
// Réglages du monitoring, dans la table `setting` (`monitoring`). Lecture
// tolérante : un champ absent ou invalide reprend sa valeur par défaut.

import {
  DEFAULT_MONITORING_SETTINGS,
  monitoringSettingsSchema,
  type MonitoringSettings,
  type MonitoringSettingsSave,
} from '@hubarr/shared';
import type { DbExecutor } from '../../db/client';
import { getSetting, setSetting, SETTING_KEYS } from '../settings/settings';

export function readMonitoringSettings(db: DbExecutor): MonitoringSettings {
  const stored = getSetting(db, SETTING_KEYS.monitoring);
  const raw = typeof stored === 'object' && stored !== null ? stored : {};
  const settings = { ...DEFAULT_MONITORING_SETTINGS };
  for (const key of Object.keys(settings) as (keyof MonitoringSettings)[]) {
    const field = monitoringSettingsSchema.shape[key].safeParse(
      (raw as Record<string, unknown>)[key],
    );
    if (field.success) Object.assign(settings, { [key]: field.data });
  }
  return settings;
}

export function saveMonitoringSettings(
  db: DbExecutor,
  patch: MonitoringSettingsSave,
): MonitoringSettings {
  const next = { ...readMonitoringSettings(db) };
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined) Object.assign(next, { [key]: value });
  }
  setSetting(db, SETTING_KEYS.monitoring, next);
  return next;
}
