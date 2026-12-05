// SPDX-License-Identifier: AGPL-3.0-or-later
// Fichiers orphelins (lot 16) : dernier résultat, nouveau calcul, actions
// (ignorer, rafraîchir le serveur média, import manuel), réglages ; filtres et
// totaux de la page.

import {
  bookManualImportPreviewSchema,
  commandStartedResponseSchema,
  episodeManualImportPreviewSchema,
  movieManualImportPreviewSchema,
  musicManualImportPreviewSchema,
  orphanActionResponseSchema,
  orphanResponseSchema,
  orphanSettingsResponseSchema,
  type BookManualImportFile,
  type EpisodeManualImportRequest,
  type MovieManualImportRequest,
  type MusicManualImportFile,
  type OrphanAction,
  type OrphanEntry,
  type OrphanKind,
  type OrphanResponse,
  type OrphanService,
  type OrphanSettingsSave,
} from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { api } from '../../app/api/client';

export const ORPHANS_KEY = ['orphans'] as const;
export const ORPHANS_SETTINGS_KEY = ['orphans', 'settings'] as const;
const BASE = '/api/fichiers-orphelins';

export function useOrphans() {
  return useQuery({
    queryKey: ORPHANS_KEY,
    queryFn: ({ signal }) => api.get(BASE, orphanResponseSchema, signal),
  });
}

export function useOrphansRefresh() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api.post(`${BASE}/refresh`, {}, orphanResponseSchema),
    onSuccess: (data) => {
      client.setQueryData(ORPHANS_KEY, data);
    },
  });
}

export function useOrphanSettings() {
  return useQuery({
    queryKey: ORPHANS_SETTINGS_KEY,
    queryFn: ({ signal }) =>
      api.get('/api/admin/settings/orphans', orphanSettingsResponseSchema, signal),
  });
}

export function useOrphanSettingsSave() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: OrphanSettingsSave) =>
      api.post('/api/admin/settings/orphans', body, orphanSettingsResponseSchema),
    onSuccess: (data) => {
      client.setQueryData(ORPHANS_SETTINGS_KEY, data);
    },
  });
}

export const orphansApi = {
  action: (action: OrphanAction, key: string) =>
    api.post(`${BASE}/${action}`, { key }, orphanActionResponseSchema),
  moviePreview: (key: string, signal?: AbortSignal) =>
    api.get(
      `${BASE}/import/radarr?${new URLSearchParams({ key }).toString()}`,
      movieManualImportPreviewSchema,
      signal,
    ),
  episodePreview: (key: string, signal?: AbortSignal) =>
    api.get(
      `${BASE}/import/sonarr?${new URLSearchParams({ key }).toString()}`,
      episodeManualImportPreviewSchema,
      signal,
    ),
  importMovies: (key: string, body: MovieManualImportRequest) =>
    api.post(`${BASE}/import/radarr`, { ...body, key }, commandStartedResponseSchema),
  importEpisodes: (key: string, body: EpisodeManualImportRequest) =>
    api.post(`${BASE}/import/sonarr`, { ...body, key }, commandStartedResponseSchema),
  // Lidarr (lot 35d) : pistes identifiées par Lidarr.
  musicPreview: (key: string, signal?: AbortSignal) =>
    api.get(
      `${BASE}/import/lidarr?${new URLSearchParams({ key }).toString()}`,
      musicManualImportPreviewSchema,
      signal,
    ),
  importMusic: (key: string, paths: readonly string[]) =>
    api.post(`${BASE}/import/lidarr`, { key, paths: [...paths] }, commandStartedResponseSchema),
  // Chaptarr (lot 36d) : livres identifiés par Chaptarr.
  bookPreview: (key: string, signal?: AbortSignal) =>
    api.get(
      `${BASE}/import/chaptarr?${new URLSearchParams({ key }).toString()}`,
      bookManualImportPreviewSchema,
      signal,
    ),
  importBooks: (key: string, paths: readonly string[]) =>
    api.post(`${BASE}/import/chaptarr`, { key, paths: [...paths] }, commandStartedResponseSchema),
};

/** Services dont l'import ne porte que sur les fichiers qu'ils identifient eux-mêmes. */
export type IdentifiedService = 'lidarr' | 'chaptarr';

export const identifiedService = (
  item: OrphanEntry,
): item is OrphanEntry & { service: IdentifiedService } =>
  item.service === 'lidarr' || item.service === 'chaptarr';

/** Fichier de l'aperçu d'un import « identifié », pour la fenêtre commune. */
export interface IdentifiedFile {
  path: string;
  name: string;
  size: number;
  quality: string | null;
  rejections: string[];
  /** Correspondance trouvée par l'application, `null` sinon. */
  label: string | null;
  importable: boolean;
}

const identifiedFile = (
  file: MusicManualImportFile | BookManualImportFile,
  label: string | null,
): IdentifiedFile => ({
  path: file.path,
  name: file.name,
  size: file.size,
  quality: file.quality,
  rejections: file.rejections,
  label,
  importable: file.importable,
});

