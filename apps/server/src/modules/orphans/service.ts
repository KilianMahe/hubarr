// SPDX-License-Identifier: AGPL-3.0-or-later
// Fichiers orphelins (lot 16) : calcul et actions.
//
// Le calcul est la tâche planifiée `orphan_files` (Paramètres › Tâches
// planifiées), lancée aussi depuis la page. Pour chaque instance Radarr/Sonarr
// (et Lidarr, lot 35c : artistes et pistes suivies, fichiers audio) :
// dossiers racines, titres et vidéos suivies, puis contenu de chaque dossier
// par l'explorateur de l'instance (`/api/v3/filesystem`, un appel par dossier,
// quelques appels en parallèle). Les fichiers des serveurs média (Plex, Emby, Jellyfin)
// sont ramenés côté Radarr/Sonarr par les correspondances réglées, sinon
// détectées. Un serveur média injoignable ne bloque pas le calcul : la
// présence sur ce serveur reste inconnue. Une instance injoignable est
// écartée et signalée ; un dossier illisible (ou les épisodes d'une série) est
// sauté, jamais compté comme vide.
//
// Actions (admin) : ignorer (liste d'exclusion), rafraîchir le serveur média
// (dossier de l'entrée), importer (import manuel de Radarr/Sonarr limité aux
// fichiers de l'entrée ; pour Lidarr, lot 35d, seulement les pistes que
// Lidarr identifie lui-même, revalidées au moment de l'import). Aucune API ne
// supprime un fichier quelconque : la suppression se fait à la main, d'après
// le chemin affiché. Les pistes Lidarr ne sont pas comparées aux serveurs
// média (leurs fichiers lus ne couvrent que les films et séries).
//
// Chaptarr (lot 36c, instance unique) : auteurs et fichiers de livres suivis,
// livres numériques et audio ; ses bibliothèques Calibre ne sont pas
// parcourues (Calibre y range ses propres fichiers). Pas de comparaison aux
// serveurs média ; import (lot 36d) limité, comme Lidarr, aux fichiers que
// Chaptarr identifie lui-même, revalidés au moment de l'import.

