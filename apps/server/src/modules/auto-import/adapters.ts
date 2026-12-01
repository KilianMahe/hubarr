// SPDX-License-Identifier: AGPL-3.0-or-later
// Import automatique (lot 12) : un adaptateur par service, pour que le
// planificateur (`planner.ts`) ne connaisse ni Radarr ni Sonarr. Chaque
// adaptateur lit la file, la bibliothèque, l'aperçu de l'import manuel,
// l'historique du grab et l'analyseur de noms, et les ramène aux faits de
// `match.ts` ; il revalide puis importe les fichiers retenus par le même
// chemin que l'import manuel de la file (`media/manual-import.ts`).

import type { ArrKind } from '@hubarr/shared';
import type { RadarrClient } from '../../integrations/radarr/client';
import type {
  RadarrManualImportResource,
  RadarrMovieResource,
  RadarrParseResource,
  RadarrQueueResource,
} from '../../integrations/radarr/types';
import type { SonarrClient } from '../../integrations/sonarr/client';
import type {
  SonarrEpisodeResource,
  SonarrManualImportResource,
  SonarrParseResource,
  SonarrQueueResource,
  SonarrSeriesResource,
} from '../../integrations/sonarr/types';
import {
  episodeImportFiles,
  movieImportFiles,
  normalizeEpisodePreview,
  normalizeMoviePreview,
  type PreviewResource,
} from '../media/manual-import';
import { normalizeTitle, type LibraryTitle, type ParsedName, type SeriesEpisode } from './match';

/** Téléchargement terminé que l'application n'a pas importé. */
export interface BlockedDownload {
  downloadId: string;
  title: string;
  message: string | null;
  /** Film ou série de l'élément de la file (s'il est connu). */
  targetId: number | null;
  episodeIds: number[];
}

/** Fichier de l'aperçu ramené aux champs utiles à la décision. */
export interface PreviewFile {
  path: string;
  name: string;
  size: number;
  appId: number | null;
  appEpisodeIds: number[];
  rejections: string[];
}

/** Fichier retenu, prêt à être revalidé puis importé. */
export interface ImportChoice {
  path: string;
  targetId: number;
  episodeIds: number[];
}

export interface AutoImportAdapter {
  kind: ArrKind;
  blockedDownloads(): Promise<BlockedDownload[]>;
  library(): Promise<LibraryTitle[]>;
  /** Épisodes d'une série (Sonarr ; vide pour Radarr). */
  episodes(seriesId: number): Promise<SeriesEpisode[]>;
  preview(downloadId: string): Promise<PreviewFile[]>;
  grabs(downloadId: string): Promise<{ ids: number[]; episodeIds: number[] }>;
  parse(title: string): Promise<ParsedName | null>;
  /** Motifs de refus de l'application pour chaque fichier retenu (par chemin). */
  check(downloadId: string, choices: readonly ImportChoice[]): Promise<Map<string, string[]>>;
  /** Lance l'import (commande `ManualImport`). */
  import(downloadId: string, choices: readonly ImportChoice[]): Promise<void>;
}

/** États d'un téléchargement terminé en attente d'import. */
const WAITING_STATES = new Set(['importPending', 'importBlocked']);

/**
 * Import bloqué : l'application le dit (`importBlocked`) ou laisse un
 * avertissement sur un import en attente (« Unknown Movie »…).
 */
export function isImportStuck(record: {
  trackedDownloadState?: string | null;
  trackedDownloadStatus?: string | null;
  downloadId?: string | null;
}): boolean {
  if ((record.downloadId ?? '') === '') return false;
  const state = record.trackedDownloadState ?? '';
  if (!WAITING_STATES.has(state)) return false;
  return state === 'importBlocked' || record.trackedDownloadStatus === 'warning';
}

const positive = (value: number | null | undefined): number | null =>
  typeof value === 'number' && value > 0 ? value : null;

/** Valeurs strictement positives (identifiants, années). */
const present = (values: readonly (number | null | undefined)[]): number[] =>
  values.map(positive).filter((value): value is number => value !== null);

const messageOf = (record: RadarrQueueResource | SonarrQueueResource): string | null =>
  (record.statusMessages ?? []).flatMap((status) => status.messages ?? [])[0] ?? null;

/** Éléments de la file bloqués à l'import, un par téléchargement. */
function blocked(
  records: readonly (RadarrQueueResource | SonarrQueueResource)[],
  targetOf: (record: RadarrQueueResource | SonarrQueueResource) => number | null,
  episodeOf: (record: RadarrQueueResource | SonarrQueueResource) => number | null,
): BlockedDownload[] {
  const byId = new Map<string, BlockedDownload>();
  for (const record of records) {
    if (!isImportStuck(record)) continue;
    const downloadId = record.downloadId ?? '';
    const known = byId.get(downloadId);
    const episode = episodeOf(record);
    if (known !== undefined) {
      if (episode !== null) known.episodeIds.push(episode);
      continue;
    }
    byId.set(downloadId, {
      downloadId,
      title: record.title ?? downloadId,
      message: messageOf(record),
      targetId: targetOf(record),
      episodeIds: episode === null ? [] : [episode],
    });
  }
  return [...byId.values()];
}

