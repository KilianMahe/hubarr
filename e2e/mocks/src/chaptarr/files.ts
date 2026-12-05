// SPDX-License-Identifier: AGPL-3.0-or-later
// Fichiers sur disque du faux Chaptarr (fichiers orphelins, lot 36c) :
// l'explorateur `/api/v1/filesystem` montre `/books` et `/audiobooks`, les
// fichiers suivis de chaque livre (avec leur couverture et `metadata.opf`),
// plus deux orphelins : une édition MOBI non suivie à côté d'un EPUB suivi
// (que Chaptarr identifie, et que son import manuel suit ensuite, lot 36d), et
// le dossier d'un auteur inconnu de Chaptarr.

import { file, folder, listing } from '../media-files';
import type { MockBookFile } from './fixtures';

const MIB = 1_048_576;
export const ROOTS = ['/books', '/audiobooks'] as const;
export const UNKNOWN_AUTHOR = '/books/Auteur inconnu';
/** Édition non suivie, dans le dossier d'un livre suivi. */
export const UNTRACKED_BOOK =
  '/books/Adèle Marronnier/Les Marées de septembre/Les Marées de septembre.mobi';

const parentOf = (path: string): string => path.slice(0, path.lastIndexOf('/')) || '/';

/** Fichiers présents : suivis, annexes de chaque dossier de livre, orphelins. */
function diskFiles(files: readonly MockBookFile[]): { path: string; size: number }[] {
  const tracked = files.map((item) => ({ path: item.path, size: item.size }));
  const untracked = files.some((item) => item.path === UNTRACKED_BOOK)
    ? []
    : [{ path: UNTRACKED_BOOK, size: 2 * MIB }];
  const annexes = [...new Set(files.map((item) => parentOf(item.path)))].map((dir) => ({
    path: `${dir}/cover.jpg`,
    size: 120_000,
  }));
  return [
    ...tracked,
    ...annexes,
    ...untracked,
    { path: `${UNKNOWN_AUTHOR}/Carnet perdu.epub`, size: 3 * MIB },
  ];
}

/** Contenu d'un dossier : sous-dossiers et fichiers directs. */
export function bookFilesystem(
  files: readonly MockBookFile[],
  path: string,
  includeFiles: boolean,
) {
  if (path === '/') return listing(path, ROOTS.map(folder), includeFiles);
  const present = diskFiles(files);
  const prefix = `${path}/`;
  const folders = new Set<string>();
  const direct: { path: string; size: number }[] = [];
  for (const item of present) {
    if (!item.path.startsWith(prefix)) continue;
    const rest = item.path.slice(prefix.length);
    const slash = rest.indexOf('/');
    if (slash < 0) direct.push(item);
    else folders.add(`${path}/${rest.slice(0, slash)}`);
  }
  return listing(
    path,
    [...[...folders].sort().map(folder), ...direct.map((item) => file(item.path, item.size))],
    includeFiles,
  );
}
