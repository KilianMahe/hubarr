// SPDX-License-Identifier: AGPL-3.0-or-later
// Import automatique (lot 12) : libellés de la page d'une instance.

import type { AutoImportFile, AutoImportItem } from '@hubarr/shared';
import { describe, expect, it } from 'vitest';
import { autoImportFileLabel, autoImportStatus } from '../src/features/settings/auto-import';

const file = (overrides: Partial<AutoImportFile> = {}): AutoImportFile => ({
  path: '/dl/a.mkv',
  name: 'a.mkv',
  size: 1,
  import: true,
  source: 'grab',
  reason: null,
  rejections: [],
  target: { id: 1, title: 'Brise-Glace', year: 2022 },
  episodes: [],
  ...overrides,
});

const item = (files: AutoImportFile[], imported: boolean | null = null): AutoImportItem => ({
  downloadId: 'H',
  title: 'Release',
  message: null,
  files,
  imported,
});

describe('import automatique', () => {
  it('libellé du film ou de la série et de ses épisodes', () => {
    expect(autoImportFileLabel(file(), 'radarr')).toBe('Brise-Glace (2022)');
    // Lidarr (lot 35d) : « Artiste — Album (année) ».
    expect(
      autoImportFileLabel(
        file({ target: { id: 5, title: 'Artiste — Album', year: 2026 } }),
        'lidarr',
      ),
    ).toBe('Artiste — Album (2026)');
    // Chaptarr (lot 36d) : « Auteur — Livre (année) ».
    expect(
      autoImportFileLabel(
        file({ target: { id: 13, title: 'Autrice — Livre', year: 2026 } }),
        'chaptarr',
      ),
    ).toBe('Autrice — Livre (2026)');
    expect(autoImportFileLabel(file({ target: { id: 1, title: 'X', year: null } }), 'radarr')).toBe(
      'X',
    );
    expect(
      autoImportFileLabel(
        file({
          target: { id: 4, title: 'Brume', year: 2016 },
          episodes: [
            { id: 41, seasonNumber: 1, episodeNumber: 1 },
            { id: 42, seasonNumber: 1, episodeNumber: 12 },
          ],
        }),
        'sonarr',
      ),
    ).toBe('Brume · S01E01, S01E12');
    expect(autoImportFileLabel(file({ target: null }), 'radarr')).toBeNull();
  });

  it('état : import lancé ou refusé, sinon ce que ferait un passage', () => {
    expect(autoImportStatus(item([file()], true))).toEqual({ key: 'imported', color: 'success' });
    expect(autoImportStatus(item([file()], false))).toEqual({
      key: 'import_failed',
      color: 'error',
    });
    expect(autoImportStatus(item([file()]))).toEqual({ key: 'will_import', color: 'success' });
    expect(autoImportStatus(item([file({ import: false, reason: 'sample' })]))).toEqual({
      key: 'skipped',
      color: undefined,
    });
  });
});
