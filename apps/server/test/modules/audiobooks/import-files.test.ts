// SPDX-License-Identifier: AGPL-3.0-or-later
// Fichiers d'un téléchargement à importer dans BookOrbit (#511) : chemins du
// client convertis vers le conteneur Hubarr (et refus de ce qui en sort),
// choix des fichiers utiles, ordre et noms d'envoi d'un livre en plusieurs
// fichiers, contrôle de l'ordre de lecture rendu par BookOrbit.

import { describe, expect, it } from 'vitest';
import {
  containerPath,
  isDeclared,
  naturalOrder,
  planUploads,
  playOrderMatches,
  selectBookFiles,
} from '../../../src/modules/audiobooks/import-files';

const MAPPINGS = [
  { from: '/downloads', to: '/media/downloads' },
  { from: 'D:\\Torrents', to: '/media/windows' },
];
const ALL = ['m4b', 'm4a', 'mp3', 'flac', 'opus', 'ogg', 'epub', 'pdf', 'mobi'];

describe('chemin du client vers le conteneur', () => {
  it('remplace le préfixe de la correspondance, séparateurs Windows compris', () => {
    expect(containerPath('/downloads/audiobooks/Book', MAPPINGS)).toBe(
      '/media/downloads/audiobooks/Book',
    );
    expect(containerPath('/downloads', MAPPINGS)).toBe('/media/downloads');
    expect(containerPath('D:\\Torrents\\Livre\\01.mp3', MAPPINGS)).toBe(
      '/media/windows/Livre/01.mp3',
    );
  });

  it('refuse un chemin sans correspondance ou qui sort du dossier monté', () => {
    expect(containerPath('/other/Book', MAPPINGS)).toBeNull();
    expect(containerPath('/downloadsX/Book', MAPPINGS)).toBeNull();
    expect(containerPath('/downloads/../etc/passwd', MAPPINGS)).toBeNull();
    expect(containerPath('/downloads/a/../../../etc', MAPPINGS)).toBeNull();
  });

  it('ne déclare que les dossiers `to`', () => {
    expect(isDeclared('/media/downloads/a.m4b', MAPPINGS)).toBe(true);
    expect(isDeclared('/media/other/a.m4b', MAPPINGS)).toBe(false);
    expect(isDeclared('/data/hubarr.db', MAPPINGS)).toBe(false);
  });
});

describe('choix des fichiers', () => {
  it('garde le meilleur format audio présent, dans l’ordre naturel, sans les extraits', () => {
    expect(
      selectBookFiles(
        [
          '/d/Book/10 - Ten.mp3',
          '/d/Book/2 - Two.mp3',
          '/d/Book/1 - One.mp3',
          '/d/Book/sample.mp3',
          '/d/Book/cover.jpg',
          '/d/Book/Book.nfo',
        ],
        ALL,
      ),
    ).toEqual({
      kind: 'audio',
      format: 'mp3',
      files: ['/d/Book/1 - One.mp3', '/d/Book/2 - Two.mp3', '/d/Book/10 - Ten.mp3'],
    });
    expect(selectBookFiles(['/d/B/part1.mp3', '/d/B/Book.m4b', '/d/B/B.epub'], ALL)).toEqual({
      kind: 'audio',
      format: 'm4b',
      files: ['/d/B/Book.m4b'],
    });
  });

  it('prend sinon un seul livre numérique, et ignore les formats que BookOrbit refuse', () => {
    expect(selectBookFiles(['/d/B/Book.pdf', '/d/B/Book.epub'], ALL)).toEqual({
      kind: 'ebook',
      format: 'epub',
      files: ['/d/B/Book.epub'],
    });
    expect(selectBookFiles(['/d/B/Book.m4b', '/d/B/Book.pdf'], ['pdf'])).toEqual({
      kind: 'ebook',
      format: 'pdf',
      files: ['/d/B/Book.pdf'],
    });
  });

  it('signale les archives seules, ou l’absence de fichier utile', () => {
    expect(selectBookFiles(['/d/B/Book.rar', '/d/B/Book.r00', '/d/B/info.nfo'], ALL)).toEqual({
      kind: 'none',
      reason: 'archive',
    });
    expect(selectBookFiles(['/d/B/Book.nfo', '/d/B/sample.mp3'], ALL)).toEqual({
      kind: 'none',
      reason: 'no_files',
    });
    expect(selectBookFiles([], ALL)).toEqual({ kind: 'none', reason: 'no_files' });
  });
});

describe('ordre d’envoi', () => {
  it('un fichier garde son nom', () => {
    expect(planUploads(['/d/B/The Book.m4b'])).toEqual([
      { path: '/d/B/The Book.m4b', name: 'The Book.m4b' },
    ]);
  });

  it('plusieurs fichiers : la dernière partie d’abord, puis les autres numérotées', () => {
    expect(planUploads(['/d/B/Part 3.mp3', '/d/B/Part 1.mp3', '/d/B/Part 2.mp3'])).toEqual([
      { path: '/d/B/Part 3.mp3', name: 'Part 3.mp3' },
      { path: '/d/B/Part 1.mp3', name: '01 - Part 1.mp3' },
      { path: '/d/B/Part 2.mp3', name: '02 - Part 2.mp3' },
    ]);
  });

  it('numérote sur autant de chiffres qu’il en faut', () => {
    const files = Array.from({ length: 120 }, (_, i) => `/d/B/t${String(i + 1)}.mp3`);
    const plan = planUploads(files);
    expect(plan[0]?.path).toBe('/d/B/t120.mp3');
    expect(plan[1]?.name).toBe('001 - t1.mp3');
    expect(plan[119]?.name).toBe('119 - t119.mp3');
  });

  it('ordre naturel par chemin complet (CD1 avant CD2, 2 avant 10)', () => {
    expect(naturalOrder(['/b/CD2/01.mp3', '/b/CD10/01.mp3', '/b/CD1/02.mp3'])).toEqual([
      '/b/CD1/02.mp3',
      '/b/CD2/01.mp3',
      '/b/CD10/01.mp3',
    ]);
  });

  it('contrôle l’ordre de lecture rendu par BookOrbit', () => {
    const plan = planUploads(['/d/B/a.mp3', '/d/B/b.mp3', '/d/B/c.mp3']);
    expect(playOrderMatches(plan, ['01 - a.mp3', '02 - b.mp3', 'The Book.mp3'])).toBe(true);
    // Titre renommé commençant par un numéro de tome : intercalé.
    expect(playOrderMatches(plan, ['01 - a.mp3', '1. The Book.mp3', '02 - b.mp3'])).toBe(false);
    expect(playOrderMatches(plan, ['01 - a.mp3', 'The Book.mp3'])).toBe(false);
    expect(playOrderMatches(planUploads(['/d/B/a.m4b']), ['Whatever.m4b'])).toBe(true);
  });
});
