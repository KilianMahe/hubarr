// SPDX-License-Identifier: AGPL-3.0-or-later
// Classement des fichiers orphelins (lot 16), sans appel réseau : à partir de
// l'arborescence lue par l'explorateur de Radarr/Sonarr, des vidéos qu'ils
// suivent et des fichiers des serveurs média (chemins déjà ramenés côté
// Radarr/Sonarr).
//
// - Dossier inconnu de Radarr/Sonarr (à la racine) : une seule entrée, vidéos
//   comprises (`untracked`), sinon annexes (`extra`) ou autres (`other`), ou
//   dossier vide (`empty_folder`).
// - Dossier d'un film ou d'une série : chaque vidéo non suivie (`untracked`),
//   sauf les bonus au format Plex (`Trailers/`, `-trailer`…) ; chaque vidéo
//   suivie absente d'un serveur média qui couvre son dossier
//   (`not_in_media_server`) ; chaque annexe sans vidéo (`extra`) ; chaque autre
//   fichier (`other`) ; chaque sous-dossier vide (`empty_folder`). Le dossier
//   d'un titre lui-même vide n'est pas signalé (film encore manquant).
// - Fichiers cachés (`.xxx`), `Thumbs.db` et `desktop.ini` : ignorés.
//
// Lidarr (lot 35c) : mêmes règles, avec les fichiers audio pour médias (pistes
// suivies par l'artiste), les paroles `.lrc` pour sous-titres, les images,
// `.cue`, `.log` et listes de lecture pour annexes, sans bonus Plex.
// Chaptarr (lot 36c) : livres numériques et fichiers audio (livres audio) pour
// médias (fichiers suivis par l'auteur), `.opf`, images, `.cue` et listes de
// lecture pour annexes, sans sous-titres ni bonus Plex.

import type { MediaServer, OrphanEntry, OrphanKind, OrphanService } from '@hubarr/shared';
import { isUnder, normalizePath, relativeTo } from './paths';

export interface ScannedFile {
  name: string;
  path: string;
  size: number;
  modifiedAt: string | null;
}

export interface ScannedFolder {
  name: string;
  path: string;
  modifiedAt: string | null;
  files: ScannedFile[];
  folders: ScannedFolder[];
}

/** Fichiers d'un serveur média qui couvrent des dossiers (chemins côté Radarr/Sonarr). */
export interface MediaCoverage {
  server: MediaServer;
  roots: string[];
  files: ReadonlySet<string>;
}

export const VIDEO_EXTENSIONS = new Set([
  '3gp', 'avi', 'divx', 'flv', 'iso', 'm2ts', 'm4v', 'mkv', 'mov', 'mp4', 'mpeg', 'mpg', 'mts',
  'ogm', 'rmvb', 'strm', 'ts', 'vob', 'webm', 'wmv',
]); // prettier-ignore

const SUBTITLE_EXTENSIONS = new Set([
  'ass', 'idx', 'smi', 'srt', 'ssa', 'sub', 'sup', 'ttml', 'vtt',
]); // prettier-ignore

/** Métadonnées d'un dossier (images, `.nfo`, thème musical). */
const METADATA_EXTENSIONS = new Set([
  'gif',
  'jpeg',
  'jpg',
  'mp3',
  'nfo',
  'png',
  'tbn',
  'webp',
  'xml',
]);

export const AUDIO_EXTENSIONS = new Set([
  'aac', 'aif', 'aiff', 'alac', 'ape', 'dff', 'dsf', 'flac', 'm4a', 'm4b', 'mka', 'mp2', 'mp3',
  'mpc', 'oga', 'ogg', 'opus', 'wav', 'wma', 'wv',
]); // prettier-ignore

/** Annexes d'un album : pochettes, feuilles de pistes, journaux d'extraction, listes de lecture. */
const MUSIC_METADATA_EXTENSIONS = new Set([
  'cue', 'gif', 'jpeg', 'jpg', 'log', 'm3u', 'm3u8', 'nfo', 'png', 'webp', 'xml',
]); // prettier-ignore

/** Extensions propres à un service : médias, sous-titres (ou paroles), annexes. */
interface FileProfile {
  media: ReadonlySet<string>;
  subtitles: ReadonlySet<string>;
  metadata: ReadonlySet<string>;
  /** Bonus au format Plex (films et séries). */
  plexExtras: boolean;
}

const VIDEO_PROFILE: FileProfile = {
  media: VIDEO_EXTENSIONS,
  subtitles: SUBTITLE_EXTENSIONS,
  metadata: METADATA_EXTENSIONS,
  plexExtras: true,
};
const MUSIC_PROFILE: FileProfile = {
  media: AUDIO_EXTENSIONS,
  subtitles: new Set(['lrc']),
  metadata: MUSIC_METADATA_EXTENSIONS,
  plexExtras: false,
};