function libraryTitle(
  entry: RadarrMovieResource | SonarrSeriesResource,
  extra: (string | null | undefined)[],
  years: (number | null | undefined)[],
): LibraryTitle | null {
  if (entry.id === undefined) return null;
  const titles = [entry.title, ...extra, ...(entry.alternateTitles ?? []).map((alt) => alt.title)]
    .filter((title): title is string => typeof title === 'string' && title !== '')
    .map(normalizeTitle)
    .filter((title) => title !== '');
  return {
    id: entry.id,
    title: entry.title ?? '',
    year: positive(entry.year),
    years: present(years),
    titles: [...new Set(titles)],
  };
}

const ids = (values: readonly (number | null | undefined)[]): number[] => [
  ...new Set(present(values)),
];

const rejectionsOf = (resource: { rejections?: { reason?: string | null }[] | null }) =>
  (resource.rejections ?? []).flatMap((rejection) => (rejection.reason ? [rejection.reason] : []));

/** Aperçu indexé par chemin (les fichiers retenus en viennent tous). */
function previewOf<T extends PreviewResource>(previews: readonly T[], path: string): T | undefined {
  return previews.find((preview) => preview.path === path);
}

/** Champs de l'import manuel repris de l'aperçu (qualité, langues, groupe). */
function importFields(preview: PreviewResource) {
  const normalized = normalizeMoviePreview(preview);
  return {
    path: normalized.path,
    qualityId: normalized.quality?.id ?? 0,
    languages: normalized.languages,
    releaseGroup: normalized.releaseGroup,
  };
}

export function radarrAdapter(client: RadarrClient): AutoImportAdapter {
  const previews = new Map<string, RadarrManualImportResource[]>();
  const previewResources = async (downloadId: string) => {
    const cached = previews.get(downloadId);
    if (cached !== undefined) return cached;
    const fresh = await client.manualImportPreview({ downloadId }, false);
    previews.set(downloadId, fresh);
    return fresh;
  };
  return {
    kind: 'radarr',
    async blockedDownloads() {
      return blocked(
        await client.rawQueueAll(),
        (record) => positive((record as RadarrQueueResource).movieId),
        () => null,
      );
    },
    async library() {
      return (await client.rawMovies()).flatMap((movie) => {
        const entry = libraryTitle(movie, [movie.originalTitle], [movie.year, movie.secondaryYear]);
        return entry === null ? [] : [entry];
      });
    },
    async episodes() {
      return [];
    },
    async preview(downloadId) {
      return (await previewResources(downloadId)).map((resource) => {
        const file = normalizeMoviePreview(resource);
        return {
          path: file.path,
          name: file.name,
          size: file.size,
          appId: file.movie?.id ?? null,
          appEpisodeIds: [],
          rejections: file.rejections,
        };
      });
    },
    async grabs(downloadId) {
      const records = await client.grabHistory(downloadId);
      return { ids: ids(records.map((record) => record.movieId)), episodeIds: [] };
    },
    async parse(title) {
      return normalizeRadarrParse(await client.parse(title));
    },
    async check(downloadId, choices) {
      const resources = await previewResources(downloadId);
      const results = await client.reprocessManualImport(
        choices.flatMap((choice) => {
          const preview = previewOf(resources, choice.path);
          if (preview === undefined) return [];
          return [
            {
              path: choice.path,
              movieId: choice.targetId,
              downloadId,
              ...(preview.quality === undefined ? {} : { quality: preview.quality }),
              languages: preview.languages ?? [],
              releaseGroup: preview.releaseGroup ?? null,
              indexerFlags: preview.indexerFlags ?? 0,
            },
          ];
        }),
      );
      return new Map(results.map((result) => [result.path ?? '', rejectionsOf(result)]));
    },
    async import(downloadId, choices) {
      const resources = await previewResources(downloadId);
      const files = movieImportFiles(
        resources,
        {
          files: choices.flatMap((choice) => {
            const preview = previewOf(resources, choice.path);
            return preview === undefined
              ? []
              : [{ ...importFields(preview), movieId: choice.targetId }];
          }),
        },
        [],
        downloadId,
      );
      await client.manualImport(files, 'auto');
    },
  };
}

export function normalizeRadarrParse(resource: RadarrParseResource | null): ParsedName | null {
  const info = resource?.parsedMovieInfo;
  if (resource === null || info === undefined) return null;
  const titles = info.movieTitles ?? [];
  return {
    matchId: positive(resource.movie?.id),
    titles: titles.length > 0 ? titles : info.primaryMovieTitle ? [info.primaryMovieTitle] : [],
    year: positive(info.year),
    seasonNumber: null,
    episodeNumbers: [],
    absoluteEpisodeNumbers: [],
    airDate: null,
    episodeIds: [],
  };
}

