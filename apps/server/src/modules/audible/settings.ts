// SPDX-License-Identifier: AGPL-3.0-or-later
// Réglages du service Audible (#459), réglage `audible` : marché proposé par
// défaut à la recherche et heures entre deux relevés. Lecture tolérante : une
// valeur inconnue reprend sa valeur par défaut.

import {
  DEFAULT_AUDIBLE_SETTINGS,
  audibleCheckIntervalSchema,
  audibleMarketSchema,
  type AudibleSettings,
} from '@hubarr/shared';
import { z } from 'zod';
import type { DbExecutor } from '../../db/client';
import { getSetting, setSetting, SETTING_KEYS } from '../settings/settings';

const storedSchema = z.object({
  market: audibleMarketSchema.catch(DEFAULT_AUDIBLE_SETTINGS.market),
  intervalHours: audibleCheckIntervalSchema.catch(DEFAULT_AUDIBLE_SETTINGS.intervalHours),
});

export function readAudibleSettings(db: DbExecutor): AudibleSettings {
  const parsed = storedSchema.safeParse(getSetting(db, SETTING_KEYS.audible) ?? {});
  return parsed.success ? parsed.data : { ...DEFAULT_AUDIBLE_SETTINGS };
}

/** Enregistre les champs donnés ; renvoie les réglages complets. */
export function saveAudibleSettings(
  db: DbExecutor,
  patch: { [K in keyof AudibleSettings]?: AudibleSettings[K] | undefined },
): AudibleSettings {
  const current = readAudibleSettings(db);
  const next: AudibleSettings = {
    market: patch.market ?? current.market,
    intervalHours: patch.intervalHours ?? current.intervalHours,
  };
  setSetting(db, SETTING_KEYS.audible, next);
  return next;
}
