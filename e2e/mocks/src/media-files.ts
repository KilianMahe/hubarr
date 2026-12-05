// SPDX-License-Identifier: AGPL-3.0-or-later
// Fichiers sur disque des faux Radarr, Sonarr et Plex (fichiers orphelins,
// lot 16) : l'explorateur `/api/v3/filesystem` montre les dossiers des titres
// et leurs fichiers suivis, plus quelques orphelins (dossier inconnu, fichier
// posé à la racine, vidéo d'essai, sous-titre isolé, dossier de saison vide) ;
// Plex voit les mêmes vidéos sous `/data`, sauf le dernier film téléchargé.

import type { MockMovie } from './radarr/fixtures';
import { seedMovies } from './radarr/fixtures';
import type { MockEpisodeFile, MockSeries } from './sonarr/fixtures';
import { seedLibrary } from './sonarr/fixtures';

const MIB = 1_048_576;
const GIB = 1_073_741_824;
const MODIFIED = '2025-06-01T10:00:00Z';

interface FsEntry {
  type: 'folder' | 'file';
  name: string;
  path: string;
  extension?: string;
  size: number;
  lastModified: string;
}

const baseName = (path: string) => path.slice(path.lastIndexOf('/') + 1);
export const folder = (path: string): FsEntry => ({
  type: 'folder',
  name: baseName(path),
  path: `${path}/`,
  size: 0,
  lastModified: MODIFIED,
});
export const file = (path: string, size: number): FsEntry => {
  const name = baseName(path);
  return {
    type: 'file',
    name,
    path,
    extension: name.slice(name.lastIndexOf('.')),
    size,
    lastModified: MODIFIED,
  };
};

/** Réponse de `/api/v3/filesystem` : dossiers, et fichiers si demandés. */
export function listing(path: string, entries: FsEntry[], includeFiles: boolean) {
  const parent = path === '/' ? null : path.slice(0, path.lastIndexOf('/')) || '/';
  return {
    parent,
    directories: entries.filter((entry) => entry.type === 'folder'),
    files: includeFiles ? entries.filter((entry) => entry.type === 'file') : [],
  };
}

/** Normalise le chemin demandé (`/movies/` → `/movies`). */
export function requestedPath(raw: string | undefined): string {
  const path = (raw ?? '/').replace(/\/+$/, '');
  return path === '' ? '/' : path;
}

const UNKNOWN_MOVIE = '/movies/Sans titre (2019)';

export function radarrFilesystem(
  path: string,
  movies: readonly MockMovie[],
  includeFiles: boolean,
) {
  if (path === '/') return listing(path, [folder('/movies')], includeFiles);
  if (path === '/movies') {
    return listing(
      path,
      [
        ...movies.map((movie) => folder(movie.path)),
        folder(UNKNOWN_MOVIE),
        file('/movies/notes.txt', 2_048),
      ],
      includeFiles,
    );
  }
  if (path === UNKNOWN_MOVIE) {
    return listing(path, [file(`${UNKNOWN_MOVIE}/Sans titre (2019).mkv`, 6 * GIB)], includeFiles);
  }
  const index = movies.findIndex((movie) => movie.path === path);
  const movie = movies[index];
  if (movie === undefined) return listing(path, [], includeFiles);
  const tracked = typeof movie.movieFile?.path === 'string' ? movie.movieFile.path : null;
  const entries = tracked === null ? [] : [file(tracked, 8 * GIB)];
  // Premier film : une vidéo d'essai et un sous-titre sans vidéo.
  if (index === 0) {
    entries.push(file(`${path}/${movie.title}.sample.mkv`, 120 * MIB));
    entries.push(file(`${path}/Ancienne version.fr.srt`, 80_000));
  }
  return listing(path, entries, includeFiles);
}

export function sonarrFilesystem(
  path: string,
  series: readonly MockSeries[],
  files: readonly MockEpisodeFile[],
  includeFiles: boolean,
) {
  if (path === '/') return listing(path, [folder('/tv')], includeFiles);
  if (path === '/tv')
    return listing(
      path,
      series.map((item) => folder(item.path)),
      includeFiles,
    );
  const show = series.find((item) => item.path === path);
  if (show !== undefined) {
    const seasons = new Set(
      files
        .filter((item) => item.seriesId === show.id)
        .map((item) => item.path.slice(0, item.path.lastIndexOf('/'))),
    );
    const entries = [...seasons].sort().map(folder);
    // Première série : un dossier de saison vide.
    if (show.id === series[0]?.id) entries.push(folder(`${path}/Season 99`));
    return listing(path, entries, includeFiles);
  }
  const inFolder = files.filter((item) => item.path.slice(0, item.path.lastIndexOf('/')) === path);
  return listing(
    path,
    inFolder.map((item) => file(item.path, item.size)),
    includeFiles,
  );
}

/**
 * Fichiers vus par le faux Plex (`Media[].Part[].file`), sous `/data` : films
 * téléchargés sauf le dernier, tous les épisodes.
 */
export function plexMediaRows(type: 'movie' | 'show'): Record<string, unknown>[] {
  const paths =
    type === 'movie'
      ? seedMovies()
          .flatMap((movie) =>
            typeof movie.movieFile?.path === 'string' ? [movie.movieFile.path] : [],
          )
          .slice(0, -1)
      : seedLibrary().files.map((item) => item.path);
  return paths.map((path) => ({ Media: [{ Part: [{ file: `/data${path}` }] }] }));
}

/** Films et épisodes vus par le faux Emby (`Path`), sous `/media` : tous. */
export function embyMediaItems(): { Path: string }[] {
  return [
    ...seedMovies().flatMap((movie) =>
      typeof movie.movieFile?.path === 'string' ? [movie.movieFile.path] : [],
    ),
    ...seedLibrary().files.map((item) => item.path),
  ].map((path) => ({ Path: `/media${path}` }));
}
