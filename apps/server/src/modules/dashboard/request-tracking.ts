// SPDX-License-Identifier: AGPL-3.0-or-later
// Suivi des demandes (#380) : étape réelle de chaque demande Seerr, en croisant
// la demande (statut Seerr), la fiche Radarr ou Sonarr correspondante (id TMDB
// du film ; id TheTVDB puis TMDB de la série) et sa file d'attente.
//
// Étapes : demandée → approuvée → recherchée → téléchargement → import →
// disponible. Un blocage (`issue`) accompagne l'étape où la demande s'arrête :
// envoi Seerr en échec, fiche non surveillée, aucune release pour un titre
// sorti, téléchargement en erreur, import bloqué.
//
// Fonctions pures : les lectures (Seerr, bibliothèques partagées, files
// partagées) sont faites par la route.

import type {
  Movie,
  MovieQueueItem,
  RequestTrackIssue,
  RequestTrackItem,
  RequestTrackStage,
  Series,
  SeriesQueueItem,
} from '@hubarr/shared';
import type { Owned } from '../media/library';

type Row = Record<string, unknown>;

const asRow = (value: unknown): Row =>
  typeof value === 'object' && value !== null ? (value as Row) : {};
const asInt = (value: unknown): number | null =>
  typeof value === 'number' && Number.isInteger(value) ? value : null;

/** Demande devenue disponible il y a moins de 48 h : encore montrée, en dernier. */
export const RECENTLY_AVAILABLE_MS = 48 * 3_600_000;

/** Seerr : `MediaRequestStatus` (1 en attente, 2 approuvée, 3 refusée, 4 en échec). */
const REQUEST_PENDING = 1;
const REQUEST_DECLINED = 3;
const REQUEST_FAILED = 4;
/** Seerr : `MediaStatus` du média (5 disponible). */
const MEDIA_AVAILABLE = 5;

/** Fiches et files d'attente lues pour le suivi, indexées pour la correspondance. */
export interface TrackingSources {
  movies: ReadonlyMap<number, Owned<Movie>>;
  seriesByTvdb: ReadonlyMap<number, Owned<Series>>;
  seriesByTmdb: ReadonlyMap<number, Owned<Series>>;
  /** Files d'attente par instance (`slug`). */
  movieQueues: ReadonlyMap<string, readonly MovieQueueItem[]>;
  seriesQueues: ReadonlyMap<string, readonly SeriesQueueItem[]>;
}

/** Index des bibliothèques : la première instance qui présente un titre l'emporte. */
export function indexLibraries(
  movies: readonly Owned<Movie>[],
  series: readonly Owned<Series>[],
): Pick<TrackingSources, 'movies' | 'seriesByTvdb' | 'seriesByTmdb'> {
  const byTmdb = new Map<number, Owned<Movie>>();
  for (const owned of movies) {
    const id = owned.item.tmdbId;
    if (id !== null && id > 0 && !byTmdb.has(id)) byTmdb.set(id, owned);
  }
  const byTvdb = new Map<number, Owned<Series>>();
  const seriesTmdb = new Map<number, Owned<Series>>();
  for (const owned of series) {
    const { tvdbId, tmdbId } = owned.item;
    if (tvdbId !== null && tvdbId > 0 && !byTvdb.has(tvdbId)) byTvdb.set(tvdbId, owned);
    if (tmdbId !== null && tmdbId > 0 && !seriesTmdb.has(tmdbId)) seriesTmdb.set(tmdbId, owned);
  }
  return { movies: byTmdb, seriesByTvdb: byTvdb, seriesByTmdb: seriesTmdb };
}

/** Étape, blocage et progression d'une demande. */
export type TrackState = Pick<
  RequestTrackItem,
  'stage' | 'issue' | 'progress' | 'eta' | 'episodes' | 'target'
>;

type QueueLike = Pick<
  MovieQueueItem,
  'size' | 'sizeleft' | 'status' | 'trackedState' | 'trackedStatus' | 'eta'
>;

const state = (
  stage: RequestTrackStage,
  issue: RequestTrackIssue | null = null,
  extra: Partial<TrackState> = {},
): TrackState => ({
  stage,
  issue,
  progress: null,
  eta: null,
  episodes: null,
  target: null,
  ...extra,
});

/**
 * Étape des éléments de la file d'une fiche : un import bloqué ou une erreur
 * l'emporte ; sinon l'import en cours, puis le téléchargement (progression
 * cumulée, fin estimée la plus lointaine).
 */
