// SPDX-License-Identifier: AGPL-3.0-or-later
// Réglages des fichiers orphelins (lot 16), dans la table `setting`
// (`orphans`) : correspondances de chemins et chemins ignorés. Lecture
// tolérante : un champ absent ou invalide reprend sa valeur par défaut.

import {
  DEFAULT_ORPHAN_SETTINGS,
  orphanSettingsSchema,
  type OrphanSettings,
  type OrphanSettingsSave,
} from '@hubarr/shared';
import type { DbExecutor } from '../../db/client';
import { getSetting, setSetting, SETTING_KEYS } from '../settings/settings';

export function readOrphanSettings(db: DbExecutor): OrphanSettings {
  const stored = getSetting(db, SETTING_KEYS.orphans);
  const raw = (typeof stored === 'object' && stored !== null ? stored : {}) as Record<
    string,
    unknown
  >;
  const settings = { ...DEFAULT_ORPHAN_SETTINGS };
  for (const key of Object.keys(settings) as (keyof OrphanSettings)[]) {
    const field = orphanSettingsSchema.shape[key].safeParse(raw[key]);
    if (field.success) Object.assign(settings, { [key]: field.data });
  }
  return settings;
}

export function saveOrphanSettings(db: DbExecutor, patch: OrphanSettingsSave): OrphanSettings {
  const next = { ...readOrphanSettings(db) };
  if (patch.pathMappings !== undefined) next.pathMappings = patch.pathMappings;
  if (patch.exclusions !== undefined) {
    // Une seule exclusion par clé.
    next.exclusions = [...new Map(patch.exclusions.map((item) => [item.key, item])).values()];
  }
  setSetting(db, SETTING_KEYS.orphans, next);
  return next;
}
