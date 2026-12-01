// SPDX-License-Identifier: AGPL-3.0-or-later
// Chemins des fichiers orphelins (lot 16) : forme comparable (séparateurs `/`,
// sans `/` final), appartenance à un dossier, correspondances de préfixes
// entre le serveur média et Radarr/Sonarr, et leur détection.
//
// Détection : les vidéos suivies par Radarr/Sonarr et les fichiers du serveur
// média qui finissent par le même dossier et le même nom de fichier donnent
// chacun une paire de préfixes (la partie qui diffère) ; les paires vues au
// moins deux fois (une seule suffit sur une petite bibliothèque) sont gardées.

import type { OrphanPathMapping } from '@hubarr/shared';

/** `D:\Films\` → `D:/Films` ; `/movies/` → `/movies` ; `/` reste `/`. */
export function normalizePath(path: string): string {
  const slashed = path.replace(/\\/g, '/');
  const trimmed = slashed.replace(/\/+$/, '');
  return trimmed === '' ? '/' : trimmed;
}

/** `path` est `root` ou se trouve dessous (chemins normalisés). */
export function isUnder(path: string, root: string): boolean {
  if (root === '/') return path.startsWith('/');
  return path === root || path.startsWith(`${root}/`);
}

/** Dossier parent (chemin normalisé). */
export function parentOf(path: string): string {
  const index = path.lastIndexOf('/');
  if (index <= 0) return index === 0 ? '/' : path;
  return path.slice(0, index);
}

/** Chemin relatif à `root` (chemins normalisés), ou le chemin entier. */
export function relativeTo(path: string, root: string): string {
  if (path === root) return path.slice(path.lastIndexOf('/') + 1);
  if (root === '/') return path.slice(1);
  return isUnder(path, root) ? path.slice(root.length + 1) : path;
}

type Mapping = Pick<OrphanPathMapping, 'from' | 'to'>;

/** Remplace le premier préfixe qui correspond (`from` → `to`) ; sans correspondance, chemin inchangé. */
export function applyMapping(path: string, mappings: readonly Mapping[]): string {
  const normalized = normalizePath(path);
  // Le préfixe le plus long d'abord : `/data/movies` avant `/data`.
  const sorted = [...mappings].sort((a, b) => b.from.length - a.from.length);
  for (const mapping of sorted) {
    const from = normalizePath(mapping.from);
    if (isUnder(normalized, from)) {
      const rest = from === '/' ? normalized.slice(1) : normalized.slice(from.length + 1);
      const to = normalizePath(mapping.to);
      if (rest === '') return to;
      return to === '/' ? `/${rest}` : `${to}/${rest}`;
    }
  }
  return normalized;
}

/** Correspondance inverse (côté Radarr/Sonarr → côté serveur média). */
export function reverseMapping(path: string, mappings: readonly Mapping[]): string {
  return applyMapping(
    path,
    mappings.map((mapping) => ({ from: mapping.to, to: mapping.from })),
  );
}

/** Clé de rapprochement : dossier parent et nom du fichier. */
function tailKey(segments: readonly string[]): string | null {
  return segments.length < 2 ? null : segments.slice(-2).join('/');
}

function segmentsOf(path: string): string[] {
  return normalizePath(path).split('/');
}

function join(segments: readonly string[]): string {
  const joined = segments.join('/');
  return joined === '' ? '/' : joined;
}

/**
 * Correspondances détectées entre les fichiers du serveur média (`media`) et
 * les vidéos suivies par Radarr/Sonarr (`arr`). Les paires identiques (même
 * chemin des deux côtés) ne sont pas gardées : aucune correspondance n'est
 * alors nécessaire.
 */
export function detectMappings(arr: readonly string[], media: readonly string[]): Mapping[] {
  const byTail = new Map<string, string[][] | null>();
  for (const path of media) {
    const segments = segmentsOf(path);
    const key = tailKey(segments);
    if (key === null) continue;
    const known = byTail.get(key);
    // Nom ambigu (deux fichiers du serveur média) : écarté.
    byTail.set(key, known === undefined ? [segments] : null);
  }
  const counts = new Map<string, { mapping: Mapping; count: number }>();
  let matched = 0;
  for (const path of arr) {
    const arrSegments = segmentsOf(path);
    const key = tailKey(arrSegments);
    const found = key === null ? undefined : byTail.get(key);
    const mediaSegments = found?.[0];
    if (mediaSegments === undefined) continue;
    matched += 1;
    // Segments communs en fin de chemin (le nom du fichier compris).
    let common = 0;
    while (
      common < Math.min(arrSegments.length, mediaSegments.length) &&
      arrSegments[arrSegments.length - 1 - common] ===
        mediaSegments[mediaSegments.length - 1 - common]
    ) {
      common += 1;
    }
    if (common === arrSegments.length && common === mediaSegments.length) continue;
    // Un préfixe vide (`/movies` ↔ `/data/movies`) : on recule d'un segment
    // pour garder deux dossiers (`/movies` ↔ `/data/movies`).
    while (
      common > 1 &&
      (join(arrSegments.slice(0, arrSegments.length - common)) === '/' ||
        join(mediaSegments.slice(0, mediaSegments.length - common)) === '/')
    ) {
      common -= 1;
    }
    const from = join(mediaSegments.slice(0, mediaSegments.length - common));
    const to = join(arrSegments.slice(0, arrSegments.length - common));
    if (from === to) continue;
    const id = `${from}\u0000${to}`;
    const entry = counts.get(id);
    if (entry === undefined) counts.set(id, { mapping: { from, to }, count: 1 });
    else entry.count += 1;
  }
  const minimum = matched < 5 ? 1 : 2;
  return [...counts.values()]
    .filter((entry) => entry.count >= minimum)
    .sort((a, b) => b.count - a.count)
    .map((entry) => entry.mapping);
}
