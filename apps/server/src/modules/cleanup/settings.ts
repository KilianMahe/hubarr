// SPDX-License-Identifier: AGPL-3.0-or-later
// Règles des suggestions de nettoyage, dans la table `setting` (`cleanup`).
// Lecture tolérante : un champ absent ou invalide reprend sa valeur par défaut.

import {
  DEFAULT_CLEANUP_SETTINGS,
  cleanupSettingsSchema,
  type CleanupSettings,
  type CleanupSettingsSave,
  type CleanupUser,
} from '@hubarr/shared';
import { isNotNull, or } from 'drizzle-orm';
import type { DbExecutor } from '../../db/client';
import { users } from '../../db/schema';
import { getSetting, setSetting, SETTING_KEYS } from '../settings/settings';

export function readCleanupSettings(db: DbExecutor): CleanupSettings {
  const stored = getSetting(db, SETTING_KEYS.cleanup);
  const raw = (typeof stored === 'object' && stored !== null ? stored : {}) as Record<
    string,
    unknown
  >;
  const settings = { ...DEFAULT_CLEANUP_SETTINGS };
  for (const key of Object.keys(settings) as (keyof CleanupSettings)[]) {
    const field = cleanupSettingsSchema.shape[key].safeParse(raw[key]);
    if (field.success) Object.assign(settings, { [key]: field.data });
  }
  return settings;
}

export function saveCleanupSettings(db: DbExecutor, patch: CleanupSettingsSave): CleanupSettings {
  const next = { ...readCleanupSettings(db) };
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined) Object.assign(next, { [key]: value });
  }
  if (patch.excludeTags !== undefined) {
    next.excludeTags = [...new Set(next.excludeTags.map((tag) => tag.trim()))];
  }
  next.watchedByAllUserIds = [...new Set(next.watchedByAllUserIds)];
  setSetting(db, SETTING_KEYS.cleanup, next);
  return next;
}

/** Nom affiché d'un compte (repli sur l'adresse). */
export function accountName(row: { displayName: string | null; email: string }): string {
  const name = row.displayName?.trim() ?? '';
  return name === '' ? row.email : name;
}

/** Comptes reliés à Plex ou à Tracearr, proposés pour « vu par tous ». */
export function cleanupUsers(db: DbExecutor): CleanupUser[] {
  return db
    .select({
      id: users.id,
      displayName: users.displayName,
      email: users.email,
      plexId: users.plexId,
      tracearrUserId: users.tracearrUserId,
    })
    .from(users)
    .where(or(isNotNull(users.plexId), isNotNull(users.tracearrUserId)))
    .all()
    .map((row) => ({
      id: row.id,
      displayName: accountName(row),
      plex: row.plexId !== null,
      tracearr: row.tracearrUserId !== null,
    }))
    .sort((a, b) => a.displayName.localeCompare(b.displayName));
}
