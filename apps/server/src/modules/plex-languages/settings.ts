// SPDX-License-Identifier: AGPL-3.0-or-later
// Réglages des langues automatiques (lot 17), dans la table `setting`
// (`plex_languages`), et dernières propagations (`plex_languages_history`).
// Lecture tolérante : un champ absent ou invalide reprend sa valeur par défaut.

import {
  DEFAULT_PLEX_LANGUAGE_SETTINGS,
  plexLanguageChangeSchema,
  plexLanguageSettingsSchema,
  type PlexLanguageChange,
  type PlexLanguageSettings,
  type PlexLanguageSettingsSave,
} from '@hubarr/shared';
import type { DbExecutor } from '../../db/client';
import { getSetting, setSetting, SETTING_KEYS } from '../settings/settings';

/** Propagations gardées. */
export const PLEX_LANGUAGE_HISTORY_LIMIT = 20;

export function readPlexLanguageSettings(db: DbExecutor): PlexLanguageSettings {
  const stored = getSetting(db, SETTING_KEYS.plexLanguages);
  const raw = (typeof stored === 'object' && stored !== null ? stored : {}) as Record<
    string,
    unknown
  >;
  const settings = { ...DEFAULT_PLEX_LANGUAGE_SETTINGS };
  for (const key of Object.keys(settings) as (keyof PlexLanguageSettings)[]) {
    const field = plexLanguageSettingsSchema.shape[key].safeParse(raw[key]);
    if (field.success) Object.assign(settings, { [key]: field.data });
  }
  return settings;
}

export function savePlexLanguageSettings(
  db: DbExecutor,
  patch: PlexLanguageSettingsSave,
): PlexLanguageSettings {
  const next = { ...readPlexLanguageSettings(db) };
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined) Object.assign(next, { [key]: value });
  }
  next.excludedUsers = [...new Set(next.excludedUsers)];
  setSetting(db, SETTING_KEYS.plexLanguages, next);
  return next;
}

export function readPlexLanguageHistory(db: DbExecutor): PlexLanguageChange[] {
  const stored = getSetting(db, SETTING_KEYS.plexLanguagesHistory);
  if (!Array.isArray(stored)) return [];
  return stored.flatMap((entry) => {
    const parsed = plexLanguageChangeSchema.safeParse(entry);
    return parsed.success ? [parsed.data] : [];
  });
}

export function recordPlexLanguageChange(db: DbExecutor, change: PlexLanguageChange): void {
  setSetting(
    db,
    SETTING_KEYS.plexLanguagesHistory,
    [change, ...readPlexLanguageHistory(db)].slice(0, PLEX_LANGUAGE_HISTORY_LIMIT),
  );
}
