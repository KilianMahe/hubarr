// SPDX-License-Identifier: AGPL-3.0-or-later
// Import automatique (lot 12) : plan d'une instance. Lit les téléchargements
// bloqués à l'import et leurs faits (aperçu, grab, analyseur, bibliothèque)
// par l'adaptateur du service, décide fichier par fichier (`match.ts`), puis
// fait revalider les fichiers retenus par l'application : un refus restant
// (« Not an upgrade »…) écarte le fichier. Le plan sert tel quel à l'aperçu ;
// `importPlanned` lance ensuite les imports.

import type { AutoImportFile, AutoImportItem } from '@hubarr/shared';
import type { AutoImportAdapter, ImportChoice } from './adapters';
import {
  candidatesOf,
  decideBookDownload,
  decideDownload,
  decideMusicDownload,
  type DownloadFacts,
  type FileDecision,
  type LibraryTitle,
  type SeriesEpisode,
} from './match';

export interface PlannedDownload {
  item: AutoImportItem;
  /** Fichiers à importer (vérifiés par l'application). */
  choices: ImportChoice[];
}

export interface Plan {
  downloads: PlannedDownload[];
  /** Instance ou téléchargement injoignable pendant la lecture. */
  failed: boolean;
}

interface Logger {
  warn(object: object, message: string): void;
}

const baseName = (path: string): string => path.split(/[\\/]/).pop() ?? path;
const unique = (values: readonly number[]): number[] => [...new Set(values)];

function fileOf(
  decision: FileDecision,
  library: ReadonlyMap<number, LibraryTitle>,
  episodes: ReadonlyMap<number, SeriesEpisode[]>,
): AutoImportFile {
  const target = decision.targetId === null ? undefined : library.get(decision.targetId);
  const known = decision.targetId === null ? [] : (episodes.get(decision.targetId) ?? []);
  return {
    path: decision.file.path,
    name: decision.file.name,
    size: decision.file.size,
    import: decision.import,
    source: decision.source,
    reason: decision.reason,
    rejections: decision.rejections,
    target: target === undefined ? null : { id: target.id, title: target.title, year: target.year },
    episodes: decision.episodeIds.flatMap((id) => {
      const episode = known.find((entry) => entry.id === id);
      return episode === undefined
        ? []
        : [{ id, seasonNumber: episode.seasonNumber, episodeNumber: episode.episodeNumber }];
    }),
  };
}

/** Revalidation par l'application ; les fichiers refusés (ou non vérifiés) sont écartés. */
async function check(
  adapter: AutoImportAdapter,
  downloadId: string,
  decisions: FileDecision[],
): Promise<FileDecision[]> {
  const chosen = decisions.filter((decision) => decision.import);
  if (chosen.length === 0) return decisions;
  let rejections: Map<string, string[]> | null;
  try {
    rejections = await adapter.check(
      downloadId,
      chosen.map((decision) => ({
        path: decision.file.path,
        targetId: decision.targetId ?? 0,
        episodeIds: decision.episodeIds,
      })),
    );
  } catch {
    rejections = null;
  }
  return decisions.map((decision) => {
    if (!decision.import) return decision;
    const found = rejections?.get(decision.file.path);
    if (found === undefined) return { ...decision, import: false, reason: 'check_failed' };
    if (found.length > 0) {
      return { ...decision, import: false, reason: 'rejected', rejections: found };
    }
    return decision;
  });
}

/** Plan d'une instance : rien n'est modifié. */
export async function planInstance(adapter: AutoImportAdapter, log: Logger): Promise<Plan> {
  const blocked = await adapter.blockedDownloads();
  if (blocked.length === 0) return { downloads: [], failed: false };
  const libraryList = await adapter.library();
  const library = new Map(libraryList.map((entry) => [entry.id, entry]));
  const episodes = new Map<number, SeriesEpisode[]>();
  const downloads: PlannedDownload[] = [];
  let failed = false;

  for (const download of blocked) {
    try {
      const [files, grabs, releaseParse] = await Promise.all([
        adapter.preview(download.downloadId),
        adapter.grabs(download.downloadId),
        adapter.parse(download.title),
      ]);
      const parses = await Promise.all(files.map((file) => adapter.parse(baseName(file.name))));
      // Lidarr, Chaptarr : albums ou livres identifiés, libellés pour l'affichage
      // (pas de bibliothèque lue).
      for (const file of files) {
        if (file.appId !== null && file.appLabel != null && !library.has(file.appId)) {
          library.set(file.appId, {
            id: file.appId,
            title: file.appLabel.title,
            year: file.appLabel.year,
            years: [],
            titles: [],
          });
        }
      }
      const facts: DownloadFacts = {
        downloadId: download.downloadId,
        title: download.title,
        message: download.message,
        grabIds: unique([...(download.targetId === null ? [] : [download.targetId]), ...grabs.ids]),
        grabEpisodeIds: unique([...download.episodeIds, ...grabs.episodeIds]),
        releaseParse,
        files: files.map((file, index) => ({ ...file, parse: parses[index] ?? null })),
      };
      if (adapter.kind === 'sonarr') {
        const seriesIds = unique(
          facts.files.flatMap((file) =>
            candidatesOf(adapter.kind, file, facts, libraryList).map((candidate) => candidate.id),
          ),
        ).filter((id) => library.has(id) && !episodes.has(id));
        for (const id of seriesIds) episodes.set(id, await adapter.episodes(id));
      }
      const decided =
        adapter.kind === 'lidarr'
          ? decideMusicDownload(facts)
          : adapter.kind === 'chaptarr'
            ? decideBookDownload(facts)
            : decideDownload(adapter.kind, facts, libraryList, (id) => episodes.get(id) ?? []);
      const decisions = await check(adapter, download.downloadId, decided);
      downloads.push({
        item: {
          downloadId: download.downloadId,
          title: download.title,
          message: download.message,
          files: decisions.map((decision) => fileOf(decision, library, episodes)),
          imported: null,
        },
        choices: decisions
          .filter((decision) => decision.import && decision.targetId !== null)
          .map((decision) => ({
            path: decision.file.path,
            targetId: decision.targetId ?? 0,
            episodeIds: decision.episodeIds,
          })),
      });
    } catch (error) {
      // Un téléchargement illisible n'empêche pas de traiter les suivants.
      failed = true;
      log.warn(
        { err: error, service: adapter.kind, downloadId: download.downloadId },
        'import automatique : téléchargement illisible',
      );
    }
  }
  return { downloads, failed };
}

/** Lance les imports du plan ; `item.imported` dit si la commande est partie. */
export async function importPlanned(
  adapter: AutoImportAdapter,
  plan: Plan,
  log: Logger,
): Promise<PlannedDownload[]> {
  const result: PlannedDownload[] = [];
  for (const download of plan.downloads) {
    if (download.choices.length === 0) {
      result.push(download);
      continue;
    }
    try {
      await adapter.import(download.item.downloadId, download.choices);
      result.push({ ...download, item: { ...download.item, imported: true } });
    } catch (error) {
      log.warn(
        { err: error, service: adapter.kind, downloadId: download.item.downloadId },
        'import automatique : import refusé',
      );
      result.push({ ...download, item: { ...download.item, imported: false } });
    }
  }
  return result;
}
