// SPDX-License-Identifier: AGPL-3.0-or-later
// Téléchargements unifiés (design/cinema/DESIGN.md §4 bis) : torrents (qBittorrent,
// Transmission, Deluge) et éléments Usenet (SABnzbd, NZBGet) ramenés à une
// même ligne — état commun, progression, débits, fin estimée, date d'ajout —
// pour une seule liste filtrable par client, état et catégorie, et triable.

import type { ProgressTone } from '../../components/ds/progress';
import type {
  DownloadSort,
  Torrent,
  TorrentFilter,
  TorrentClientId,
  TorrentState,
  UsenetClientId,
  UsenetDownload,
  UsenetStatus,
} from '@hubarr/shared';

/** États communs proposés au filtre « État ». */
export const DOWNLOAD_STATES = [
  'downloading',
  'seeding',
  'paused',
  'queued',
  'error',
  'completed',
] as const;
export type DownloadState = (typeof DOWNLOAD_STATES)[number];

export type DownloadClient = TorrentClientId | UsenetClientId;

export interface DownloadRow {
  key: string;
  client: DownloadClient;
  kind: 'torrent' | 'usenet';
  /** Hash du torrent ou identifiant de l'élément Usenet. */
  id: string;
  name: string;
  state: DownloadState;
  /** Clé i18n du libellé de l'état précis du client. */
  labelKey: string;
  category: string;
  /** 0 à 100. */
  progress: number;
  size: number;
  down: number;
  up: number;
  /** Secondes restantes, `null` si inconnu. */
  eta: number | null;
  /** En pause : l'action proposée est la reprise. */
  paused: boolean;
  /** Ajout au client (secondes Unix), `null` si inconnu (NZBGet). */
  addedAt: number | null;
  /** Page de la release sur l'indexeur (venu de Radarr/Sonarr, #428). */
  infoUrl: string | null;
}

const TORRENT_STATE: Record<TorrentState, DownloadState> = {
  downloading: 'downloading',
  stalled: 'downloading',
  checking: 'downloading',
  moving: 'downloading',
  seeding: 'seeding',
  paused: 'paused',
  queued: 'queued',
  error: 'error',
  completed: 'completed',
  unknown: 'queued',
};

const USENET_STATE: Record<UsenetStatus, DownloadState> = {
  downloading: 'downloading',
  fetching: 'downloading',
  verifying: 'downloading',
  extracting: 'downloading',
  moving: 'downloading',
  queued: 'queued',
  paused: 'paused',
  completed: 'completed',
  failed: 'error',
  unknown: 'queued',
};

/** Couleur (thème) du point d'état. */
export const DOWNLOAD_STATE_COLORS: Record<DownloadState, string> = {
  downloading: 'primary',
  seeding: 'success',
  paused: 'warning',
  queued: 'info',
  error: 'error',
  completed: 'success',
};

/**
 * Couleur du rail d'avancement (design/cinema/DESIGN.md §4 Téléchargements) :
 * `error` en erreur, `success` à 100 % ou en envoi, warning en pause,
 * `primary` sinon (en cours, en attente).
 */
export function downloadTone(state: DownloadState, progress: number): ProgressTone {
  if (state === 'error') return 'error';
  if (progress >= 100 || state === 'seeding' || state === 'completed') return 'done';
  if (state === 'paused') return 'warning';
  return 'active';
}
export const torrentTone = (torrent: Pick<Torrent, 'state' | 'progress'>): ProgressTone =>
  downloadTone(TORRENT_STATE[torrent.state], torrent.progress);
export const usenetTone = (item: Pick<UsenetDownload, 'status' | 'percentage'>): ProgressTone =>
  downloadTone(USENET_STATE[item.status], item.percentage);

export function torrentRow(
  client: TorrentClientId,
  torrent: Torrent,
  infoUrl: string | null = null,
): DownloadRow {
  return {
    key: `${client}:${torrent.hash}`,
    client,
    kind: 'torrent',
    id: torrent.hash,
    name: torrent.name,
    state: TORRENT_STATE[torrent.state],
    labelKey: `qbittorrent.state.${torrent.state}`,
    category: torrent.category,
    progress: torrent.progress,
    size: torrent.size,
    down: torrent.dlSpeed,
    up: torrent.upSpeed,
    eta: torrent.eta,
    paused: torrent.state === 'paused',
    addedAt: torrent.addedOn,
    infoUrl,
  };
}

export function usenetRow(
  client: UsenetClientId,
  item: UsenetDownload,
  infoUrl: string | null = null,
): DownloadRow {
  return {
    key: `${client}:${item.id}`,
    client,
    kind: 'usenet',
    id: item.id,
    name: item.name,
    state: USENET_STATE[item.status],
    labelKey: `usenet.status.${item.status}`,
    category: item.category,
    progress: item.percentage,
    size: item.size,
    down: item.speed,
    up: 0,
    eta: item.eta,
    paused: item.status === 'paused',
    addedAt: item.addedAt ?? null,
    infoUrl,
  };
}

/** Filtre « État » : un état commun, « actifs » (débit en cours) ou tous. */
export type DownloadStateFilter = DownloadState | 'active' | 'all';

export interface DownloadFilters {
  client: DownloadClient | 'all';
  state: DownloadStateFilter;
  category: string;
}

/**
 * Filtre « État » par défaut d'après le profil (filtre des torrents) : les
 * filtres propres aux torrents sont ramenés aux états communs (« bloqués »
 * sont en téléchargement).
 */
export function stateFilterFromPreference(preference: TorrentFilter): DownloadStateFilter {
  switch (preference) {
    case 'stalled':
      return 'downloading';
    case 'all':
    case 'active':
    case 'downloading':
    case 'seeding':
    case 'paused':
    case 'completed':
    case 'error':
      return preference;
  }
}

const STATE_ORDER: Record<DownloadState, number> = {
  downloading: 0,
  queued: 1,
  paused: 2,
  error: 3,
  seeding: 4,
  completed: 5,
};

/** Valeur absente (date, fin inconnue) toujours en dernier. */
const last = (value: number | null, descending: boolean) =>
  value === null ? Number.POSITIVE_INFINITY : descending ? -value : value;

function compare(sort: DownloadSort, a: DownloadRow, b: DownloadRow): number {
  switch (sort) {
    case 'activity':
      return STATE_ORDER[a.state] - STATE_ORDER[b.state] || b.down - a.down;
    case 'added':
      return last(a.addedAt, true) - last(b.addedAt, true);
    case 'name':
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base', numeric: true });
    case 'progress':
      return b.progress - a.progress;
    case 'size':
      return b.size - a.size;
    case 'down':
      return b.down - a.down;
    case 'up':
      return b.up - a.up;
    case 'eta':
      return last(a.eta, false) - last(b.eta, false);
  }
}

/** Lignes retenues par les filtres, dans l'ordre du tri (actifs d'abord par défaut). */
export function filterRows(
  rows: readonly DownloadRow[],
  filters: DownloadFilters,
  sort: DownloadSort = 'activity',
): DownloadRow[] {
  return rows
    .filter(
      (row) =>
        (filters.client === 'all' || row.client === filters.client) &&
        (filters.state === 'all' ||
          (filters.state === 'active'
            ? row.down > 0 || row.up > 0
            : row.state === filters.state)) &&
        (filters.category === '' || row.category === filters.category),
    )
    .sort((a, b) => compare(sort, a, b) || a.name.localeCompare(b.name));
}
