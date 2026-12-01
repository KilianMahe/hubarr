// SPDX-License-Identifier: AGPL-3.0-or-later
// Fichiers orphelins (lot 16) : calcul et actions.
//
// Le calcul est la tâche planifiée `orphan_files` (Paramètres › Tâches
// planifiées), lancée aussi depuis la page. Pour chaque instance Radarr/Sonarr :
// dossiers racines, titres et vidéos suivies, puis contenu de chaque dossier
// par l'explorateur de l'instance (`/api/v3/filesystem`, un appel par dossier,
// quelques appels en parallèle). Les fichiers des serveurs média (Plex, Emby)
// sont ramenés côté Radarr/Sonarr par les correspondances réglées, sinon
// détectées. Un serveur média injoignable ne bloque pas le calcul : la
// présence sur ce serveur reste inconnue. Une instance injoignable est
// écartée et signalée ; un dossier illisible (ou les épisodes d'une série) est
// sauté, jamais compté comme vide.
//
// Actions (admin) : ignorer (liste d'exclusion), rafraîchir le serveur média
// (dossier de l'entrée), importer (import manuel de Radarr/Sonarr limité aux
// fichiers de l'entrée). Aucune API ne supprime un fichier quelconque : la
// suppression se fait à la main, d'après le chemin affiché.

