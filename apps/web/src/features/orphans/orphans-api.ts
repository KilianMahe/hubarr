// SPDX-License-Identifier: AGPL-3.0-or-later
// Fichiers orphelins (lot 16) : dernier résultat, nouveau calcul, actions
// (ignorer, rafraîchir le serveur média, import manuel), réglages ; filtres et
// totaux de la page.

import {
  commandStartedResponseSchema,
  episodeManualImportPreviewSchema,
  movieManualImportPreviewSchema,
  orphanActionResponseSchema,
  orphanResponseSchema,
  orphanSettingsResponseSchema,
  type EpisodeManualImportRequest,
  type MovieManualImportRequest,
  type OrphanAction,
  type OrphanEntry,
  type OrphanKind,
  type OrphanResponse,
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
};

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
export type OrphanServiceFilter = 'all' | 'radarr' | 'sonarr';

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