/** Aperçu et import d'une entrée Lidarr ou Chaptarr. */
export function identifiedImportApi(service: IdentifiedService): {
  preview: (key: string, signal?: AbortSignal) => Promise<IdentifiedFile[]>;
  run: (key: string, paths: readonly string[]) => Promise<unknown>;
} {
  if (service === 'lidarr') {
    return {
      preview: async (key, signal) =>
        (await orphansApi.musicPreview(key, signal)).files.map((file) =>
          identifiedFile(file, musicFileLabel(file)),
        ),
      run: orphansApi.importMusic,
    };
  }
  return {
    preview: async (key, signal) =>
      (await orphansApi.bookPreview(key, signal)).files.map((file) =>
        identifiedFile(file, bookFileLabel(file)),
      ),
    run: orphansApi.importBooks,
  };
}

/** Libellé d'un fichier identifié par Chaptarr : « Auteur — Livre (année) ». */
export function bookFileLabel(file: BookManualImportFile): string | null {
  if (file.book === null) return null;
  const book =
    file.book.year === null ? file.book.title : `${file.book.title} (${String(file.book.year)})`;
  return file.author === null ? book : `${file.author.name} — ${book}`;
}

/** Libellé d'un fichier identifié par Lidarr : « Artiste — Album (année) · pistes ». */
export function musicFileLabel(file: MusicManualImportFile): string | null {
  if (file.album === null) return null;
  const album =
    file.album.year === null
      ? file.album.title
      : `${file.album.title} (${String(file.album.year)})`;
  const head = file.artist === null ? album : `${file.artist.name} — ${album}`;
  const tracks = file.tracks
    .map((track) => [track.trackNumber, track.title].filter(Boolean).join('. '))
    .filter((label) => label !== '')
    .join(', ');
  return tracks === '' ? head : `${head} · ${tracks}`;
}

/** Retire du résultat en cache les entrées traitées (une entrée ignorée emporte son contenu). */
export function withoutEntries(
  data: OrphanResponse | undefined,
  match: (item: OrphanEntry) => boolean,
): OrphanResponse | undefined {
  if (data?.result == null) return data;
  return {
    ...data,
    result: { ...data.result, items: data.result.items.filter((item) => !match(item)) },
  };
}

/** Une entrée et ce qu'elle contient (chemins de la même instance). */
export function isWithin(item: OrphanEntry, parent: OrphanEntry): boolean {
  if (item.service !== parent.service || item.slug !== parent.slug) return false;
  const path = item.path.replace(/\\/g, '/');
  const root = parent.path.replace(/\\/g, '/');
  return path === root || path.startsWith(`${root}/`);
}

/**
 * Filtre par nature : vidéos non suivies, absentes du serveur média, ou
 * restes (annexes isolées, autres fichiers, dossiers vides).
 */
export type OrphanFilter = 'all' | 'untracked' | 'not_in_media_server' | 'leftovers';
export type OrphanServiceFilter = 'all' | OrphanService;

export function matchesFilter(item: OrphanEntry, filter: OrphanFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'leftovers') {
    return item.kind === 'extra' || item.kind === 'other' || item.kind === 'empty_folder';
  }
  return item.kind === filter;
}

/** Natures que l'on peut masquer (« Masquer les non suivis », « Masquer les dossiers vides »). */
export const HIDEABLE_KINDS = [
  'untracked',
  'empty_folder',
] as const satisfies readonly OrphanKind[];
export type HideableKind = (typeof HIDEABLE_KINDS)[number];

/** `hidden` : natures écartées de la liste et des totaux. */
export function filterEntries(
  items: readonly OrphanEntry[],
  filter: OrphanFilter,
  service: OrphanServiceFilter = 'all',
  hidden: readonly OrphanKind[] = [],
): OrphanEntry[] {
  return items.filter(
    (item) =>
      (service === 'all' || item.service === service) &&
      !hidden.includes(item.kind) &&
      matchesFilter(item, filter),
  );
}

/** Natures masquées, mémorisées par navigateur. */
export const HIDDEN_KINDS_KEY = 'hubarr.orphans.hidden';

/**
 * Natures masquées : le choix mémorisé, sinon toutes (non suivis et dossiers
 * vides masqués par défaut). Stockage illisible : valeur par défaut.
 */
export function readHiddenKinds(): HideableKind[] {
  try {
    const stored = localStorage.getItem(HIDDEN_KINDS_KEY);
    if (stored === null) return [...HIDEABLE_KINDS];
    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed)
      ? HIDEABLE_KINDS.filter((kind) => parsed.includes(kind))
      : [...HIDEABLE_KINDS];
  } catch {
    return [...HIDEABLE_KINDS];
  }
}

export function saveHiddenKinds(kinds: readonly HideableKind[]): void {
  try {
    localStorage.setItem(HIDDEN_KINDS_KEY, JSON.stringify(kinds));
  } catch {
    // Stockage indisponible (navigation privée) : le choix vaut pour la page seulement.
  }
}

export const totalBytes = (items: readonly OrphanEntry[]): number =>
  items.reduce((total, item) => total + item.sizeBytes, 0);

/** Actions proposées pour une entrée. */
export function entryActions(item: OrphanEntry): { import: boolean; refreshMedia: boolean } {
  return {
    import: item.kind === 'untracked',
    // Vidéo absente d'un serveur média qui couvre son dossier.
    refreshMedia:
      item.kind === 'not_in_media_server' ||
      (item.kind === 'untracked' && item.inMediaServer === false),
  };
}

/** Entrées par page de la liste. */
export const ORPHANS_PAGE_SIZE = 50;
