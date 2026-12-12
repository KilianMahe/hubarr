// SPDX-License-Identifier: AGPL-3.0-or-later
// Détection des imports (#458), fonctions pures : lecture de l'historique d'une
// source, repère du passage suivant et regroupement en notifications.
//
// - Imports : `downloadFolderImported` (Radarr, Sonarr), `trackFileImported`
//   (Lidarr), `bookFileImported` (Chaptarr).
// - Mise à niveau : le *arr supprime l'ancien fichier (`…FileDeleted`, motif
//   `Upgrade`) juste avant d'importer le nouveau ; un import précédé d'une
//   telle suppression du même épisode, film, album ou livre est une mise à niveau.
// - Regroupement : un même téléchargement (`downloadId`) d'une même série,
//   d'un même album, donne une seule notification (épisodes d'une saison
//   complète, pistes d'un album).

import { importFollowPath, type ImportFollowKind, type ImportService } from '@hubarr/shared';
import type { ChaptarrHistoryResource } from '../../integrations/chaptarr/types';
import type { LidarrHistoryResource } from '../../integrations/lidarr/types';
import type { RadarrHistoryResource } from '../../integrations/radarr/types';
import type { SonarrHistoryResource } from '../../integrations/sonarr/types';

/** Imports plus anciens (arrêt prolongé de Hubarr) : repère avancé, rien d'envoyé. */
export const IMPORT_CATCHUP_MS = 24 * 60 * 60_000;

/** Type de média de la notification. */
export type ImportMediaKind = 'movie' | 'series' | 'album' | 'book';

/** Événement de l'historique ramené à la forme commune. */
export interface ImportRecord {
  id: number;
  /** Date de l'événement (ms). */
  at: number;
  /** Import (`true`) ou suppression pour mise à niveau (`false`). */
  imported: boolean;
  /** Film, série, album ou livre. */
  groupId: number;
  /** Fichier remplacé lors d'une mise à niveau : épisode, film, album, livre. */
  fileRef: number;
  downloadId: string | null;
  title: string;
  /** Année (film), artiste (album), auteur (livre). */
  byline: string | null;
  image: string | null;
  quality: string | null;
  season: number | null;
  episode: number | null;
  /** Artiste d'un album (suivi d'un artiste). */
  artistId: number | null;
}

export interface ImportCursor {
  /** Date de l'événement le plus récent vu (ms, horloge du *arr). */
  since: number;
  /** Événements vus à cette date exacte. */
  ids: number[];
}

/** Notification à envoyer pour un import (ou un groupe d'imports). */
export interface ImportGroup {
  /** Clé de déduplication (`radarr:films:movie:12:<downloadId>`). */
  key: string;
  kind: ImportMediaKind;
  groupId: number;
  /** Éléments dont le suivi déclenche la notification. */
  targets: { kind: ImportFollowKind; itemId: number }[];
  title: string;
  count: number;
  upgrade: boolean;
  /** `S02E05` pour un épisode seul. */
  episode: string | null;
  /** Saison commune des épisodes, `null` si plusieurs. */
  season: number | null;
  quality: string | null;
  image: string | null;
  path: string;
}

interface Cover {
  coverType?: string | null;
  remoteUrl?: string | null;
}

/** Image publique (HTTPS) d'un type donné : jamais l'adresse locale du *arr. */
export function publicCover(
  images: readonly Cover[] | null | undefined,
  types: readonly string[],
): string | null {
  for (const type of types) {
    const url = images?.find((image) => image.coverType === type)?.remoteUrl;
    if (typeof url === 'string' && /^https:\/\/[^\s/]+/i.test(url)) return url;
  }
  return null;
}

const toMs = (value: string | null | undefined): number | null => {
  if (typeof value !== 'string') return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : ms;
};
const text = (value: string | null | undefined): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
const positive = (value: number | null | undefined): number | null =>
  typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null;
const isUpgradeDelete = (data: Record<string, string | null> | null | undefined): boolean =>
  data?.reason === 'Upgrade';

interface Base {
  id?: number | undefined;
  date?: string | undefined;
  downloadId?: string | null | undefined;
  data?: Record<string, string | null> | null | undefined;
  quality?: { quality?: { name?: string | null } | null | undefined } | null | undefined;
}

