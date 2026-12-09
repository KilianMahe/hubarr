// SPDX-License-Identifier: AGPL-3.0-or-later
// Pistes d'un fichier pour le filtre « Langue manquante » (#324) : langues
// audio et sous-titres intégrés lus par Radarr/Sonarr (`mediaInfo`), plus les
// sous-titres externes connus de Bazarr quand il couvre l'instance.

import {
  missesTrackLanguage,
  parseTrackLanguages,
  trackLanguageCode,
  type BazarrLang,
  type FileTracks,
  type MissingTrack,
} from '@hubarr/shared';

/** `mediaInfo` d'un fichier Radarr ou Sonarr, tel que normalisé. */
export interface MediaInfoLanguages {
  audioLanguages?: string | null | undefined;
  subtitles?: string | null | undefined;
}

/**
 * Pistes d'un fichier : `null` sans `mediaInfo` (fichier pas encore analysé,
 * écarté du filtre). `external` : sous-titres présents d'après Bazarr.
 */
export function fileTracks(
  info: MediaInfoLanguages | null | undefined,
  external: readonly BazarrLang[] = [],
): FileTracks | null {
  if (info === null || info === undefined) return null;
  const subtitles = parseTrackLanguages(info.subtitles);
  for (const entry of external) {
    const code = trackLanguageCode(entry.lang);
    if (code !== null && !subtitles.includes(code)) subtitles.push(code);
  }
  return { audio: parseTrackLanguages(info.audioLanguages), subtitles };
}

/** Le fichier manque-t-il la langue ? Un fichier écarté (`null`) ne compte pas. */
export function fileMissesLanguage(
  tracks: FileTracks | null,
  lang: string,
  track: MissingTrack,
): boolean {
  return tracks !== null && missesTrackLanguage(tracks, lang, track) === true;
}
