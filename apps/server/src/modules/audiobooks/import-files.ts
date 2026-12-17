// SPDX-License-Identifier: AGPL-3.0-or-later
// Fichiers d'un téléchargement à importer dans BookOrbit (#511), sans accès
// réseau :
//
// - chemin du client → chemin dans le conteneur Hubarr, par les
//   correspondances réglées (`applyMapping` des fichiers orphelins). Seuls les
//   dossiers `to` déclarés sont lus : un chemin qui en sort (`..`, préfixe sans
//   correspondance) est refusé, avant tout accès au disque ;
// - choix des fichiers utiles : les livres audio d'un seul format (le
//   meilleur trouvé), sinon un livre numérique. Les archives ne sont pas
//   décompressées : signalées seulement si rien d'autre n'est utilisable ;
// - ordre d'envoi d'un livre en plusieurs fichiers. BookOrbit renomme le
//   premier fichier reçu d'après son modèle (titre du livre) et garde le nom
//   des suivants, puis lit les pistes dans l'ordre naturel des noms (relevé
//   sur BookOrbit 3.12). La dernière partie part donc en premier : renommée,
//   elle se range après les autres, envoyées dans l'ordre et numérotées
//   `01 - …`, `02 - …`.

import { posix } from 'node:path';
import type { AudiobookPathMapping } from '@hubarr/shared';
import { applyMapping, isUnder, normalizePath } from '../orphans/paths';

/** Formats audio acceptés par BookOrbit, du préféré au moins bon. */
export const AUDIO_FORMATS = ['m4b', 'm4a', 'mp3', 'flac', 'opus', 'ogg'] as const;
/** Formats de livre numérique acceptés par BookOrbit, du préféré au moins bon. */
export const EBOOK_FORMATS = [
  'epub',
  'kepub',
  'pdf',
  'azw3',
  'mobi',
  'azw',
  'fb2',
  'djvu',
] as const;
const ARCHIVE = /\.(?:rar|r\d{2}|zip|7z|tar|gz|tgz)$/i;
/** Extraits joints à certaines versions (`sample.mp3`, `Book - Sample.m4b`). */
const SAMPLE = /(?:^|[^\p{L}])sample(?:[^\p{L}]|$)/iu;

/** Extension en minuscules, sans le point ; vide sans extension. */
export function extensionOf(path: string): string {
  const name = posix.basename(path);
  const dot = name.lastIndexOf('.');
  return dot <= 0 ? '' : name.slice(dot + 1).toLowerCase();
}

/**
 * Chemin du client converti en chemin du conteneur Hubarr, `null` s'il ne
 * relève d'aucune correspondance ou en sort (`..`). Chemins absolus seulement.
 */
export function containerPath(
  clientPath: string,
  mappings: readonly AudiobookPathMapping[],
): string | null {
  const source = normalizePath(clientPath);
  const matched = mappings.some((mapping) => isUnder(source, normalizePath(mapping.from)));
  if (!matched) return null;
  const mapped = posix.resolve('/', applyMapping(source, mappings));
  return mappings.some((mapping) => isUnder(mapped, normalizePath(posix.resolve('/', mapping.to))))
    ? mapped
    : null;
}

/** `path` est sous l'un des dossiers montés déclarés (chemins du conteneur). */
export function isDeclared(path: string, mappings: readonly AudiobookPathMapping[]): boolean {
  const target = normalizePath(path);
  return mappings.some((mapping) => isUnder(target, normalizePath(posix.resolve('/', mapping.to))));
}

const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

/** Ordre naturel des chemins (`2` avant `10`), comme BookOrbit. */
export function naturalOrder(paths: readonly string[]): string[] {
  return [...paths].sort((a, b) => collator.compare(a, b));
}

export type Selection =
  | { kind: 'audio' | 'ebook'; format: string; files: string[] }
  | { kind: 'none'; reason: 'archive' | 'no_files' };

/**
 * Fichiers à envoyer parmi ceux du téléchargement, dans l'ordre naturel :
 * tous les fichiers audio du meilleur format présent (hors extraits), sinon le
 * meilleur livre numérique. `accepted` : formats annoncés par BookOrbit.
 */
export function selectBookFiles(paths: readonly string[], accepted: readonly string[]): Selection {
  const allowed = new Set(accepted);
  const usable = paths.filter((path) => !SAMPLE.test(posix.basename(path)));
  const byFormat = (format: string) => usable.filter((path) => extensionOf(path) === format);
  for (const format of AUDIO_FORMATS) {
    if (!allowed.has(format)) continue;
    const files = byFormat(format);
    if (files.length > 0) return { kind: 'audio', format, files: naturalOrder(files) };
  }
  for (const format of EBOOK_FORMATS) {
    if (!allowed.has(format)) continue;
    const files = byFormat(format);
    const [first] = naturalOrder(files);
    if (first !== undefined) return { kind: 'ebook', format, files: [first] };
  }
  return {
    kind: 'none',
    reason: paths.some((path) => ARCHIVE.test(path)) ? 'archive' : 'no_files',
  };
}

/** Nom de fichier sûr pour BookOrbit (sans séparateur ni caractère de contrôle). */
function safeName(name: string): string {
  const cleaned = name
    .replace(/[\p{Cc}/\\]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return (cleaned === '' ? 'audiobook' : cleaned).slice(0, 400);
}

export interface PlannedUpload {
  /** Chemin dans le conteneur Hubarr. */
  path: string;
  /** Nom donné à BookOrbit. */
  name: string;
}

/**
 * Ordre et noms d'envoi : un fichier garde son nom ; plusieurs fichiers
 * partent dernière partie d'abord (renommée par BookOrbit), puis les autres
 * dans l'ordre, numérotés sur au moins deux chiffres.
 */
export function planUploads(files: readonly string[]): PlannedUpload[] {
  const ordered = naturalOrder(files);
  const last = ordered.at(-1);
  if (last === undefined) return [];
  if (ordered.length === 1) return [{ path: last, name: safeName(posix.basename(last)) }];
  const width = Math.max(2, String(ordered.length - 1).length);
  return [
    { path: last, name: safeName(posix.basename(last)) },
    ...ordered.slice(0, -1).map((path, index) => ({
      path,
      name: safeName(`${String(index + 1).padStart(width, '0')} - ${posix.basename(path)}`),
    })),
  ];
}

/**
 * L'ordre de lecture rendu par BookOrbit suit celui des parties : les noms
 * numérotés dans l'ordre, puis la dernière partie (renommée). Faux : un titre
 * renommé qui commence par un nombre (index de série) s'est intercalé.
 */
export function playOrderMatches(
  plan: readonly PlannedUpload[],
  files: readonly string[],
): boolean {
  if (plan.length < 2) return true;
  const numbered = plan.slice(1).map((entry) => entry.name);
  const positions = numbered.map((name) => files.indexOf(name));
  if (positions.some((position) => position < 0)) return false;
  return positions.every((position, index) => position === index) && files.length === plan.length;
}