import {
  orphanResultSchema,
  type MediaServer,
  type MovieManualImportFile,
  type EpisodeManualImportFile,
  type OrphanEntry,
  type OrphanEpisodeImportRequest,
  type OrphanMovieImportRequest,
  type OrphanResponse,
  type OrphanResult,
  type OrphanServerState,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { ApiError } from '../../http/errors';
import { EmbyClient } from '../../integrations/activity/emby';
import { PlexClient } from '../../integrations/activity/plex';
import type { MediaServerFiles } from '../../integrations/activity/common';
import type { ArrClient } from '../../integrations/arr/client';
import { LIBRARY_TIMEOUT_MS } from '../../integrations/radarr/client';
import { LIBRARY_TIMEOUT_MS as SERIES_LIBRARY_TIMEOUT_MS } from '../../integrations/sonarr/client';
import { httpFor } from '../activity/routes';
import { listEnabledInstances, type InstanceRow } from '../instances/instances';
import {
  episodeImportFiles,
  movieImportFiles,
  normalizeEpisodePreview,
  normalizeMoviePreview,
} from '../media/manual-import';
import { radarrClient, sonarrClient } from '../services/clients';
import { hasRequiredFields, readServiceConfig } from '../services/config';
import { getSetting, setSetting } from '../settings/settings';
import type { TaskOutcome } from '../tasks/scheduler';
import { mapLimit } from '../watch-progress/progress';
import {
  classifyRootFile,
  classifyTitleFolder,
  classifyUnknownFolder,
  isExcluded,
  isVideo,
  sortEntries,
  type ClassifyContext,
  type MediaCoverage,
  type ScannedFolder,
} from './classify';
import {
  applyMapping,
  detectMappings,
  isUnder,
  normalizePath,
  parentOf,
  reverseMapping,
} from './paths';
import { readOrphanSettings, saveOrphanSettings } from './settings';

export const ORPHAN_TASK = 'orphan_files' as const;
const RESULT_KEY = `task_${ORPHAN_TASK}_result` as const;
const ERROR_KEY = `task_${ORPHAN_TASK}_error` as const;
/** Dossiers lus en même temps par instance. */
const FOLDER_CONCURRENCY = 4;
/** Profondeur lue sous un dossier de titre (`Série/Saison 1/Subs`) ou un dossier inconnu. */
const TITLE_DEPTH = 3;
const UNKNOWN_DEPTH = 4;
/** Délai d'une lecture de dossier (disques en veille, partages réseau). */
const FOLDER_TIMEOUT_MS = 30_000;

/** Codes d'erreur du calcul (`orphans.error.<code>` côté client). */
export type OrphanError = 'no_instance';

interface Title {
  id: number;
  title: string;
  /** Vidéos suivies ; `null` si les épisodes de la série sont illisibles. */
  files: string[] | null;
}

function configured(app: FastifyInstance, service: MediaServer): boolean {
  const config = readServiceConfig(app.db, service);
  return config.enabled && hasRequiredFields(service, config);
}

/** Décompose une clé d'entrée (`<service>:<slug>:<chemin>`). */
export function parseOrphanKey(
  key: string,
): { service: 'radarr' | 'sonarr'; slug: string; path: string } | null {
  const first = key.indexOf(':');
  const second = key.indexOf(':', first + 1);
  if (first < 0 || second < 0) return null;
  const service = key.slice(0, first);
  const slug = key.slice(first + 1, second);
  const path = key.slice(second + 1);
  if ((service !== 'radarr' && service !== 'sonarr') || slug === '' || path === '') return null;
  return { service, slug, path };
}

/** Lit un dossier et ses sous-dossiers ; `null` si le dossier lui-même est illisible. */
async function readTree(
  client: ArrClient<unknown>,
  folder: { name: string; path: string; modifiedAt: string | null },
  depth: number,
  counter: { folders: number },
): Promise<ScannedFolder | null> {
  let contents;
  try {
    contents = await client.folderContents(folder.path, FOLDER_TIMEOUT_MS);
  } catch {
    return null;
  }
  counter.folders += 1;
  const children: ScannedFolder[] = [];
  if (depth > 1) {
    for (const directory of contents.directories) {
      const child = await readTree(client, directory, depth - 1, counter);
      // Sous-dossier illisible : sauté (jamais compté comme vide).
      if (child !== null) children.push(child);
    }
  }
  return { ...folder, files: contents.files, folders: depth > 1 ? children : [] };
}

export class OrphanService {
  constructor(private readonly app: FastifyInstance) {}

  result(): OrphanResult | null {
    const parsed = orphanResultSchema.safeParse(getSetting(this.app.db, RESULT_KEY));
    return parsed.success ? parsed.data : null;
  }

  response(): OrphanResponse {
    const error = getSetting(this.app.db, ERROR_KEY);
    return {
      result: this.result(),
      running: this.app.tasks.state(ORPHAN_TASK).running,
      error: typeof error === 'string' ? error : null,
    };
  }

  /** Fichiers d'un serveur média ; `null` si non configuré, `'error'` s'il ne répond pas. */
  async #mediaFiles(server: MediaServer): Promise<MediaServerFiles | 'error' | null> {
    if (!configured(this.app, server)) return null;
    const http = httpFor(this.app, server);
    const files =
      server === 'plex'
        ? await new PlexClient(http).mediaFiles()
        : await new EmbyClient(http).mediaFiles();
    return files ?? 'error';
  }

  /** Calcul complet (fonction de la tâche planifiée). */
  async run(): Promise<TaskOutcome> {
    const settings = readOrphanSettings(this.app.db);
    const rows = [
      ...listEnabledInstances(this.app.db, 'radarr').map((row) => ({
        row,
        service: 'radarr' as const,
      })),
      ...listEnabledInstances(this.app.db, 'sonarr').map((row) => ({
        row,
        service: 'sonarr' as const,
      })),
    ];
    if (rows.length === 0) {
      setSetting(this.app.db, ERROR_KEY, 'no_instance' satisfies OrphanError);
      return { processed: 0, failed: [] };
    }

    // 1. Dossiers racines et titres de chaque instance.
    const failed: string[] = [];
    const instances = (
      await Promise.all(
        rows.map(async ({ row, service }) => {
          try {
            return { row, service, ...(await this.#library(service, row)) };
          } catch (error) {
            this.app.log.warn({ err: error, instance: row.slug }, 'orphelins : instance illisible');
            failed.push(row.name);
            return null;
          }
        }),
      )
    ).filter((item) => item !== null);

    // 2. Serveurs média, ramenés côté Radarr/Sonarr.
    const servers: Record<MediaServer, OrphanServerState> = {
      plex: 'unconfigured',
      emby: 'unconfigured',
    };
    const mappings: OrphanResult['mappings'] = [];
    const media: MediaCoverage[] = [];
    const roots = instances.flatMap((instance) => instance.roots);
    const tracked = instances.flatMap((instance) =>
      [...instance.titles.values()].flatMap((title) => title.files ?? []),
    );
    for (const server of ['plex', 'emby'] as const) {
      const files = await this.#mediaFiles(server);
      if (files === null) continue;
      if (files === 'error') {
        servers[server] = 'error';
        continue;
      }
      const set = settings.pathMappings.filter((mapping) => mapping.server === server);
      const applied =
        set.length > 0
          ? set.map((mapping) => ({ from: mapping.from, to: mapping.to, detected: false }))
          : detectMappings(tracked, files.files).map((mapping) => ({ ...mapping, detected: true }));
      const coverage = files.locations.map((location) => applyMapping(location.path, applied));
      // Une bibliothèque doit recouper un dossier racine (dans un sens ou dans l'autre).
      const useful = coverage.filter((path) =>
        roots.some((root) => isUnder(path, root) || isUnder(root, path)),
      );
      if (useful.length === 0) {
        servers[server] = 'unmatched';
        continue;
      }
      servers[server] = 'ok';
      mappings.push(...applied.map((mapping) => ({ server, ...mapping })));
      media.push({
        server,
        roots: useful,
        files: new Set(files.files.map((path) => applyMapping(path, applied))),
      });
    }

    // 3. Parcours des dossiers et classement.
    const counter = { folders: 0 };
    const excluded = settings.exclusions.map((item) => item.key);
    const items: OrphanEntry[] = [];
    for (const instance of instances) {
      try {
        items.push(...(await this.#scan(instance, media, counter)));
      } catch (error) {
        this.app.log.warn(
          { err: error, instance: instance.row.slug },
          'orphelins : parcours interrompu',
        );
        failed.push(instance.row.name);
      }
    }

    const result: OrphanResult = {
      computedAt: new Date().toISOString(),
      servers,
      mappings,
      failed,
      scannedFolders: counter.folders,
      items: sortEntries(items.filter((item) => !isExcluded(item, excluded))),
    };
    setSetting(this.app.db, RESULT_KEY, result);
    setSetting(this.app.db, ERROR_KEY, null);
    return { processed: result.items.length, failed };
  }

  /** Dossiers racines et titres d'une instance (lève si l'instance ne répond pas). */
  async #library(
    service: 'radarr' | 'sonarr',
    row: InstanceRow,
  ): Promise<{ roots: string[]; titles: Map<string, Title> }> {
    const client = service === 'radarr' ? radarrClient(this.app, row) : sonarrClient(this.app, row);
    const roots = (await client.rootFolders()).flatMap((folder) =>
      typeof folder.path === 'string' && folder.path !== '' ? [normalizePath(folder.path)] : [],
    );
    const titles = new Map<string, Title>();
    if (service === 'radarr') {
      for (const movie of await radarrClient(this.app, row).rawMovies(LIBRARY_TIMEOUT_MS)) {
        if (typeof movie.path !== 'string' || movie.path === '' || typeof movie.id !== 'number') {
          continue;
        }
        const file = movie.movieFile?.path;
        titles.set(normalizePath(movie.path), {
          id: movie.id,
          title: movie.title ?? '',
          files: typeof file === 'string' && file !== '' ? [normalizePath(file)] : [],
        });
      }
    } else {
      const sonarr = sonarrClient(this.app, row);
      const list = (await sonarr.seriesList(SERIES_LIBRARY_TIMEOUT_MS)).flatMap((series) =>
        series.path === null || series.path === '' || series.id === null
          ? []
          : [{ id: series.id, title: series.title, path: series.path }],
      );
      // Épisodes de chaque série, lus avant les serveurs média (détection des
      // correspondances de chemins). Série illisible : `null`, son dossier sera sauté.
      const files = await mapLimit(list, FOLDER_CONCURRENCY, async (series) => {
        try {
          return (await sonarr.episodeFiles(series.id)).flatMap((file) =>
            typeof file.path === 'string' && file.path !== '' ? [normalizePath(file.path)] : [],
          );
        } catch {
          return null;
        }
      });
      list.forEach((series, index) => {
        titles.set(normalizePath(series.path), {
          id: series.id,
          title: series.title,
          files: files[index] ?? null,
        });
      });
    }
    return { roots, titles };
  }

  async #scan(
    instance: {
      row: InstanceRow;
      service: 'radarr' | 'sonarr';
      roots: string[];
      titles: Map<string, Title>;
    },
    media: readonly MediaCoverage[],
    counter: { folders: number },
  ): Promise<OrphanEntry[]> {
    const { row, service } = instance;
    const client = service === 'radarr' ? radarrClient(this.app, row) : sonarrClient(this.app, row);
    const out: OrphanEntry[] = [];
    for (const root of instance.roots) {
      // Dossier racine illisible : l'instance est signalée (lève).
      const contents = await client.folderContents(root, FOLDER_TIMEOUT_MS);
      counter.folders += 1;
      const context: ClassifyContext = { service, slug: row.slug, instance: row.name, root, media };
      for (const file of contents.files) out.push(...classifyRootFile(context, file));
      const found = await mapLimit(contents.directories, FOLDER_CONCURRENCY, async (directory) => {
        const title = instance.titles.get(normalizePath(directory.path));
        if (title === undefined) {
          const tree = await readTree(client, directory, UNKNOWN_DEPTH, counter);
          return tree === null ? [] : classifyUnknownFolder(context, tree);
        }
        // Épisodes illisibles : toutes les vidéos passeraient pour non suivies.
        const files = title.files;
        if (files === null) return [];
        const tree = await readTree(client, directory, TITLE_DEPTH, counter);
        return tree === null ? [] : classifyTitleFolder(context, tree, title.title, new Set(files));
      });
      out.push(...found.flat());
    }
    return out;
  }

  /** Entrée du dernier résultat ; `NOT_FOUND` si elle n'y est plus. */
  find(key: string): OrphanEntry {
    const item = this.result()?.items.find((entry) => entry.key === key);
    if (item === undefined) throw new ApiError(404, 'NOT_FOUND');
    return item;
  }

  #row(item: OrphanEntry): InstanceRow {
    const row = listEnabledInstances(this.app.db, item.service).find(
      (instance) => instance.slug === item.slug,
    );
    if (row === undefined) throw new ApiError(404, 'NOT_FOUND');
    return row;
  }

  /** Ignore l'entrée (et, pour un dossier, son contenu). */
  ignore(key: string): OrphanEntry {
    const item = this.find(key);
    const { exclusions } = readOrphanSettings(this.app.db);
    saveOrphanSettings(this.app.db, {
      exclusions: [...exclusions, { key: item.key, path: item.path }],
    });
    this.#forget((entry) => isExcluded(entry, [item.key]));
    return item;
  }

  /**
   * Demande aux serveurs média d'analyser le dossier de l'entrée : ceux qui ne
   * connaissent pas la vidéo (ou, à défaut, tous ceux qui couvrent le dossier).
   */
  async refreshMedia(key: string): Promise<OrphanEntry> {
    const item = this.find(key);
    if (!isVideo(item.name) && !item.folder) throw new ApiError(400, 'VALIDATION');
    const result = this.result();
    const folder = item.folder ? normalizePath(item.path) : parentOf(normalizePath(item.path));
    const targets: MediaServer[] =
      item.missingFrom.length > 0
        ? item.missingFrom
        : (['plex', 'emby'] as const).filter((s) => result?.servers[s] === 'ok');
    if (targets.length === 0) throw new ApiError(400, 'SERVICE_NOT_CONFIGURED');
    for (const server of targets) {
      const mappings = (result?.mappings ?? []).filter((mapping) => mapping.server === server);
      const path = reverseMapping(folder, mappings);
      const http = httpFor(this.app, server);
      if (server === 'emby') {
        await new EmbyClient(http).refreshPath(path);
        continue;
      }
      const plex = new PlexClient(http);
      const files = await plex.mediaFiles();
      if (files === null) throw new ApiError(502, 'SERVICE_UNREACHABLE', { service: 'plex' });
      const libraries = new Set(
        files.locations
          .filter((location) => isUnder(path, normalizePath(location.path)))
          .map((location) => location.library),
      );
      for (const library of libraries) await plex.refreshPath(library, path);
    }
    return item;
  }

  /** Aperçu de l'import manuel, limité aux fichiers de l'entrée. */
  async importPreview(
    key: string,
  ): Promise<
    | { service: 'radarr'; files: MovieManualImportFile[] }
    | { service: 'sonarr'; files: EpisodeManualImportFile[] }
  > {
    const item = this.#importable(key);
    const row = this.#row(item);
    if (item.service === 'radarr') {
      const previews = await this.#moviePreviews(item, row);
      return { service: 'radarr', files: previews.map(normalizeMoviePreview) };
    }
    const previews = await this.#episodePreviews(item, row);
    return { service: 'sonarr', files: previews.map(normalizeEpisodePreview) };
  }

  async importMovies(request: OrphanMovieImportRequest): Promise<number | null> {
    const item = this.#importable(request.key);
    if (item.service !== 'radarr') throw new ApiError(400, 'VALIDATION');
    const row = this.#row(item);
    const radarr = radarrClient(this.app, row);
    const previews = await this.#moviePreviews(item, row);
    const definitions = await radarr.qualityDefinitions();
    const cmdId = await radarr.manualImport(
      movieImportFiles(previews, request, definitions, null),
      'move',
    );
    this.app.cache.library.invalidate('radarr', row.slug);
    this.#forget((entry) => entry.key === item.key);
    return cmdId;
  }

  async importEpisodes(request: OrphanEpisodeImportRequest): Promise<number | null> {
    const item = this.#importable(request.key);
    if (item.service !== 'sonarr') throw new ApiError(400, 'VALIDATION');
    const row = this.#row(item);
    const sonarr = sonarrClient(this.app, row);
    const previews = await this.#episodePreviews(item, row);
    const definitions = await sonarr.qualityDefinitions();
    const cmdId = await sonarr.manualImport(
      episodeImportFiles(previews, request, definitions, null),
    );
    this.app.cache.library.invalidate('sonarr', row.slug);
    this.#forget((entry) => entry.key === item.key);
    return cmdId;
  }

  #importable(key: string): OrphanEntry {
    const item = this.find(key);
    if (item.kind !== 'untracked') throw new ApiError(400, 'VALIDATION');
    return item;
  }

  /** Dossier lu par l'import manuel, et filtre des fichiers de l'entrée. */
  #scope(item: OrphanEntry): { folder: string; keep: (path: string) => boolean } {
    const path = normalizePath(item.path);
    return item.folder
      ? { folder: item.path, keep: (file) => isUnder(normalizePath(file), path) }
      : { folder: parentOf(path), keep: (file) => normalizePath(file) === path };
  }

  async #moviePreviews(item: OrphanEntry, row: InstanceRow) {
    const scope = this.#scope(item);
    const previews = await radarrClient(this.app, row).manualImportPreview(
      { folder: scope.folder },
      true,
    );
    return previews.filter(
      (preview) => typeof preview.path === 'string' && scope.keep(preview.path),
    );
  }

  async #episodePreviews(item: OrphanEntry, row: InstanceRow) {
    const scope = this.#scope(item);
    const previews = await sonarrClient(this.app, row).manualImportPreview(
      scope.folder,
      null,
      true,
    );
    return previews.filter(
      (preview) => typeof preview.path === 'string' && scope.keep(preview.path),
    );
  }

  /** Retire des entrées du résultat gardé. */
  #forget(match: (entry: OrphanEntry) => boolean): void {
    const result = this.result();
    if (result === null) return;
    setSetting(this.app.db, RESULT_KEY, {
      ...result,
      items: result.items.filter((entry) => !match(entry)),
    });
  }
}
