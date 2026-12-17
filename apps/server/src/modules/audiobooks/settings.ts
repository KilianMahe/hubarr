// SPDX-License-Identifier: AGPL-3.0-or-later
// Réglages de la chaîne « Livres audio » (#510, import #511), réglage `audiobooks` : lecture
// tolérante, champ par champ (une valeur inconnue reprend sa valeur par
// défaut), et enregistrement des seuls champs donnés.

import {
  DEFAULT_AUDIOBOOK_SETTINGS,
  audiobookSettingsSchema,
  type AudiobookSettings,
} from '@hubarr/shared';
import { z } from 'zod';
import type { DbExecutor } from '../../db/client';
import { getSetting, setSetting, SETTING_KEYS } from '../settings/settings';

const fields = audiobookSettingsSchema.shape;
const storedSchema = z.object({
  enabled: fields.enabled.catch(DEFAULT_AUDIOBOOK_SETTINGS.enabled),
  tagId: fields.tagId.catch(DEFAULT_AUDIOBOOK_SETTINGS.tagId),
  client: fields.client.catch(DEFAULT_AUDIOBOOK_SETTINGS.client),
  category: fields.category.catch(DEFAULT_AUDIOBOOK_SETTINGS.category),
  categories: fields.categories.catch([...DEFAULT_AUDIOBOOK_SETTINGS.categories]),
  languages: fields.languages.catch([...DEFAULT_AUDIOBOOK_SETTINGS.languages]),
  bookorbitLibraryId: fields.bookorbitLibraryId.catch(null),
  bookorbitFolderId: fields.bookorbitFolderId.catch(null),
  pathMappings: fields.pathMappings.catch([]),
});

export function readAudiobookSettings(db: DbExecutor): AudiobookSettings {
  const parsed = storedSchema.safeParse(getSetting(db, SETTING_KEYS.audiobooks) ?? {});
  return parsed.success
    ? parsed.data
    : {
        ...DEFAULT_AUDIOBOOK_SETTINGS,
        categories: [...DEFAULT_AUDIOBOOK_SETTINGS.categories],
        languages: [],
        pathMappings: [],
      };
}

/** Enregistre les champs donnés ; renvoie les réglages complets. */
export function saveAudiobookSettings(
  db: DbExecutor,
  patch: { [K in keyof AudiobookSettings]?: AudiobookSettings[K] | undefined },
): AudiobookSettings {
  const current = readAudiobookSettings(db);
  const next: AudiobookSettings = {
    enabled: patch.enabled ?? current.enabled,
    tagId: patch.tagId === undefined ? current.tagId : patch.tagId,
    client: patch.client === undefined ? current.client : patch.client,
    category: patch.category ?? current.category,
    categories: [...new Set(patch.categories ?? current.categories)],
    languages: [...new Set(patch.languages ?? current.languages)],
    bookorbitLibraryId:
      patch.bookorbitLibraryId === undefined
        ? current.bookorbitLibraryId
        : patch.bookorbitLibraryId,
    // Le dossier suit la bibliothèque : changer de bibliothèque sans dossier l'efface.
    bookorbitFolderId:
      patch.bookorbitFolderId !== undefined
        ? patch.bookorbitFolderId
        : patch.bookorbitLibraryId !== undefined &&
            patch.bookorbitLibraryId !== current.bookorbitLibraryId
          ? null
          : current.bookorbitFolderId,
    pathMappings: patch.pathMappings ?? current.pathMappings,
  };
  setSetting(db, SETTING_KEYS.audiobooks, next);
  return next;
}
