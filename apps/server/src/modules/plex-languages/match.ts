// SPDX-License-Identifier: AGPL-3.0-or-later
// Choix des pistes (lot 17), décisions pures : à partir des pistes choisies
// sur un épisode de référence, piste audio et sous-titres correspondants des
// autres épisodes. Règles reprises de Plex-Auto-Languages (MIT), réécrites :
//
// Audio : même langue, puis même nature (audiodescription, commentaire)
// quand c'est possible ; parmi les restantes, points pour le même codec (+5),
// la même disposition des canaux (+3), le même titre (+5 par titre : complet,
// affiché, brut) et, quand toutes portent le même titre, pour les canaux (une
// stéréo choisie préfère un multicanal : +8 ; un multicanal choisi, au moins
// autant de canaux : +1).
// Sous-titres : langue des sous-titres choisis (ou de l'audio quand il n'y en
// a pas), forcés si la référence l'est, pour malentendants si la référence
// l'est ; points pour le même caractère forcé (+3), malentendants (+3), le
// même codec (+1), le même titre (+5 par titre).
// Égalité : la piste au même rang que celle de la référence, sinon la première.
// Sans sous-titres sur la référence : sous-titres forcés de la langue de
// l'audio s'il y en a, sinon aucun.

import type { PlexLanguageScope } from '@hubarr/shared';
import type { PlexEpisode, PlexStream } from '../../integrations/activity/plex-streams';

/** Pistes choisies sur l'épisode de référence (premier fichier). */
export interface TrackChoice {
  audio: PlexStream;
  /** Rang de la piste audio parmi celles du fichier. */
  audioRank: number;
  subtitle: PlexStream | null;
  subtitleRank: number;
}

/** Modification d'un fichier d'épisode ; `subtitle: 0` retire les sous-titres. */
export interface PartChange {
  episode: PlexEpisode;
  partId: number;
  audio: number | null;
  subtitle: number | null;
}

const DESCRIPTIVE = /commentary|description|descriptive|narration|narrative|described/i;

const isDescriptive = (stream: PlexStream) =>
  [stream.title, stream.displayTitle, stream.extendedDisplayTitle].some(
    (title) => title !== null && DESCRIPTIVE.test(title),
  );

const isForced = (stream: PlexStream) =>
  stream.forced ||
  [stream.title, stream.displayTitle].some((title) => title !== null && /forced/i.test(title));

/** Garde les pistes qui vérifient `keep` s'il en reste, sinon toutes. */
function prefer(streams: PlexStream[], keep: (stream: PlexStream) => boolean): PlexStream[] {
  const kept = streams.filter(keep);
  return kept.length > 0 ? kept : streams;
}

function titleScore(reference: PlexStream, stream: PlexStream): number {
  let score = 0;
  for (const key of ['extendedDisplayTitle', 'displayTitle', 'title'] as const) {
    if (reference[key] !== null && reference[key] === stream[key]) score += 5;
  }
  return score;
}

/** Meilleure piste ; à égalité, celle au rang de la référence, sinon la première. */
function best(
  candidates: PlexStream[],
  score: (stream: PlexStream) => number,
  rank: number,
): PlexStream | null {
  let top: PlexStream[] = [];
  let max = -Infinity;
  for (const stream of candidates) {
    const value = score(stream);
    if (value > max) {
      max = value;
      top = [stream];
    } else if (value === max) top.push(stream);
  }
  if (top.length === 0) return null;
  const atRank = candidates[rank];
  return atRank !== undefined && top.includes(atRank) ? atRank : (top[0] ?? null);
}

/** Pistes choisies sur la référence ; `null` sans piste audio choisie. */
export function trackChoice(episode: PlexEpisode): TrackChoice | null {
  const part = episode.parts[0];
  if (part === undefined) return null;
  // Plex marque la piste audio en cours ; à défaut, la première est jouée.
  const audioRank = Math.max(
    0,
    part.audio.findIndex((stream) => stream.selected),
  );
  const audio = part.audio[audioRank];
  if (audio === undefined) return null;
  const subtitleRank = part.subtitles.findIndex((stream) => stream.selected);
  return {
    audio,
    audioRank,
    subtitle: part.subtitles[subtitleRank] ?? null,
    subtitleRank,
  };
}