function base(
  record: Base,
  imported: boolean,
): Pick<ImportRecord, 'id' | 'at' | 'imported' | 'downloadId' | 'quality'> | null {
  const id = positive(record.id);
  const at = toMs(record.date);
  if (id === null || at === null) return null;
  return {
    id,
    at,
    imported,
    downloadId: text(record.downloadId),
    quality: text(record.quality?.quality?.name),
  };
}

/** Sens d'un événement : import, suppression pour mise à niveau, ou autre (`null`). */
function direction(
  eventType: string | undefined,
  data: Base['data'],
  importType: string,
  deleteType: string,
): boolean | null {
  if (eventType === importType) return true;
  if (eventType === deleteType && isUpgradeDelete(data)) return false;
  return null;
}

export function radarrRecords(records: readonly RadarrHistoryResource[]): ImportRecord[] {
  return records.flatMap((record): ImportRecord[] => {
    const imported = direction(
      record.eventType,
      record.data,
      'downloadFolderImported',
      'movieFileDeleted',
    );
    const movieId = positive(record.movieId);
    const common = imported === null ? null : base(record, imported);
    if (common === null || movieId === null) return [];
    const movie = record.movie;
    return [
      {
        ...common,
        groupId: movieId,
        fileRef: movieId,
        title: text(movie?.title) ?? text(record.sourceTitle) ?? `#${String(movieId)}`,
        byline: positive(movie?.year) === null ? null : String(movie?.year),
        image: publicCover(movie?.images, ['poster']),
        season: null,
        episode: null,
        artistId: null,
      },
    ];
  });
}

export function sonarrRecords(records: readonly SonarrHistoryResource[]): ImportRecord[] {
  return records.flatMap((record): ImportRecord[] => {
    const imported = direction(
      record.eventType,
      record.data,
      'downloadFolderImported',
      'episodeFileDeleted',
    );
    const seriesId = positive(record.seriesId);
    const episodeId = positive(record.episodeId);
    const common = imported === null ? null : base(record, imported);
    if (common === null || seriesId === null) return [];
    const series = record.series;
    const season = record.episode?.seasonNumber;
    const episode = record.episode?.episodeNumber;
    return [
      {
        ...common,
        groupId: seriesId,
        fileRef: episodeId ?? seriesId,
        title: text(series?.title) ?? text(record.sourceTitle) ?? `#${String(seriesId)}`,
        byline: null,
        image: publicCover(series?.images, ['poster']),
        season: typeof season === 'number' && season >= 0 ? season : null,
        episode: typeof episode === 'number' && episode >= 0 ? episode : null,
        artistId: null,
      },
    ];
  });
}

export function lidarrRecords(records: readonly LidarrHistoryResource[]): ImportRecord[] {
  return records.flatMap((record): ImportRecord[] => {
    const imported = direction(
      record.eventType,
      record.data,
      'trackFileImported',
      'trackFileDeleted',
    );
    const albumId = positive(record.albumId);
    const common = imported === null ? null : base(record, imported);
    if (common === null || albumId === null) return [];
    return [
      {
        ...common,
        groupId: albumId,
        fileRef: positive(record.trackId) ?? albumId,
        title: text(record.album?.title) ?? text(record.sourceTitle) ?? `#${String(albumId)}`,
        byline: text(record.artist?.artistName),
        image: publicCover(record.album?.images, ['cover', 'disc']),
        season: null,
        episode: null,
        artistId: positive(record.artistId),
      },
    ];
  });
}

export function chaptarrRecords(records: readonly ChaptarrHistoryResource[]): ImportRecord[] {
  return records.flatMap((record): ImportRecord[] => {
    const imported = direction(
      record.eventType,
      record.data,
      'bookFileImported',
      'bookFileDeleted',
    );
    const bookId = positive(record.bookId);
    const common = imported === null ? null : base(record, imported);
    if (common === null || bookId === null) return [];
    return [
      {
        ...common,
        groupId: bookId,
        fileRef: bookId,
        title: text(record.book?.title) ?? text(record.sourceTitle) ?? `#${String(bookId)}`,
        byline: text(record.author?.authorName),
        image: publicCover(record.book?.images, ['cover', 'poster']),
        season: null,
        episode: null,
        artistId: null,
      },
    ];
  });
}

