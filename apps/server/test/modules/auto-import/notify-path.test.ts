// SPDX-License-Identifier: AGPL-3.0-or-later
// Lien de la notification d'un import automatique (#488) : fiche de l'élément
// importé (film, série, album, livre), onglet Tâches faute de cible unique ;
// adresse publique (préfixe de chemin compris) suivie de la page.

import type { AutoImportFile, AutoImportItem } from '@hubarr/shared';
import { describe, expect, it } from 'vitest';
import type { InstanceRow } from '../../../src/modules/instances/instances';
import { clickUrl } from '../../../src/modules/notifications/notifier';
import {
  AUTO_IMPORT_TASKS_PATH,
  CHAPTARR_TARGET,
  importedItemPath,
  type AutoImportTarget,
} from '../../../src/modules/auto-import/service';

const row = (slug: string) => ({ slug }) as InstanceRow;

function file(targetId: number | null, imported = true): AutoImportFile {
  return {
    path: `/dl/${String(targetId)}.mkv`,
    name: `${String(targetId)}.mkv`,
    size: 1,
    import: imported,
    source: imported ? 'grab' : null,
    reason: imported ? null : 'no_match',
    rejections: [],
    target: targetId === null ? null : { id: targetId, title: 'Titre', year: 2026 },
    episodes: [],
  };
}

const item = (...files: AutoImportFile[]): AutoImportItem => ({
  downloadId: 'D',
  title: 'Release',
  message: null,
  files,
  imported: true,
});

describe('importedItemPath', () => {
  it('fiche de l’élément importé, selon le service', () => {
    const cases: [AutoImportTarget, string][] = [
      [{ service: 'radarr', row: row('films') }, '/medias/films/films/7'],
      [{ service: 'sonarr', row: row('series') }, '/medias/series/series/7'],
      [{ service: 'lidarr', row: row('musique') }, '/medias/musique/musique/albums/7'],
      [CHAPTARR_TARGET, '/livres/7'],
    ];
    for (const [target, path] of cases) {
      expect(importedItemPath(target, item(file(7), file(7)))).toBe(path);
    }
  });

  it('fichiers ignorés sans effet ; plusieurs cibles ou aucune : onglet Tâches', () => {
    const radarr: AutoImportTarget = { service: 'radarr', row: row('films') };
    expect(importedItemPath(radarr, item(file(7), file(9, false)))).toBe('/medias/films/films/7');
    expect(importedItemPath(radarr, item(file(7), file(9)))).toBe(AUTO_IMPORT_TASKS_PATH);
    expect(importedItemPath(radarr, item(file(null)))).toBe(AUTO_IMPORT_TASKS_PATH);
    expect(importedItemPath(radarr, item())).toBe(AUTO_IMPORT_TASKS_PATH);
  });
});

describe('clickUrl', () => {
  it('adresse publique, préfixe de chemin compris, suivie de la page de l’élément', () => {
    expect(clickUrl('https://hubarr.example.test/hubarr/', '/medias/series/series/4')).toBe(
      'https://hubarr.example.test/hubarr/medias/series/series/4',
    );
    expect(clickUrl('https://hubarr.example.test', '/livres/3')).toBe(
      'https://hubarr.example.test/livres/3',
    );
    expect(clickUrl('https://hubarr.example.test/hubarr', undefined)).toBe(
      'https://hubarr.example.test/hubarr/',
    );
    expect(clickUrl('', '/livres/3')).toBeUndefined();
  });
});
