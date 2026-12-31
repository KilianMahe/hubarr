// SPDX-License-Identifier: AGPL-3.0-or-later
// Dépôt GitHub de chaque service, pour la vérification des mises à jour quand
// l'API du service ne les donne pas (Radarr, Sonarr et Prowlarr les donnent :
// GitHub ne sert qu'en repli). La plupart publient des releases (`releases/latest`,
// préversions exclues) ; qBittorrent et Deluge ne publient que des tags, filtrés
// par `tagPattern` (versions stables seulement). TMDB et Gluetun (sans version
// lisible) n'en ont pas.
//
// Comparaison des versions : la première suite de nombres séparés par des
// points (`v5.0.2`, `release-5.0.2`, `4.0.6 (38c1649)`, `4.8.10.0`), comparée
// nombre à nombre ; un suffixe de préversion est ignoré.

import type { ServiceId } from './services';

export interface ReleaseSource {
  /** `propriétaire/dépôt`. */
  repo: string;
  /** Tags seulement (pas de releases) : motif des tags de versions stables. */
  tagPattern?: RegExp;
}

export const SERVICE_RELEASE_SOURCES: Partial<Record<ServiceId, ReleaseSource>> = {
  radarr: { repo: 'Radarr/Radarr' },
  sonarr: { repo: 'Sonarr/Sonarr' },
  chaptarr: { repo: 'Chaptarr/chaptarr' },
  prowlarr: { repo: 'Prowlarr/Prowlarr' },
  bazarr: { repo: 'morpheus65535/bazarr' },
  qbittorrent: { repo: 'qbittorrent/qBittorrent', tagPattern: /^release-\d+(\.\d+)+$/ },
  transmission: { repo: 'transmission/transmission' },
  deluge: { repo: 'deluge-torrent/deluge', tagPattern: /^deluge-\d+(\.\d+)+$/ },
  sabnzbd: { repo: 'sabnzbd/sabnzbd' },
  nzbget: { repo: 'nzbgetcom/nzbget' },
  tautulli: { repo: 'Tautulli/Tautulli' },
  emby: { repo: 'MediaBrowser/Emby.Releases' },
  jellyfin: { repo: 'jellyfin/jellyfin' },
  seerr: { repo: 'seerr-team/seerr' },
  tracearr: { repo: 'connorgallopo/Tracearr' },
  glances: { repo: 'nicolargo/glances' },
  gpu: { repo: 'KilianMahe/gpu-dashboard' },
  bookorbit: { repo: 'bookorbit/bookorbit' },
  audiobookshelf: { repo: 'advplyr/audiobookshelf' },
};

/** Nombres de la version (`v5.0.2` → `[5, 0, 2]`), `null` si elle n'en contient pas. */
export function parseVersion(raw: string | null | undefined): number[] | null {
  const match = /\d+(?:\.\d+)*/.exec(raw ?? '');
  if (match === null) return null;
  return match[0].split('.').map(Number);
}

/** Négatif si `a` < `b`, positif si `a` > `b`, 0 si égales ou illisibles. */
export function compareVersions(a: string, b: string): number {
  const left = parseVersion(a);
  const right = parseVersion(b);
  if (left === null || right === null) return 0;
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i++) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/** `candidate` est strictement plus récente que `current` (toutes deux lisibles). */
export function isNewerVersion(candidate: string, current: string): boolean {
  return parseVersion(candidate) !== null && parseVersion(current) !== null
    ? compareVersions(candidate, current) > 0
    : false;
}
