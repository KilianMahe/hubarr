// SPDX-License-Identifier: AGPL-3.0-or-later
// Import automatique (lot 12) : libellés de la fenêtre d'aperçu d'une instance, en
// fonctions pures (testées seules).

import type { AutoImportFile, AutoImportInstance, AutoImportItem } from '@hubarr/shared';

const pad = (value: number): string => String(value).padStart(2, '0');

/**
 * Film, album ou livre (« Titre (année) », Lidarr : « Artiste — Album (année) »,
 * Chaptarr : « Auteur — Livre (année) ») ou
 * série et épisodes (« Titre · S01E02, S01E03 ») d'un fichier.
 */
export function autoImportFileLabel(
  file: AutoImportFile,
  kind: AutoImportInstance['service'],
): string | null {
  if (file.target === null) return null;
  const { title, year } = file.target;
  if (kind !== 'sonarr') return year === null ? title : `${title} (${String(year)})`;
  const episodes = file.episodes
    .map((episode) => `S${pad(episode.seasonNumber)}E${pad(episode.episodeNumber)}`)
    .join(', ');
  return episodes === '' ? title : `${title} · ${episodes}`;
}

/** État affiché d'un téléchargement : clé i18n (sous la page) et couleur de la puce. */
export function autoImportStatus(item: AutoImportItem): {
  key: 'imported' | 'import_failed' | 'will_import' | 'skipped';
  color: 'success' | 'error' | undefined;
} {
  if (item.imported === true) return { key: 'imported', color: 'success' };
  if (item.imported === false) return { key: 'import_failed', color: 'error' };
  return item.files.some((file) => file.import)
    ? { key: 'will_import', color: 'success' }
    : { key: 'skipped', color: undefined };
}
