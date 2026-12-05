// SPDX-License-Identifier: AGPL-3.0-or-later
// Fichiers sur disque du faux Lidarr (fichiers orphelins, lot 35c) :
// l'explorateur `/api/v1/filesystem` montre `/music`, un dossier par artiste,
// un dossier par album (`Titre (année)`) avec ses pistes suivies et sa
// pochette, plus deux orphelins : une piste non suivie dans « Brise-Lames »
// (que Lidarr identifie : import du lot 35d) et un dossier d'artiste inconnu.

import { file, folder, listing } from '../media-files';
import type { MockAlbum, MockArtist, MockTrackFile } from './fixtures';

const MIB = 1_048_576;
export const UNKNOWN_ARTIST = '/music/Artiste inconnu';
export const UNKNOWN_TRACK = `${UNKNOWN_ARTIST}/Démo.mp3`;
/** Album qui contient la piste non suivie, et la piste que Lidarr y reconnaît. */
export const BONUS_ALBUM_ID = 12;
export const BONUS_TRACK_ID = 107;

export interface MusicDisk {
  artists: readonly MockArtist[];
  albums: readonly MockAlbum[];
  files: readonly MockTrackFile[];
  /** Piste non suivie importée par Lidarr (lot 35d) : elle quitte son dossier. */
  bonusImported?: boolean;
}

export const albumFolder = (artist: MockArtist, album: MockAlbum): string =>
  `${artist.path}/${album.title} (${album.releaseDate.slice(0, 4)})`;

/** Chemin d'une piste suivie, `null` si son album ou son artiste n'existe plus. */
export function trackFilePath(disk: MusicDisk, track: MockTrackFile): string | null {
  const album = disk.albums.find((item) => item.id === track.albumId);
  const artist = disk.artists.find((item) => item.id === track.artistId);
  if (album === undefined || artist === undefined) return null;
  return `${albumFolder(artist, album)}/${String(track.id).padStart(2, '0')}.flac`;
}

/** Chemin de la piste non suivie, `null` si son album n'existe plus. */
export function bonusPath(disk: MusicDisk): string | null {
  const album = disk.albums.find((item) => item.id === BONUS_ALBUM_ID);
  const artist = disk.artists.find((item) => item.id === album?.artistId);
  return album === undefined || artist === undefined
    ? null
    : `${albumFolder(artist, album)}/99 - Bonus non suivi.flac`;
}

export function musicFilesystem(disk: MusicDisk, path: string, includeFiles: boolean) {
  if (path === '/') return listing(path, [folder('/music')], includeFiles);
  if (path === '/music') {
    return listing(
      path,
      [...disk.artists.map((artist) => folder(artist.path)), folder(UNKNOWN_ARTIST)],
      includeFiles,
    );
  }
  if (path === UNKNOWN_ARTIST) {
    return listing(path, [file(UNKNOWN_TRACK, 8 * MIB)], includeFiles);
  }
  const artist = disk.artists.find((item) => item.path === path);
  if (artist !== undefined) {
    const albums = disk.albums.filter(
      (album) =>
        album.artistId === artist.id && disk.files.some((track) => track.albumId === album.id),
    );
    return listing(
      path,
      albums.map((album) => folder(albumFolder(artist, album))),
      includeFiles,
    );
  }
  for (const owner of disk.artists) {
    const albums = disk.albums.filter((album) => album.artistId === owner.id);
    const album = albums.find((item) => albumFolder(owner, item) === path);
    if (album === undefined) continue;
    const tracks = disk.files
      .filter((track) => track.albumId === album.id)
      .flatMap((track) => {
        const trackPath = trackFilePath(disk, track);
        return trackPath === null ? [] : [file(trackPath, track.size)];
      });
    const entries = [...tracks, file(`${path}/cover.jpg`, 300_000)];
    const bonus = bonusPath(disk);
    if (album.id === BONUS_ALBUM_ID && bonus !== null && disk.bonusImported !== true) {
      entries.push(file(bonus, 40 * MIB));
    }
    return listing(path, entries, includeFiles);
  }
  return listing(path, [], includeFiles);
}
