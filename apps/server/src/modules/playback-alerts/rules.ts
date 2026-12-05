// SPDX-License-Identifier: AGPL-3.0-or-later
// Règles des alertes de lecture (lot 34), fonctions pures :
// - `mergeSessions` : une lecture vue par plusieurs sources (Plex et Tautulli,
//   Emby et Tracearr…) n'est comptée qu'une fois. Les sources sont lues dans
//   l'ordre de `SOURCE_ORDER` (serveurs média d'abord, données plus fines) ;
//   une session est écartée si une session déjà retenue la représente :
//   même clé de session Plex (Plex et Tautulli), ou même titre (casse,
//   accents, ponctuation et code d'épisode ignorés) et même utilisateur ou
//   même lecteur ;
// - `evaluatePlayback` : relevé (lectures, transcodages, bande passante,
//   4K transcodées) et règles franchies.

import type {
  ActivityServiceId,
  ActivitySession,
  PlaybackAlertRule,
  PlaybackAlertSettings,
} from '@hubarr/shared';

/** Ordre de lecture des sources : la première qui voit une lecture la garde. */
export const SOURCE_ORDER: readonly ActivityServiceId[] = [
  'plex',
  'emby',
  'jellyfin',
  'tautulli',
  'tracearr',
];

/** Sources qui partagent les clés de session de Plex. */
const PLEX_KEYS = new Set<ActivityServiceId>(['plex', 'tautulli']);

export interface SourcedSession {
  service: ActivityServiceId;
  session: ActivitySession;
}

/** Texte comparable : minuscules, sans accents, ni ponctuation, ni espaces. */
function comparable(value: string | null): string {
  return (value ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
}

/** Titre comparable entre sources, sans code d'épisode (`S01E02`). */
export function titleIdentity(session: ActivitySession): string {
  return comparable((session.title ?? '').replace(/\bS\d{1,3}E\d{1,4}\b/gi, ' '));
}

function sameReading(a: SourcedSession, b: SourcedSession): boolean {
  if (
    PLEX_KEYS.has(a.service) &&
    PLEX_KEYS.has(b.service) &&
    a.session.sessionKey !== null &&
    a.session.sessionKey === b.session.sessionKey
  )
    return true;
  const title = titleIdentity(a.session);
  if (title === '' || title !== titleIdentity(b.session)) return false;
  const user = comparable(a.session.userDisplayName);
  const player = comparable(a.session.player);
  return (
    (user !== '' && user === comparable(b.session.userDisplayName)) ||
    (player !== '' && player === comparable(b.session.player))
  );
}

/** Lectures dédoublonnées entre sources. */
export function mergeSessions(
  sources: readonly { service: ActivityServiceId; sessions: readonly ActivitySession[] }[],
): SourcedSession[] {
  const ordered = [...sources].sort(
    (a, b) => SOURCE_ORDER.indexOf(a.service) - SOURCE_ORDER.indexOf(b.service),
  );
  const kept: SourcedSession[] = [];
  for (const source of ordered) {
    // Une même source ne se répète pas : on ne compare qu'aux sources précédentes.
    const before = kept.length;
    for (const session of source.sessions) {
      const candidate = { service: source.service, session };
      if (!kept.slice(0, before).some((other) => sameReading(other, candidate)))
        kept.push(candidate);
    }
  }
  return kept;
}

export function isTranscode(session: ActivitySession): boolean {
  return session.transcodeDecision === 'transcode';
}

/** Fichier 4K dont la vidéo est transcodée (pas seulement l'audio ou les sous-titres). */
export function isTranscoded4k(session: ActivitySession): boolean {
  if (!isTranscode(session) || session.sourceResolution !== '4K') return false;
  return session.videoDecision !== 'direct play' && session.videoDecision !== 'copy';
}

export interface PlaybackEvaluation {
  streams: number;
  transcodes: number;
  /** Mbit/s, une décimale. */
  bandwidthMbps: number;
  transcoded4k: SourcedSession[];
  breached: PlaybackAlertRule[];
}

export function evaluatePlayback(
  sessions: readonly SourcedSession[],
  settings: PlaybackAlertSettings,
): PlaybackEvaluation {
  const transcodes = sessions.filter((item) => isTranscode(item.session)).length;
  const kbps = sessions.reduce((total, item) => total + Math.max(0, item.session.bandwidthKbps), 0);
  const bandwidthMbps = Math.round(kbps / 100) / 10;
  const transcoded4k = sessions.filter((item) => isTranscoded4k(item.session));
  const breached: PlaybackAlertRule[] = [];
  if (settings.transcodesEnabled && transcodes > settings.transcodesMax)
    breached.push('transcodes');
  if (settings.bandwidthEnabled && bandwidthMbps > settings.bandwidthMaxMbps)
    breached.push('bandwidth');
  if (settings.transcode4kEnabled && transcoded4k.length > 0) breached.push('transcode_4k');
  return { streams: sessions.length, transcodes, bandwidthMbps, transcoded4k, breached };
}