import {
  CHAPTARR_CALENDAR_SLUG,
  MEDIA_SERVERS,
  orphanResultSchema,
  type MediaServer,
  type MovieManualImportFile,
  type BookManualImportFile,
  type MusicManualImportFile,
  type OrphanBookImportRequest,
  type OrphanMusicImportRequest,
  type EpisodeManualImportFile,
  type OrphanEntry,
  type OrphanEpisodeImportRequest,
  type OrphanMovieImportRequest,
  type OrphanResponse,
  type OrphanResult,
  type OrphanServerState,
  type OrphanService as OrphanServiceId,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { ApiError } from '../../http/errors';
import { EmbyClient } from '../../integrations/activity/emby';
import { JellyfinClient } from '../../integrations/activity/jellyfin';
import { PlexClient } from '../../integrations/activity/plex';
import type { MediaServerFiles } from '../../integrations/activity/common';
import type { ArrClient } from '../../integrations/arr/client';
import { CHAPTARR_LIBRARY_TIMEOUT_MS } from '../../integrations/chaptarr/client';
import { LIDARR_LIBRARY_TIMEOUT_MS } from '../../integrations/lidarr/client';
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
import { chaptarrClient, lidarrClient, radarrClient, sonarrClient } from '../services/clients';
import { hasRequiredFields, isServiceConfigured, readServiceConfig } from '../services/config';
import { getSetting, setSetting } from '../settings/settings';
import type { TaskOutcome } from '../tasks/scheduler';
import { mapLimit } from '../watch-progress/progress';
import { isIdentified, musicImportFile, normalizeMusicPreview } from '../music/manual-import';
import { bookImportFile, isBookIdentified, normalizeBookPreview } from '../books/manual-import';
import {
  classifyRootFile,
  classifyTitleFolder,
  classifyUnknownFolder,
  isExcluded,
  isMediaFile,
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
  relativeTo,
  reverseMapping,
} from './paths';
import { readOrphanSettings, saveOrphanSettings } from './settings';

/** Bibliothèque Calibre de Chaptarr (champ propre à Chaptarr, absent des autres). */
function isCalibreLibrary(folder: object): boolean {
  return 'isCalibreLibrary' in folder && folder.isCalibreLibrary === true;
}

/** Champs de dossier d'un auteur de Chaptarr. */
interface ChaptarrAuthorFolders {
  path?: string | null;
  ebookFolder?: string | null;
  audiobookFolder?: string | null;
  ebookRootFolderPath?: string | null;
  audiobookRootFolderPath?: string | null;
}

const isAbsolute = (path: string): boolean => path.startsWith('/') || /^[a-z]:/i.test(path);

/**
 * Dossiers d'un auteur de Chaptarr (normalisés) : son chemin, ceux de chaque
 * format (absolus, ou relatifs à la racine du format), et le dossier de
 * premier niveau, sous une racine, de chacun de ses fichiers suivis.
 */
export function authorFolders(
  author: ChaptarrAuthorFolders,
  roots: readonly string[],
  tracked: readonly string[],
): string[] {
  const folders = new Set<string>();
  const add = (path: string | null | undefined, root?: string | null): void => {
    if (typeof path !== 'string' || path === '') return;
    if (isAbsolute(path)) folders.add(normalizePath(path));
    else if (typeof root === 'string' && root !== '') {
      const base = normalizePath(root);
      folders.add(normalizePath(base === '/' ? `/${path}` : `${base}/${path}`));
    }
  };
  add(author.path);
  add(author.ebookFolder, author.ebookRootFolderPath);
  add(author.audiobookFolder, author.audiobookRootFolderPath);
  for (const file of tracked) {
    const root = roots.find((item) => isUnder(file, item) && file !== item);
    const segment = root === undefined ? undefined : relativeTo(file, root).split('/')[0];
    if (root !== undefined && segment !== undefined && segment !== '') {
      folders.add(root === '/' ? `/${segment}` : `${root}/${segment}`);
    }
  }
  return [...folders];
}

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

/** Chaptarr, instance unique : repère de ses entrées (slug et nom affichés). */
const CHAPTARR_ROW = { slug: CHAPTARR_CALENDAR_SLUG, name: 'Chaptarr' } as InstanceRow;

/** Services sans comparaison aux serveurs média (musique, livres). */
const withoutMediaServer = (service: OrphanServiceId): boolean =>
  service === 'lidarr' || service === 'chaptarr';

function configured(app: FastifyInstance, service: MediaServer): boolean {
  const config = readServiceConfig(app.db, service);
  return config.enabled && hasRequiredFields(service, config);
}

/** Décompose une clé d'entrée (`<service>:<slug>:<chemin>`). */
export function parseOrphanKey(
  key: string,
): { service: OrphanServiceId; slug: string; path: string } | null {
  const first = key.indexOf(':');
  const second = key.indexOf(':', first + 1);
  if (first < 0 || second < 0) return null;
  const service = key.slice(0, first);
  const slug = key.slice(first + 1, second);
  const path = key.slice(second + 1);
  if (
    (service !== 'radarr' &&
      service !== 'sonarr' &&
      service !== 'lidarr' &&
      service !== 'chaptarr') ||
    slug === '' ||
    path === ''
  ) {
    return null;
  }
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
        : server === 'jellyfin'
          ? await new JellyfinClient(http).mediaFiles()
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
      ...listEnabledInstances(this.app.db, 'lidarr').map((row) => ({
        row,
        service: 'lidarr' as const,
      })),
      ...(isServiceConfigured(this.app.db, 'chaptarr')
        ? [{ row: CHAPTARR_ROW, service: 'chaptarr' as const }]
        : []),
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
      jellyfin: 'unconfigured',
    };
    const mappings: OrphanResult['mappings'] = [];
    const media: MediaCoverage[] = [];
    // Films et séries seulement : les serveurs média ne livrent ni pistes audio, ni livres.
    const video = instances.filter((instance) => !withoutMediaServer(instance.service));
    const roots = video.flatMap((instance) => instance.roots);
    const tracked = video.flatMap((instance) =>
      [...instance.titles.values()].flatMap((title) => title.files ?? []),
    );
    for (const server of MEDIA_SERVERS) {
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
        items.push(
          ...(await this.#scan(
            instance,
            withoutMediaServer(instance.service) ? [] : media,
            counter,
          )),
        );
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
    service: OrphanServiceId,
    row: InstanceRow,
  ): Promise<{ roots: string[]; titles: Map<string, Title> }> {
    const client = this.#client(service, row);
    const roots = (await client.rootFolders()).flatMap((folder) =>
      typeof folder.path === 'string' && folder.path !== '' && !isCalibreLibrary(folder)
        ? [normalizePath(folder.path)]
        : [],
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
    } else if (service === 'chaptarr') {
      const chaptarr = chaptarrClient(this.app);
      const list = (await chaptarr.rawAuthors(CHAPTARR_LIBRARY_TIMEOUT_MS)).flatMap((author) =>
        typeof author.id !== 'number' ? [] : [{ ...author, id: author.id }],
      );
      // Fichiers de chaque auteur ; auteur illisible : `null`, ses dossiers seront sautés.
      const files = await mapLimit(list, FOLDER_CONCURRENCY, async (author) => {
        try {
          return (await chaptarr.bookFilePaths(author.id)).map(normalizePath);
        } catch {
          return null;
        }
      });
      list.forEach((author, index) => {
        const tracked = files[index] ?? null;
        // Un auteur suivi dans les deux formats a un dossier sous chaque racine.
        for (const folder of authorFolders(author, roots, tracked ?? [])) {
          if (titles.has(folder)) continue;
          titles.set(folder, { id: author.id, title: author.authorName ?? '', files: tracked });
        }
      });
    } else if (service === 'lidarr') {
      const lidarr = lidarrClient(this.app, row);
      const list = (await lidarr.rawArtists(LIDARR_LIBRARY_TIMEOUT_MS)).flatMap((artist) =>
        typeof artist.path !== 'string' || artist.path === '' || typeof artist.id !== 'number'
          ? []
          : [{ id: artist.id, title: artist.artistName ?? '', path: artist.path }],
      );
      // Pistes de chaque artiste ; artiste illisible : `null`, son dossier sera sauté.
      const files = await mapLimit(list, FOLDER_CONCURRENCY, async (artist) => {
        try {
          return (await lidarr.trackFilePaths(artist.id)).map(normalizePath);
        } catch {
          return null;
        }
      });
      list.forEach((artist, index) => {
        titles.set(normalizePath(artist.path), {
          id: artist.id,
          title: artist.title,
          files: files[index] ?? null,
        });
      });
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

  /** Client de l'instance (dossiers racines, explorateur de fichiers). */
  #client(service: OrphanServiceId, row: InstanceRow): ArrClient<unknown> {
    if (service === 'chaptarr') return chaptarrClient(this.app);
    return service === 'radarr'
      ? radarrClient(this.app, row)
      : service === 'sonarr'
        ? sonarrClient(this.app, row)
        : lidarrClient(this.app, row);
  }

  async #scan(
    instance: {
      row: InstanceRow;
      service: OrphanServiceId;
      roots: string[];
      titles: Map<string, Title>;
    },
    media: readonly MediaCoverage[],
    counter: { folders: number },
  ): Promise<OrphanEntry[]> {
    const { row, service } = instance;
    const client = this.#client(service, row);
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
    // Chaptarr n'a pas de ligne d'instance : ses actions passent par `chaptarrClient`.
    if (item.service === 'chaptarr') throw new ApiError(400, 'VALIDATION');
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
    // Pistes Lidarr, livres Chaptarr : jamais comparés aux serveurs média.
    if (withoutMediaServer(item.service)) throw new ApiError(400, 'VALIDATION');
    if (!isMediaFile(item.name, item.service) && !item.folder) {
      throw new ApiError(400, 'VALIDATION');
    }
    const result = this.result();
    const folder = item.folder ? normalizePath(item.path) : parentOf(normalizePath(item.path));
    const targets: MediaServer[] =
      item.missingFrom.length > 0
        ? item.missingFrom
        : MEDIA_SERVERS.filter((s) => result?.servers[s] === 'ok');
    if (targets.length === 0) throw new ApiError(400, 'SERVICE_NOT_CONFIGURED');
    for (const server of targets) {
      const mappings = (result?.mappings ?? []).filter((mapping) => mapping.server === server);
      const path = reverseMapping(folder, mappings);
      const http = httpFor(this.app, server);
      if (server === 'emby' || server === 'jellyfin') {
        const client = server === 'jellyfin' ? new JellyfinClient(http) : new EmbyClient(http);
        await client.refreshPath(path);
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
    if (item.service === 'lidarr' || item.service === 'chaptarr') {
      throw new ApiError(400, 'VALIDATION');
    }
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

  /** Aperçu de l'import Lidarr : fichiers de l'entrée et ce que Lidarr en a identifié. */
  async musicImportPreview(key: string): Promise<MusicManualImportFile[]> {
    const item = this.#importable(key);
    if (item.service !== 'lidarr') throw new ApiError(400, 'VALIDATION');
    return (await this.#musicPreviews(item, this.#row(item))).map(normalizeMusicPreview);
  }

  /**
   * Import Lidarr : aperçu relu (revalidation), puis seulement les fichiers
   * demandés que Lidarr identifie entièrement, sans refus ; déplacés par Lidarr.
   */
  async importMusic(request: OrphanMusicImportRequest): Promise<number | null> {
    const item = this.#importable(request.key);
    if (item.service !== 'lidarr') throw new ApiError(400, 'VALIDATION');
    const row = this.#row(item);
    const wanted = new Set(request.paths);
    const files = (await this.#musicPreviews(item, row)).filter(
      (preview) => typeof preview.path === 'string' && wanted.has(preview.path),
    );
    // Un fichier demandé absent de l'aperçu, ou plus identifié : rien n'est importé.
    if (files.length !== wanted.size || !files.every(isIdentified)) {
      throw new ApiError(400, 'VALIDATION');
    }
    const cmdId = await lidarrClient(this.app, row).manualImport(
      files.map((file) => musicImportFile(file, null)),
      'move',
    );
    this.app.cache.library.invalidate('lidarr', row.slug);
    this.#forget((entry) => entry.key === item.key);
    return cmdId;
  }

  /** Aperçu de l'import Chaptarr (lot 36d) : fichiers de l'entrée et ce que Chaptarr en a identifié. */
  async bookImportPreview(key: string): Promise<BookManualImportFile[]> {
    const item = this.#importable(key);
    if (item.service !== 'chaptarr') throw new ApiError(400, 'VALIDATION');
    return (await this.#bookPreviews(item)).map(normalizeBookPreview);
  }

  /**
   * Import Chaptarr : aperçu relu (revalidation), puis seulement les fichiers
   * demandés que Chaptarr identifie entièrement, sans refus ; déplacés par Chaptarr.
   */
  async importBooks(request: OrphanBookImportRequest): Promise<number | null> {
    const item = this.#importable(request.key);
    if (item.service !== 'chaptarr') throw new ApiError(400, 'VALIDATION');
    const wanted = new Set(request.paths);
    const files = (await this.#bookPreviews(item)).filter(
      (preview) => typeof preview.path === 'string' && wanted.has(preview.path),
    );
    // Un fichier demandé absent de l'aperçu, ou plus identifié : rien n'est importé.
    if (files.length !== wanted.size || !files.every(isBookIdentified)) {
      throw new ApiError(400, 'VALIDATION');
    }
    const cmdId = await chaptarrClient(this.app).manualImport(
      files.map((file) => bookImportFile(file, null)),
      'move',
    );
    this.#forget((entry) => entry.key === item.key);
    return cmdId;
  }

  #importable(key: string): OrphanEntry {
    const item = this.find(key);
    if (item.kind !== 'untracked') throw new ApiError(400, 'VALIDATION');
    return item;
  }

  async #bookPreviews(item: OrphanEntry) {
    const scope = this.#scope(item);
    const previews = await chaptarrClient(this.app).manualImportPreview(
      { folder: scope.folder },
      true,
    );
    return previews.filter(
      (preview) => typeof preview.path === 'string' && scope.keep(preview.path),
    );
  }

  async #musicPreviews(item: OrphanEntry, row: InstanceRow) {
    const scope = this.#scope(item);
    const previews = await lidarrClient(this.app, row).manualImportPreview(
      { folder: scope.folder },
      true,
    );
    return previews.filter(
      (preview) => typeof preview.path === 'string' && scope.keep(preview.path),
    );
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
