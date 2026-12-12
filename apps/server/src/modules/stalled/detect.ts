// SPDX-License-Identifier: AGPL-3.0-or-later
// Détection des téléchargements bloqués (fonctions pures, testées seules).
//
// - Torrent : qBittorrent le dit (`stalledDL` → état `stalled`) ; Transmission
//   et Deluge n'ont pas cet état : un torrent en téléchargement, incomplet,
//   sans source ni débit, est considéré bloqué.
// - File Radarr/Sonarr/Lidarr/Chaptarr : avertissement (`trackedDownloadStatus: warning`)
//   pendant le téléchargement. Les imports bloqués (avertissement après le
//   téléchargement) restent dans la ligne « import » d'« À traiter ».
//
// Un torrent et l'élément de file qui le suit (même identifiant de
// téléchargement, l'empreinte du torrent) ne font qu'un : le torrent garde la
// clé, l'élément de file apporte l'action « supprimer + liste noire + rechercher ».

import type {
  BookQueueItem,
  MovieQueueItem,
  MusicQueueItem,
  SeriesQueueItem,
  StalledReason,
  Torrent,
  TorrentClientId,
} from '@hubarr/shared';

export type QueueService = 'radarr' | 'sonarr' | 'lidarr' | 'chaptarr';
/**
 * Élément d'une file *arr : film, épisode, album (Lidarr, lot 35c) ou livre
 * (Chaptarr, lot 36c, instance unique).
 */
export type QueueItem = MovieQueueItem | SeriesQueueItem | MusicQueueItem | BookQueueItem;

export interface ArrLink {
  service: QueueService;
  slug: string;
  instance: string;
  queueId: number;
  /** Film, série, album ou livre de l'élément de file (lien de la notification, #488). */
  itemId: number | null;
}

export interface Candidate {
  key: string;
  /** Source dont dépend la ligne : si elle est injoignable, la ligne est gardée telle quelle. */
  source: string;
  name: string;
  reason: StalledReason;
  progress: number | null;
  message: string | null;
  client: TorrentClientId | null;
  /** Nom affiché de la source (client ou instance), pour la notification. */
  sourceName: string;
  downloadId: string | null;
  arr: ArrLink | null;
}

export interface QueueSource {
  service: QueueService;
  slug: string;
  instance: string;
  items: readonly QueueItem[];
}

export interface TorrentSource {
  client: TorrentClientId;
  label: string;
  torrents: readonly Torrent[];
}

export function isTorrentStalled(torrent: Torrent, client: TorrentClientId): boolean {
  if (torrent.state === 'stalled') return true;
  return (
    client !== 'qbittorrent' &&
    torrent.state === 'downloading' &&
    torrent.progress < 100 &&
    torrent.dlSpeed <= 0 &&
    torrent.seeds === 0
  );
}

const isMusic = (item: QueueItem): item is MusicQueueItem => 'albumTitle' in item;
const isBook = (item: QueueItem): item is BookQueueItem => 'bookTitle' in item;
/** Files v1 (Lidarr, Chaptarr) : champs `trackedDownload*`, messages aplatis. */
const isV1 = (item: QueueItem): item is MusicQueueItem | BookQueueItem =>
  isMusic(item) || isBook(item);

/** Film, série, album ou livre suivi par l'élément de file. */
function itemIdOf(item: QueueItem): number | null {
  if (isMusic(item)) return item.albumId;
  if (isBook(item)) return item.bookId;
  return 'movieId' in item ? item.movieId : item.seriesId;
}

/** État suivi de l'élément (noms des champs propres à Lidarr et Chaptarr). */
function trackedOf(item: QueueItem): { status: string; state: string } {
  return isV1(item)
    ? { status: item.trackedDownloadStatus ?? '', state: item.trackedDownloadState ?? '' }
    : { status: item.trackedStatus, state: item.trackedState };
}

export function isQueueItemStalled(item: QueueItem): boolean {
  const { status, state } = trackedOf(item);
  return status.toLowerCase() === 'warning' && state.toLowerCase() === 'downloading';
}

function titleOf(item: QueueItem): string {
  if (isMusic(item)) {
    const parts = [item.artistName, item.albumTitle].filter((part) => part !== null);
    return parts.length > 0 ? parts.join(' · ') : item.title;
  }
  if (isBook(item)) {
    const parts = [item.authorName, item.bookTitle].filter((part) => part !== null);
    return parts.length > 0 ? parts.join(' · ') : item.title;
  }
  return 'seriesTitle' in item ? `${item.seriesTitle} · ${item.episode}` : item.title;
}

const progressOf = (item: QueueItem): number | null =>
  item.size > 0 ? Math.round(((item.size - item.sizeleft) / item.size) * 1000) / 10 : null;

// Lidarr, Chaptarr : messages déjà aplatis (titre, puis messages) ; l'erreur prime.
const messageOf = (item: QueueItem): string | null =>
  isV1(item)
    ? (item.errorMessage ?? item.statusMessages[0] ?? null)
    : (item.statusMessages.flatMap((entry) => entry.messages)[0] ?? null);

/** Téléchargements bloqués des clients et des files, rapprochés par identifiant. */
export function detectStalled(
  torrentSources: readonly TorrentSource[],
  queueSources: readonly QueueSource[],
): Candidate[] {
  // Premier élément de file de chaque téléchargement (un pack de saison en couvre plusieurs).
  const queued = new Map<string, { item: QueueItem; source: QueueSource; queueId: number }>();
  for (const source of queueSources) {
    for (const item of source.items) {
      const id = item.downloadId?.toLowerCase();
      if (id === undefined || id === '' || item.id === null || queued.has(id)) continue;
      queued.set(id, { item, source, queueId: item.id });
    }
  }
  const link = (entry: { item: QueueItem; source: QueueSource; queueId: number }): ArrLink => ({
    service: entry.source.service,
    slug: entry.source.slug,
    instance: entry.source.instance,
    queueId: entry.queueId,
    itemId: itemIdOf(entry.item),
  });

  const result: Candidate[] = [];
  const claimed = new Set<string>();
  for (const source of torrentSources) {
    for (const torrent of source.torrents) {
      if (!isTorrentStalled(torrent, source.client)) continue;
      const id = torrent.hash.toLowerCase();
      const entry = queued.get(id);
      claimed.add(id);
      result.push({
        key: `torrent:${source.client}:${id}`,
        source: `torrent:${source.client}`,
        name: torrent.name,
        reason: 'no_peers',
        progress: torrent.progress,
        message: entry === undefined ? null : messageOf(entry.item),
        client: source.client,
        sourceName: source.label,
        downloadId: id,
        arr: entry === undefined ? null : link(entry),
      });
    }
  }
  for (const source of queueSources) {
    for (const item of source.items) {
      if (!isQueueItemStalled(item) || item.id === null) continue;
      const id = item.downloadId?.toLowerCase() ?? null;
      if (id !== null && claimed.has(id)) continue;
      if (id !== null) claimed.add(id);
      result.push({
        key: `arr:${source.service}:${source.slug}:${id ?? String(item.id)}`,
        source: `arr:${source.service}:${source.slug}`,
        name: titleOf(item),
        reason: 'arr_warning',
        progress: progressOf(item),
        message: messageOf(item),
        client: null,
        sourceName: source.instance,
        downloadId: id,
        arr: link({ item, source, queueId: item.id }),
      });
    }
  }
  return result;
}