export function normalizeSonarrParse(resource: SonarrParseResource | null): ParsedName | null {
  const info = resource?.parsedEpisodeInfo;
  if (resource === null || info === undefined) return null;
  return {
    matchId: positive(resource.series?.id),
    titles: info.seriesTitle ? [info.seriesTitle] : [],
    year: positive(info.seriesTitleInfo?.year),
    seasonNumber: typeof info.seasonNumber === 'number' ? info.seasonNumber : null,
    episodeNumbers: info.episodeNumbers ?? [],
    absoluteEpisodeNumbers: info.absoluteEpisodeNumbers ?? [],
    airDate: info.airDate ? info.airDate.slice(0, 10) : null,
    episodeIds: ids((resource.episodes ?? []).map((episode) => episode.id)),
  };
}

export function seriesEpisode(episode: SonarrEpisodeResource): SeriesEpisode | null {
  if (episode.id === undefined) return null;
  return {
    id: episode.id,
    seasonNumber: episode.seasonNumber ?? 0,
    episodeNumber: episode.episodeNumber ?? 0,
    absoluteEpisodeNumber: positive(episode.absoluteEpisodeNumber),
    airDate: episode.airDate ? episode.airDate.slice(0, 10) : null,
  };
}

export function sonarrAdapter(client: SonarrClient): AutoImportAdapter {
  const previews = new Map<string, SonarrManualImportResource[]>();
  const episodes = new Map<number, SeriesEpisode[]>();
  const previewResources = async (downloadId: string) => {
    const cached = previews.get(downloadId);
    if (cached !== undefined) return cached;
    const fresh = await client.manualImportPreview(null, downloadId, false);
    previews.set(downloadId, fresh);
    return fresh;
  };
  const episodesOf = async (seriesId: number) => {
    const cached = episodes.get(seriesId);
    if (cached !== undefined) return cached;
    const fresh = (await client.episodes(seriesId)).flatMap((episode) => {
      const entry = seriesEpisode(episode);
      return entry === null ? [] : [entry];
    });
    episodes.set(seriesId, fresh);
    return fresh;
  };
  const seasonOf = (seriesId: number, episodeIds: readonly number[]): number | null =>
    episodes.get(seriesId)?.find((episode) => episode.id === episodeIds[0])?.seasonNumber ?? null;
  return {
    kind: 'sonarr',
    async blockedDownloads() {
      return blocked(
        await client.rawQueueAll(),
        (record) => positive((record as SonarrQueueResource).seriesId),
        (record) => positive((record as SonarrQueueResource).episodeId),
      );
    },
    async library() {
      return (await client.rawSeriesList()).flatMap((series) => {
        const entry = libraryTitle(series, [], [series.year]);
        return entry === null ? [] : [entry];
      });
    },
    episodes: episodesOf,
    async preview(downloadId) {
      return (await previewResources(downloadId)).map((resource) => {
        const file = normalizeEpisodePreview(resource);
        return {
          path: file.path,
          name: file.name,
          size: file.size,
          appId: file.series?.id ?? null,
          appEpisodeIds: file.episodes.map((episode) => episode.id),
          rejections: file.rejections,
        };
      });
    },
    async grabs(downloadId) {
      const records = await client.grabHistory(downloadId);
      return {
        ids: ids(records.map((record) => record.seriesId)),
        episodeIds: ids(records.map((record) => record.episodeId)),
      };
    },
    async parse(title) {
      return normalizeSonarrParse(await client.parse(title));
    },
    async check(downloadId, choices) {
      const resources = await previewResources(downloadId);
      const results = await client.reprocessManualImport(
        choices.flatMap((choice) => {
          const preview = previewOf(resources, choice.path);
          if (preview === undefined) return [];
          return [
            {
              path: choice.path,
              seriesId: choice.targetId,
              seasonNumber: seasonOf(choice.targetId, choice.episodeIds),
              episodeIds: [...choice.episodeIds],
              downloadId,
              ...(preview.quality === undefined ? {} : { quality: preview.quality }),
              languages: preview.languages ?? [],
              releaseGroup: preview.releaseGroup ?? null,
              indexerFlags: preview.indexerFlags ?? 0,
              ...(preview.releaseType === undefined ? {} : { releaseType: preview.releaseType }),
            },
          ];
        }),
      );
      return new Map(results.map((result) => [result.path ?? '', rejectionsOf(result)]));
    },
    async import(downloadId, choices) {
      const resources = await previewResources(downloadId);
      const files = episodeImportFiles(
        resources,
        {
          files: choices.flatMap((choice) => {
            const preview = previewOf(resources, choice.path);
            return preview === undefined
              ? []
              : [
                  {
                    ...importFields(preview),
                    seriesId: choice.targetId,
                    episodeIds: [...choice.episodeIds],
                  },
                ];
          }),
        },
        [],
        downloadId,
      );
      await client.manualImport(files);
    },
  };
}