export function queueStage(items: readonly QueueLike[]): Partial<TrackState> | null {
  if (items.length === 0) return null;
  if (items.some((i) => i.trackedState === 'importBlocked'))
    return { stage: 'importing', issue: 'import_blocked' };
  const size = items.reduce((sum, i) => sum + Math.max(0, i.size), 0);
  const left = items.reduce((sum, i) => sum + Math.max(0, i.sizeleft), 0);
  const progress = size > 0 ? Math.round(((size - left) / size) * 100) : 0;
  const eta = items.reduce<string | null>(
    (latest, i) => (i.eta !== null && (latest === null || i.eta > latest) ? i.eta : latest),
    null,
  );
  if (items.some((i) => i.trackedStatus === 'error' || i.status === 'failed'))
    return { stage: 'downloading', issue: 'download_error', progress, eta };
  if (items.every((i) => i.trackedState === 'importPending' || i.trackedState === 'importing'))
    return { stage: 'importing', issue: null };
  if (items.some((i) => i.trackedStatus === 'warning'))
    return { stage: 'downloading', issue: 'download_error', progress, eta };
  return { stage: 'downloading', issue: null, progress, eta };
}

/** État d'une demande de film. */
function movieState(sources: TrackingSources, tmdbId: number): TrackState {
  const owned = sources.movies.get(tmdbId);
  if (owned === undefined || owned.item.id === null) return state('approved');
  const target = { service: 'radarr' as const, slug: owned.slug, id: owned.item.id };
  const queued = (sources.movieQueues.get(owned.slug) ?? []).filter(
    (q) => q.movieId === owned.item.id,
  );
  const fromQueue = queueStage(queued);
  if (fromQueue !== null) return { ...state('downloading'), ...fromQueue, target };
  if (owned.item.hasFile) return state('importing', null, { target });
  if (!owned.item.monitored) return state('searching', 'not_monitored', { target });
  // Titre sorti sans fichier ni téléchargement : aucune release trouvée.
  const released = owned.item.status === 'released';
  return state('searching', released ? 'no_release' : null, { target });
}

/** État d'une demande de série. */
function seriesState(sources: TrackingSources, tvdbId: number | null, tmdbId: number): TrackState {
  const owned =
    (tvdbId === null ? undefined : sources.seriesByTvdb.get(tvdbId)) ??
    sources.seriesByTmdb.get(tmdbId);
  if (owned === undefined || owned.item.id === null) return state('approved');
  const target = { service: 'sonarr' as const, slug: owned.slug, id: owned.item.id };
  const { episodeCount, episodeFileCount } = owned.item;
  const episodes = { have: episodeFileCount, total: episodeCount };
  const queued = (sources.seriesQueues.get(owned.slug) ?? []).filter(
    (q) => q.seriesId === owned.item.id,
  );
  const fromQueue = queueStage(queued);
  if (fromQueue !== null) return { ...state('downloading'), ...fromQueue, episodes, target };
  if (episodeCount > 0 && episodeFileCount >= episodeCount)
    return state('importing', null, { episodes, target });
  if (!owned.item.monitored) return state('searching', 'not_monitored', { episodes, target });
  // Épisodes diffusés sans fichier ni téléchargement : aucune release trouvée.
  return state('searching', episodeCount > 0 ? 'no_release' : null, { episodes, target });
}

/**
 * État d'une demande Seerr ; `null` pour une demande à ne pas montrer
 * (refusée, sans id TMDB, ou disponible depuis plus de 48 h).
 */
export function trackRequest(row: Row, sources: TrackingSources, now: number): TrackState | null {
  const status = asInt(row.status);
  if (status === REQUEST_DECLINED) return null;
  const media = asRow(row.media);
  const tmdbId = asInt(media.tmdbId);
  if (tmdbId === null || tmdbId <= 0) return null;
  if (media.status === MEDIA_AVAILABLE) {
    const updated = [media.updatedAt, row.updatedAt].find((v) => typeof v === 'string');
    const at = typeof updated === 'string' ? Date.parse(updated) : Number.NaN;
    if (!Number.isFinite(at) || now - at > RECENTLY_AVAILABLE_MS) return null;
    return state('available');
  }
  if (status === REQUEST_PENDING) return state('requested');
  if (status === REQUEST_FAILED) return state('approved', 'seerr_failed');
  const type = media.mediaType ?? row.type;
  return type === 'tv'
    ? seriesState(sources, asInt(media.tvdbId), tmdbId)
    : movieState(sources, tmdbId);
}

/** Titre de la fiche Radarr ou Sonarr d'une demande (repli sans TMDB). */
export function libraryTitle(row: Row, sources: TrackingSources): string | null {
  const media = asRow(row.media);
  const tmdbId = asInt(media.tmdbId);
  if (tmdbId === null) return null;
  if ((media.mediaType ?? row.type) !== 'tv') return sources.movies.get(tmdbId)?.item.title ?? null;
  const tvdbId = asInt(media.tvdbId);
  const owned =
    (tvdbId === null ? undefined : sources.seriesByTvdb.get(tvdbId)) ??
    sources.seriesByTmdb.get(tmdbId);
  return owned?.item.title ?? null;
}

/** Rang d'affichage : bloquées d'abord, puis en cours, disponibles en dernier. */
export function trackRank(track: Pick<TrackState, 'stage' | 'issue'>): number {
  if (track.issue !== null) return 0;
  return track.stage === 'available' ? 2 : 1;
}