/** Livres numériques (Chaptarr, lot 36c). */
export const EBOOK_EXTENSIONS = new Set([
  'azw', 'azw3', 'cb7', 'cbr', 'cbz', 'djvu', 'epub', 'fb2', 'kfx', 'lit', 'mobi', 'pdf',
]); // prettier-ignore

/** Annexes d'un livre : métadonnées Calibre (`.opf`), couvertures, feuilles de chapitres. */
const BOOK_METADATA_EXTENSIONS = new Set([
  'cue', 'gif', 'jpeg', 'jpg', 'json', 'm3u', 'm3u8', 'nfo', 'opf', 'png', 'webp', 'xml',
]); // prettier-ignore

const BOOK_PROFILE: FileProfile = {
  media: new Set([...EBOOK_EXTENSIONS, ...AUDIO_EXTENSIONS]),
  subtitles: new Set(),
  metadata: BOOK_METADATA_EXTENSIONS,
  plexExtras: false,
};

const PROFILES: Record<OrphanService, FileProfile> = {
  radarr: VIDEO_PROFILE,
  sonarr: VIDEO_PROFILE,
  lidarr: MUSIC_PROFILE,
  chaptarr: BOOK_PROFILE,
};
const profileOf = (service: OrphanService): FileProfile => PROFILES[service];

const IGNORED_NAMES = new Set(['thumbs.db', 'desktop.ini']);

/** Dossiers de bonus reconnus par Plex. */
const EXTRA_FOLDERS = new Set([
  'behind the scenes',
  'deleted scenes',
  'extras',
  'featurettes',
  'interviews',
  'other',
  'scenes',
  'shorts',
  'trailers',
]);
const EXTRA_SUFFIX =
  /-(behindthescenes|deleted|extra|featurette|interview|other|scene|short|trailer)$/i;
const SUBTITLE_FOLDERS = new Set(['subs', 'subtitles', 'sub', 'subtitle']);

export function extensionOf(name: string): string {
  const index = name.lastIndexOf('.');
  return index <= 0 ? '' : name.slice(index + 1).toLowerCase();
}

function stemOf(name: string): string {
  const index = name.lastIndexOf('.');
  return index <= 0 ? name : name.slice(0, index);
}

export function isIgnored(name: string): boolean {
  return name.startsWith('.') || IGNORED_NAMES.has(name.toLowerCase());
}

/** Fichier média du service : vidéo (Radarr, Sonarr), piste audio (Lidarr), livre (Chaptarr). */
export function isMediaFile(name: string, service: OrphanService): boolean {
  return profileOf(service).media.has(extensionOf(name));
}

function isAnnex(name: string, service: OrphanService): boolean {
  const extension = extensionOf(name);
  const profile = profileOf(service);
  return profile.subtitles.has(extension) || profile.metadata.has(extension);
}

/** Bonus au format Plex : dans un dossier de bonus ou suffixe `-trailer`… */
function isPlexExtra(name: string, folders: readonly string[]): boolean {
  return (
    folders.some((folder) => EXTRA_FOLDERS.has(folder.toLowerCase())) ||
    EXTRA_SUFFIX.test(stemOf(name))
  );
}

/** Fichiers (non ignorés) d'un dossier et de ses sous-dossiers. */
function allFiles(folder: ScannedFolder): ScannedFile[] {
  return [
    ...folder.files.filter((file) => !isIgnored(file.name)),
    ...folder.folders.flatMap(allFiles),
  ];
}

export interface ClassifyContext {
  service: OrphanService;
  slug: string;
  instance: string;
  /** Dossier racine (normalisé). */
  root: string;
  media: readonly MediaCoverage[];
}

/** Présence d'une vidéo sur les serveurs média qui couvrent son dossier. */
export function mediaPresence(
  path: string,
  media: readonly MediaCoverage[],
): { inMediaServer: boolean | null; missingFrom: MediaServer[] } {
  const covering = media.filter((server) => server.roots.some((root) => isUnder(path, root)));
  if (covering.length === 0) return { inMediaServer: null, missingFrom: [] };
  const missingFrom = covering
    .filter((server) => !server.files.has(path))
    .map((server) => server.server);
  return { inMediaServer: missingFrom.length < covering.length, missingFrom };
}

function entry(
  context: ClassifyContext,
  kind: OrphanKind,
  target: { path: string; modifiedAt: string | null },
  details: {
    folder: boolean;
    fileCount: number;
    sizeBytes: number;
    title: string | null;
    inMediaServer?: boolean | null;
    missingFrom?: MediaServer[];
  },
): OrphanEntry {
  const path = normalizePath(target.path);
  return {
    key: `${context.service}:${context.slug}:${target.path}`,
    kind,
    service: context.service,
    slug: context.slug,
    instance: context.instance,
    path: target.path,
    name: relativeTo(path, context.root),
    folder: details.folder,
    fileCount: details.fileCount,
    sizeBytes: details.sizeBytes,
    modifiedAt: target.modifiedAt,
    title: details.title,
    inMediaServer: details.inMediaServer ?? null,
    missingFrom: details.missingFrom ?? [],
  };
}