export function matchAudio(choice: TrackChoice, streams: PlexStream[]): PlexStream | null {
  const reference = choice.audio;
  let candidates = streams.filter((stream) => stream.languageCode === reference.languageCode);
  if (candidates.length === 0) return null;
  candidates = reference.visualImpaired
    ? candidates.filter((stream) => stream.visualImpaired)
    : prefer(candidates, (stream) => !stream.visualImpaired);
  candidates = isDescriptive(reference)
    ? candidates.filter(isDescriptive)
    : prefer(candidates, (stream) => !isDescriptive(stream));
  const sameTitles = new Set(candidates.map((stream) => stream.title)).size === 1;
  const refChannels = reference.channels ?? 0;
  return best(
    candidates,
    (stream) => {
      let score = titleScore(reference, stream);
      if (reference.codec !== null && stream.codec === reference.codec) score += 5;
      if (
        reference.audioChannelLayout !== null &&
        stream.audioChannelLayout === reference.audioChannelLayout
      )
        score += 3;
      if (sameTitles) {
        const channels = stream.channels ?? 0;
        if (refChannels < 3 && channels > refChannels) score += 8;
        else if (refChannels >= 3 && channels >= refChannels) score += 1;
      }
      return score;
    },
    choice.audioRank,
  );
}

export function matchSubtitle(choice: TrackChoice, streams: PlexStream[]): PlexStream | null {
  const reference = choice.subtitle;
  const language = reference?.languageCode ?? choice.audio.languageCode;
  let candidates = streams.filter((stream) => stream.languageCode === language);
  // Sans sous-titres choisis : seuls des forcés conviennent.
  if (reference === null || isForced(reference)) candidates = candidates.filter(isForced);
  if (reference?.hearingImpaired === true)
    candidates = candidates.filter((stream) => stream.hearingImpaired);
  if (candidates.length === 0) return null;
  return best(
    candidates,
    (stream) => {
      if (reference === null) return 0;
      let score = titleScore(reference, stream);
      if (isForced(stream) === isForced(reference)) score += 3;
      if (stream.hearingImpaired === reference.hearingImpaired) score += 3;
      if (reference.codec !== null && stream.codec === reference.codec) score += 1;
      return score;
    },
    Math.max(0, choice.subtitleRank),
  );
}

/** Épisodes à mettre à jour à partir de la référence, selon la portée. */
export function inScope(
  reference: Pick<PlexEpisode, 'ratingKey' | 'season' | 'index'>,
  episode: Pick<PlexEpisode, 'ratingKey' | 'season' | 'index'>,
  scope: PlexLanguageScope,
): boolean {
  if (episode.ratingKey === reference.ratingKey) return false;
  if (scope === 'show') return true;
  if (scope === 'season') return episode.season === reference.season;
  return (
    episode.season > reference.season ||
    (episode.season === reference.season && episode.index > reference.index)
  );
}

/**
 * Modifications à envoyer pour aligner `episodes` sur la référence ; rien
 * pour une piste déjà choisie.
 */
export function planChanges(
  choice: TrackChoice,
  episodes: readonly PlexEpisode[],
  options: { subtitles: boolean },
): PartChange[] {
  const out: PartChange[] = [];
  for (const episode of episodes) {
    for (const part of episode.parts) {
      const audio = matchAudio(choice, part.audio);
      let audioChange = audio !== null && !audio.selected ? audio.id : null;
      let subtitleChange: number | null = null;
      // Commentaire choisi mais absent de l'épisode : sous-titres laissés tels quels.
      const skipSubtitles = audio === null && isDescriptive(choice.audio);
      if (options.subtitles && !skipSubtitles) {
        const current = part.subtitles.find((stream) => stream.selected) ?? null;
        const subtitle = matchSubtitle(choice, part.subtitles);
        if (subtitle !== null) {
          if (!subtitle.selected) subtitleChange = subtitle.id;
        } else if (current !== null && (choice.subtitle === null || isForced(choice.subtitle))) {
          // Aucun sous-titre voulu (ou forcés introuvables) : on retire ceux en place.
          subtitleChange = 0;
        }
      }
      if (part.audio.length <= 1) audioChange = null;
      if (audioChange !== null || subtitleChange !== null) {
        out.push({ episode, partId: part.id, audio: audioChange, subtitle: subtitleChange });
      }
    }
  }
  return out;
}

/** Signature des pistes choisies, pour ne traiter qu'une fois un même choix. */
export function choiceSignature(choice: TrackChoice): string {
  return `${String(choice.audio.id)}:${String(choice.subtitle?.id ?? 0)}`;
}

/** Code d'épisode `S01E02`. */
export function episodeLabel(episode: Pick<PlexEpisode, 'season' | 'index'>): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `S${pad(episode.season)}E${pad(episode.index)}`;
}