/**
 * Événements nouveaux depuis le repère, et repère suivant. Sans repère
 * (premier passage), rien n'est nouveau : l'état actuel sert de point de départ.
 */
export function diffRecords(
  previous: ImportCursor | undefined,
  records: readonly ImportRecord[],
): { fresh: ImportRecord[]; next: ImportCursor } {
  const prevSince = previous?.since ?? 0;
  const since = Math.max(prevSince, ...records.map((record) => record.at));
  const atSince = records.filter((record) => record.at === since).map((record) => record.id);
  const ids = previous?.since === since ? [...new Set([...previous.ids, ...atSince])] : atSince;
  const next = { since, ids };
  if (previous === undefined) return { fresh: [], next };
  const seen = new Set(previous.ids);
  const fresh = records.filter(
    (record) => record.at > prevSince || (record.at === prevSince && !seen.has(record.id)),
  );
  return { fresh, next };
}

const MEDIA_KIND: Record<ImportService, ImportMediaKind> = {
  radarr: 'movie',
  sonarr: 'series',
  lidarr: 'album',
  chaptarr: 'book',
};

const pad = (value: number) => String(value).padStart(2, '0');

/**
 * Regroupe les imports d'un passage en notifications : par élément et par
 * téléchargement. Les imports antérieurs à `now - IMPORT_CATCHUP_MS` sont ignorés.
 */
export function groupRecords(
  source: { id: string; service: ImportService; slug: string | null },
  fresh: readonly ImportRecord[],
  now: number,
): ImportGroup[] {
  const kind = MEDIA_KIND[source.service];
  const upgraded = new Set(
    fresh
      .filter((record) => !record.imported)
      .map((record) => `${String(record.groupId)}:${String(record.fileRef)}`),
  );
  const groups = new Map<string, { records: ImportRecord[] }>();
  for (const record of fresh) {
    if (!record.imported || record.at < now - IMPORT_CATCHUP_MS) continue;
    const id = `${String(record.groupId)}:${record.downloadId ?? `#${String(record.id)}`}`;
    const group = groups.get(id) ?? { records: [] };
    group.records.push(record);
    groups.set(id, group);
  }
  return [...groups.values()].flatMap(({ records }): ImportGroup[] => {
    const sorted = [...records].sort((a, b) => a.at - b.at || a.id - b.id);
    const [first] = sorted;
    const last = sorted.at(-1);
    if (first === undefined || last === undefined) return [];
    // Pistes d'un album : une par fichier, comptées à part (un album compte 1).
    const files = new Set(sorted.map((record) => record.fileRef));
    const seasons = new Set(
      sorted.flatMap((record) => (record.season === null ? [] : [record.season])),
    );
    const [single] = seasons;
    const season = seasons.size === 1 ? (single ?? null) : null;
    const episode =
      kind === 'series' && files.size === 1 && first.season !== null && first.episode !== null
        ? `S${pad(first.season)}E${pad(first.episode)}`
        : null;
    const ref = { kind, slug: source.slug, itemId: first.groupId } as const;
    const targets: ImportGroup['targets'] = [{ kind, itemId: first.groupId }];
    if (kind === 'album' && first.artistId !== null)
      targets.push({ kind: 'artist', itemId: first.artistId });
    const title =
      first.byline === null
        ? first.title
        : kind === 'movie'
          ? `${first.title} (${first.byline})`
          : `${first.title} — ${first.byline}`;
    return [
      {
        key: `${source.id}:${kind}:${String(first.groupId)}:${first.downloadId ?? `#${String(first.id)}`}`,
        kind,
        groupId: first.groupId,
        targets,
        title,
        count: kind === 'movie' || kind === 'book' ? 1 : files.size,
        upgrade: sorted.some((record) =>
          upgraded.has(`${String(record.groupId)}:${String(record.fileRef)}`),
        ),
        episode,
        season,
        quality: last.quality,
        image: sorted.find((record) => record.image !== null)?.image ?? null,
        path: importFollowPath(ref),
      },
    ];
  });
}
