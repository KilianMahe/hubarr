// SPDX-License-Identifier: AGPL-3.0-or-later
// En-tête d'une bibliothèque Radarr/Sonarr (plan des écarts, lot A3) : version
// de l'instance et dossiers racine avec leur espace libre. Lecture légère mise
// en cache 10 minutes par instance ; une partie en échec vaut `null` / `[]`
// sans bloquer la page.

import type { LibraryInfo } from '@hubarr/shared';

export const LIBRARY_INFO_TTL_MS = 10 * 60_000;

export interface LibraryInfoSource {
  systemStatus(): Promise<{ version?: string | null }>;
  rootFolders(): Promise<
    { id?: number; path?: string | null; accessible?: boolean; freeSpace?: number | null }[]
  >;
}

const cache = new Map<string, { at: number; value: LibraryInfo }>();

/** Oublie l'en-tête d'une instance (ou de toutes), après sa modification. */
export function forgetLibraryInfo(key?: string): void {
  if (key === undefined) cache.clear();
  else cache.delete(key);
}

export async function libraryInfo(
  key: string,
  source: LibraryInfoSource,
  now: () => number = Date.now,
): Promise<LibraryInfo> {
  const cached = cache.get(key);
  if (cached !== undefined && now() - cached.at < LIBRARY_INFO_TTL_MS) return cached.value;
  const [status, folders] = await Promise.allSettled([source.systemStatus(), source.rootFolders()]);
  const value: LibraryInfo = {
    version: status.status === 'fulfilled' ? (status.value.version ?? null) : null,
    rootFolders:
      folders.status === 'fulfilled'
        ? folders.value.map((folder) => ({
            id: folder.id ?? 0,
            path: folder.path ?? '',
            accessible: folder.accessible ?? false,
            freeSpace: folder.freeSpace ?? null,
          }))
        : [],
  };
  // Une instance injoignable n'est pas mise en cache : nouvel essai au prochain affichage.
  if (status.status === 'fulfilled' || folders.status === 'fulfilled')
    cache.set(key, { at: now(), value });
  return value;
}
