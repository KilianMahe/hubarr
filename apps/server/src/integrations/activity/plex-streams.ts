// SPDX-License-Identifier: AGPL-3.0-or-later
// Pistes audio et sous-titres des épisodes Plex (lot 17). Chaque lecture et
// chaque modification se fait avec le jeton de l'utilisateur concerné : Plex
// garde le choix des pistes par utilisateur.
//
// - lectures en cours : `/status/sessions` (jeton du propriétaire) ;
// - épisode et ses pistes : `/library/metadata/<id>` ;
// - épisodes d'une série : `/library/metadata/<série>/allLeaves` ;
// - choix d'une piste : `PUT /library/parts/<fichier>?audioStreamID=…`
//   (ou `subtitleStreamID`, `0` pour aucun) avec `allParts=1`.
// Les lectures ne lèvent pas : une panne donne `null`.

import type { HttpClient } from '../http';
import { int, record, rows, safeGet, text } from './common';
import { container, isPlexRatingKey } from './plex';

/** Piste audio (`streamType` 2) ou de sous-titres (3). */
export interface PlexStream {
  id: number;
  languageCode: string | null;
  codec: string | null;
  audioChannelLayout: string | null;
  channels: number | null;
  title: string | null;
  displayTitle: string | null;
  extendedDisplayTitle: string | null;
  forced: boolean;
  hearingImpaired: boolean;
  visualImpaired: boolean;
  selected: boolean;
}

/** Fichier d'un épisode et ses pistes. */
export interface PlexPart {
  id: number;
  audio: PlexStream[];
  subtitles: PlexStream[];
}

export interface PlexEpisode {
  ratingKey: string;
  showKey: string | null;
  show: string | null;
  season: number;
  index: number;
  parts: PlexPart[];
}

/** Lecture d'un épisode en cours. */
export interface PlexEpisodeSession {
  ratingKey: string;
  /** Identifiant du compte (`1` : propriétaire ; sinon identifiant plex.tv). */
  userId: string | null;
  userName: string | null;
}

/** Épisode d'une série, sans ses pistes. */
export interface PlexLeaf {
  ratingKey: string;
  season: number;
  index: number;
  /** Dernière lecture par l'utilisateur du jeton (secondes), 0 si jamais. */
  lastViewedAt: number;
}

/** Élément signalé par Plex (ajout à une bibliothèque). */
export interface PlexItemInfo {
  type: string | null;
  showKey: string | null;
  addedAt: number;
}

const flag = (value: unknown) => value === true || value === 1 || value === '1';

function stream(row: Record<string, unknown>): PlexStream {
  const channels = int(row.channels);
  return {
    id: int(row.id),
    languageCode: text(row.languageCode),
    codec: text(row.codec),
    audioChannelLayout: text(row.audioChannelLayout),
    channels: channels > 0 ? channels : null,
    title: text(row.title),
    displayTitle: text(row.displayTitle),
    extendedDisplayTitle: text(row.extendedDisplayTitle),
    forced: flag(row.forced),
    hearingImpaired: flag(row.hearingImpaired),
    visualImpaired: flag(row.visualImpaired),
    selected: flag(row.selected),
  };
}

/** Fichiers d'un épisode et leurs pistes (2 : audio, 3 : sous-titres). */
export function plexParts(item: Record<string, unknown>): PlexPart[] {
  return rows(item.Media).flatMap((media) =>
    rows(media.Part).flatMap((part) => {
      const id = int(part.id);
      if (id <= 0) return [];
      const streams = rows(part.Stream);
      return [
        {
          id,
          audio: streams.filter((row) => int(row.streamType) === 2).map(stream),
          subtitles: streams.filter((row) => int(row.streamType) === 3).map(stream),
        },
      ];
    }),
  );
}

export function plexEpisode(item: Record<string, unknown>): PlexEpisode | null {
  const ratingKey = text(item.ratingKey);
  if (ratingKey === null || text(item.type) !== 'episode') return null;
  return {
    ratingKey,
    showKey: text(item.grandparentRatingKey),
    show: text(item.grandparentTitle),
    season: int(item.parentIndex),
    index: int(item.index),
    parts: plexParts(item),
  };
}

export function plexEpisodeSessions(data: unknown): PlexEpisodeSession[] {
  return rows(container(data).Metadata).flatMap((row) => {
    const ratingKey = text(row.ratingKey);
    if (ratingKey === null || text(row.type) !== 'episode') return [];
    const user = record(row.User);
    return [{ ratingKey, userId: text(user.id), userName: text(user.title) }];
  });
}

export class PlexStreamsClient {
  constructor(private readonly http: HttpClient | null) {}

  /** Épisodes en cours de lecture ; `null` si Plex ne répond pas. */
  async sessions(): Promise<PlexEpisodeSession[] | null> {
    const response = await safeGet(this.http, '/status/sessions');
    return response?.ok ? plexEpisodeSessions(response.data) : null;
  }

  /** Épisode et ses pistes, vus par l'utilisateur du jeton. */
  async episode(ratingKey: string): Promise<PlexEpisode | null> {
    if (!isPlexRatingKey(ratingKey)) return null;
    const response = await safeGet(this.http, `/library/metadata/${ratingKey}`);
    if (!response?.ok) return null;
    const item = rows(container(response.data).Metadata)[0];
    return item === undefined ? null : plexEpisode(item);
  }

  /** Type, série et date d'ajout d'un élément. */
  async item(ratingKey: string): Promise<PlexItemInfo | null> {
    if (!isPlexRatingKey(ratingKey)) return null;
    const response = await safeGet(this.http, `/library/metadata/${ratingKey}`);
    if (!response?.ok) return null;
    const item = rows(container(response.data).Metadata)[0];
    if (item === undefined) return null;
    return {
      type: text(item.type),
      showKey: text(item.grandparentRatingKey),
      addedAt: int(item.addedAt),
    };
  }

  /** Épisodes d'une série (ordre de Plex). */
  async leaves(showKey: string): Promise<PlexLeaf[] | null> {
    if (!isPlexRatingKey(showKey)) return null;
    const response = await safeGet(this.http, `/library/metadata/${showKey}/allLeaves`);
    if (!response?.ok) return null;
    return rows(container(response.data).Metadata).flatMap((row) => {
      const ratingKey = text(row.ratingKey);
      if (ratingKey === null) return [];
      return [
        {
          ratingKey,
          season: int(row.parentIndex),
          index: int(row.index),
          lastViewedAt: int(row.lastViewedAt),
        },
      ];
    });
  }

  /** Choix d'une piste pour tous les fichiers de l'élément ; lève en cas d'échec. */
  async select(partId: number, kind: 'audio' | 'subtitle', streamId: number): Promise<void> {
    if (this.http === null) throw new Error('Plex non configuré');
    await this.http.request({
      method: 'PUT',
      path: `/library/parts/${String(partId)}`,
      query: {
        [kind === 'audio' ? 'audioStreamID' : 'subtitleStreamID']: streamId,
        allParts: 1,
      },
      responseType: 'none',
    });
  }
}