/** Dossier à la racine inconnu de Radarr/Sonarr : une seule entrée. */
export function classifyUnknownFolder(
  context: ClassifyContext,
  folder: ScannedFolder,
): OrphanEntry[] {
  const files = allFiles(folder);
  const size = files.reduce((sum, file) => sum + file.size, 0);
  const base = { folder: true, fileCount: files.length, sizeBytes: size, title: null };
  if (files.length === 0) return [entry(context, 'empty_folder', folder, base)];
  const videos = files.filter((file) => isMediaFile(file.name, context.service));
  if (videos.length > 0) {
    const presence = videos.map((video) => mediaPresence(normalizePath(video.path), context.media));
    const covered = presence.filter((item) => item.inMediaServer !== null);
    return [
      entry(context, 'untracked', folder, {
        ...base,
        inMediaServer:
          covered.length === 0 ? null : covered.some((item) => item.inMediaServer === true),
      }),
    ];
  }
  const kind = files.every((file) => isAnnex(file.name, context.service)) ? 'extra' : 'other';
  return [entry(context, kind, folder, base)];
}

/** Fichier posé directement dans le dossier racine. */
export function classifyRootFile(context: ClassifyContext, file: ScannedFile): OrphanEntry[] {
  if (isIgnored(file.name)) return [];
  const base = { folder: false, fileCount: 1, sizeBytes: file.size, title: null };
  if (isMediaFile(file.name, context.service)) {
    return [
      entry(context, 'untracked', file, {
        ...base,
        ...mediaPresence(normalizePath(file.path), context.media),
        missingFrom: [],
      }),
    ];
  }
  return [entry(context, isAnnex(file.name, context.service) ? 'extra' : 'other', file, base)];
}

/**
 * Dossier d'un film, d'une série ou d'un artiste : `tracked` contient les
 * fichiers suivis (chemins normalisés).
 */
export function classifyTitleFolder(
  context: ClassifyContext,
  folder: ScannedFolder,
  title: string,
  tracked: ReadonlySet<string>,
): OrphanEntry[] {
  const out: OrphanEntry[] = [];
  const profile = profileOf(context.service);
  const isMedia = (name: string): boolean => profile.media.has(extensionOf(name));
  const hasVideo = allFiles(folder).some((file) => isMedia(file.name));
  const visit = (current: ScannedFolder, chain: string[]): void => {
    const files = current.files.filter((file) => !isIgnored(file.name));
    const videoStems = files.filter((file) => isMedia(file.name)).map((file) => stemOf(file.name));
    const inSubtitleFolder = chain.some((name) => SUBTITLE_FOLDERS.has(name.toLowerCase()));
    for (const file of files) {
      const path = normalizePath(file.path);
      const base = { folder: false, fileCount: 1, sizeBytes: file.size, title };
      if (isMedia(file.name)) {
        const presence = mediaPresence(path, context.media);
        if (tracked.has(path)) {
          if (presence.missingFrom.length > 0) {
            out.push(entry(context, 'not_in_media_server', file, { ...base, ...presence }));
          }
        } else if (!profile.plexExtras || !isPlexExtra(file.name, chain)) {
          out.push(entry(context, 'untracked', file, { ...base, ...presence, missingFrom: [] }));
        }
        continue;
      }
      const extension = extensionOf(file.name);
      if (profile.subtitles.has(extension)) {
        // Sous-titre d'une vidéo (même début de nom), ou dans un dossier `Subs/`.
        const stem = stemOf(file.name);
        const attached =
          videoStems.some((video) => stem.startsWith(video)) || (inSubtitleFolder && hasVideo);
        if (!attached) out.push(entry(context, 'extra', file, base));
      } else if (profile.metadata.has(extension)) {
        if (!hasVideo) out.push(entry(context, 'extra', file, base));
      } else {
        out.push(entry(context, 'other', file, base));
      }
    }
    for (const child of current.folders) {
      const childChain = [...chain, child.name];
      if (allFiles(child).length === 0) {
        out.push(
          entry(context, 'empty_folder', child, {
            folder: true,
            fileCount: 0,
            sizeBytes: 0,
            title,
          }),
        );
      } else {
        visit(child, childChain);
      }
    }
  };
  visit(folder, []);
  return out;
}

/** Entrée ignorée : sa clé, ou celle d'un dossier qui la contient, est exclue. */
export function isExcluded(item: OrphanEntry, excluded: readonly string[]): boolean {
  const path = normalizePath(item.path);
  return excluded.some((key) => {
    const prefix = `${item.service}:${item.slug}:`;
    if (!key.startsWith(prefix)) return false;
    return isUnder(path, normalizePath(key.slice(prefix.length)));
  });
}

/** Tri : les plus gros d'abord, puis par chemin. */
export function sortEntries(items: OrphanEntry[]): OrphanEntry[] {
  return items.sort((a, b) => b.sizeBytes - a.sizeBytes || a.path.localeCompare(b.path));
}
