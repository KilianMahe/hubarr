// SPDX-License-Identifier: AGPL-3.0-or-later
// Lectures de l'historique fusionné (lot 9 Activité) : titre affiché, ligne
// de détail, et conversion d'une lecture Tracearr (fiche d'un utilisateur)
// vers la forme commune `HubPlay`.

import type { HubPlay, TracearrHistory } from '@hubarr/shared';

/** « Série — S01E02 · Épisode », ou le titre du film. */
export function playTitle(
  play: Pick<HubPlay, 'title' | 'showTitle' | 'episodeCode'>,
): string | null {
  if (play.showTitle === null) return play.title;
  const tail = [play.episodeCode, play.title].filter((part) => part !== null).join(' · ');
  return tail === '' ? play.showTitle : `${play.showTitle} — ${tail}`;
}

/** Lecture Tracearr (fiche d'un utilisateur) sous la forme commune. */
export function tracearrPlay(row: TracearrHistory['rows'][number], index: number): HubPlay {
  return {
    id: `tracearr-${String(row.watchedAt)}-${String(index)}`,
    sources: ['tracearr'],
    serverKey: row.serverName?.trim().toLowerCase() ?? null,
    serverName: row.serverName,
    mediaType: row.mediaType,
    // Titre complet déjà composé par le serveur (« Série — S01E02 · Épisode »).
    title: row.title,
    showTitle: null,
    episodeCode: null,
    year: row.year,
    poster: row.poster,
    quickLook: row.quickLook,
    ratingKey: null,
    ratingSource: null,
    userName: row.userDisplayName,
    userKey: row.userKey,
    startedAt: row.watchedAt,
    stoppedAt: row.stoppedAt ?? null,
    watchedMs: row.durationMs,
    totalDurationMs: row.totalDurationMs ?? null,
    percentComplete: row.percentComplete,
    platform: row.platform,
    product: row.product ?? null,
    player: row.player ?? null,
    device: row.device ?? null,
    quality: row.quality ?? null,
    transcodeDecision: row.transcodeDecision ?? null,
    videoDecision: row.videoDecision ?? null,
    audioDecision: row.audioDecision ?? null,
    bitrateKbps: row.bitrateKbps ?? null,
    watched: row.watched,
  };
}
